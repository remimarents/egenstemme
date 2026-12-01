// Kryptert sikkerhetskopi og deling – synk mot serveren.
// Med vilje bygd slik: oppsettet krypteres på enheten før det sendes. Serveren lagrer bare chiffertekst,
// en tilfeldig rom-id og et versjonsnummer. Nøkkelen finnes bare på enhetene (via QR-koden).
import { get, put, del, entries, setDbName, closeDb } from './store.js';
import { buildPayload } from './backup.js';
import { state, loadState, render, snapshot, APP_VERSION } from './state.js';
import { shareApiBase } from './config.js';
import * as C from './share-crypto.js';

const LINKS_KEY = 'pb-hjelper-koblinger';
const DEVICE_LOCAL = new Set(['lockHash', 'lockSalt', 'voice', 'lastBackupAt']); // følger ikke med kopien
const POLL_MS = 20000;

let ctx = null;          // { kind: 'owner'|'device', api, token, spaceId, key?, link? }
let status = { code: 'init', text: '' };
let dirty = true;
let applying = false;
let running = null;
let timer = null;
const listeners = new Set();

export const onStatus = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const getStatus = () => status;
const setStatus = (code, text) => { status = { code, text, at: Date.now() }; listeners.forEach((f) => f(status)); };
export const isHelper = () => ctx?.kind === 'device';
export const helperRole = () => (ctx?.kind === 'device' ? ctx.link.role : null);
export const helperLink = () => (ctx?.kind === 'device' ? ctx.link : null);

// ---------- Hjelper-koblinger (lagres bare på hjelperens enhet) ----------
export function links() { try { return JSON.parse(localStorage.getItem(LINKS_KEY)) || []; } catch { return []; } }
function saveLinks(list) { localStorage.setItem(LINKS_KEY, JSON.stringify(list)); }
export function saveLink(link) { saveLinks([...links().filter((l) => l.spaceId !== link.spaceId), link]); }
export async function removeLink(spaceId) {
  saveLinks(links().filter((l) => l.spaceId !== spaceId));
  if (ctx?.kind === 'device' && ctx.spaceId === spaceId) await closeDb();
  await new Promise((res) => { const r = indexedDB.deleteDatabase(`egenstemme-h-${spaceId}`); r.onsuccess = r.onerror = r.onblocked = () => res(); });
}

// ---------- Planleggerkoblinger på serveren ----------
// Koblingene ligger på serveren under planleggerens konto, så de finnes i alle nettlesere.
// Nettleseren har bare en kopi. Serveren kan lese dem (se server/index.php).
export async function pullPlannerLinks(account) {
  const base = shareApiBase(); if (!base || !account) return;
  try {
    const res = await fetch(`${base}?a=links`, { cache: 'no-store', credentials: 'same-origin' });
    if (!res.ok) return; // ikke innlogget eller ikke oppsatt: bruk kopien i nettleseren
    const { links: remote } = await res.json();
    if (remote == null) { await pushPlannerLinks(account); return; } // første gang: kopier lokale koblinger opp
    saveLinks([...links().filter((l) => l.account && l.account !== account), ...remote.map((l) => ({ ...l, account }))]);
  } catch { /* uten nett: bruk kopien i nettleseren */ }
}
export async function pushPlannerLinks(account) {
  const base = shareApiBase(); if (!base || !account) return;
  const mine = links().filter((l) => !l.account || l.account === account).map((l) => ({ ...l, account }));
  try {
    await fetch(`${base}?a=links`, { method: 'POST', cache: 'no-store', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ links: mine }) });
  } catch { /* prøves igjen ved neste endring */ }
}

// ---------- API ----------
async function api(action, { method = 'GET', body, token, base, query = '' } = {}) {
  const url = `${base || ctx?.api}?a=${action}${query}`;
  const res = await fetch(url, {
    method, cache: 'no-store',
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token || ctx?.token ? { 'X-PB-Token': token || ctx.token } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch { /* */ }
  return { ok: res.ok, status: res.status, data };
}

export async function serverAvailable(base = shareApiBase()) {
  if (!base) return false;
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(`${base}?a=health`, { cache: 'no-store', signal: ctl.signal });
    clearTimeout(t);
    return res.ok && (await res.json()).service === 'egenstemme-share';
  } catch { return false; }
}

// ---------- Oppsett som flate nøkler (for enkel, robust sammenslåing) ----------
const b64ToBlob = (b64, type) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type }); };
async function hashOf(v) { return C.sha256hex(JSON.stringify(v ?? null)); }

async function flatten(payload) {
  const items = {};
  for (const [k, v] of Object.entries(payload.profile || {})) if (!DEVICE_LOCAL.has(k)) items[`p:${k}`] = v;
  for (const [k, v] of Object.entries(payload.board || {})) if (k !== 'pages') items[`b:${k}`] = v;
  for (const [id, pg] of Object.entries(payload.board?.pages || {})) items[`pg:${id}`] = pg;
  for (const m of payload.media || []) items[`m:${m.id}`] = m;
  const map = {};
  for (const [k, v] of Object.entries(items)) map[k] = { v, h: await hashOf(v) };
  return map;
}
function unflatten(map) {
  const profile = {}; const board = { pages: {} }; const media = [];
  for (const [k, { v }] of Object.entries(map)) {
    if (k.startsWith('p:')) profile[k.slice(2)] = v;
    else if (k.startsWith('b:')) board[k.slice(2)] = v;
    else if (k.startsWith('pg:')) board.pages[k.slice(3)] = v;
    else if (k.startsWith('m:')) media.push(v);
  }
  return { format: 1, appVersion: APP_VERSION, createdAt: new Date().toISOString(), profile, board, media };
}
const hashes = (map) => Object.fromEntries(Object.entries(map).map(([k, x]) => [k, x.h]));
const sameHashes = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); };

// Tre-veis sammenslåing per side/innstilling/bilde. Ved ekte konflikt beholdes denne enhetens versjon.
function merge(base, local, remote) {
  const out = {};
  for (const k of new Set([...Object.keys(local), ...Object.keys(remote)])) {
    const l = local[k], r = remote[k], b = base[k];
    if (l?.h === r?.h) { if (l) out[k] = l; continue; }
    if ((l?.h ?? null) === (b ?? null)) { if (r) out[k] = r; continue; } // bare den andre endret
    if (l) out[k] = l; // denne enheten endret (eller begge)
  }
  return out;
}

async function applyLocal(map, reason, localMap = {}) {
  applying = true;
  try {
    const p = unflatten(map);
    if (state.board && reason) await snapshot(reason);
    const curProfile = (await get('kv', 'profile')) || {};
    const keep = Object.fromEntries([...DEVICE_LOCAL].map((k) => [k, curProfile[k]]));
    await put('kv', 'profile', { ...p.profile, ...keep });
    await put('kv', 'board', p.board);
    const want = new Map(p.media.map((m) => [m.id, m]));
    for (const [id, rec] of await entries('media')) if (!want.has(id)) await del('media', id);
    for (const m of p.media) if (localMap[`m:${m.id}`]?.h !== map[`m:${m.id}`].h) await put('media', m.id, { kind: m.kind, createdAt: m.createdAt, blob: b64ToBlob(m.data, m.type) });
    if (state.profile) { await loadState(); render(); }
  } finally { applying = false; }
}

// ---------- Nøkkel ----------
async function dataKey(res) {
  if (ctx.kind === 'owner') return C.unb64u(ctx.cfg.key);
  if (!res.wrap || res.wrap.epoch !== res.epoch) throw Object.assign(new Error('Ingen nøkkel'), { revoked: true });
  return C.unwrapKey(C.unb64u(ctx.link.dk), res.wrap.wrap, ctx.spaceId, res.epoch, ctx.link.deviceId);
}

// ---------- Synk ----------
let again = false;
export function syncNow() {
  if (!ctx) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    do { again = false; for (let i = 0; i < 3 && ctx; i++) if (await syncOnce()) break; } while (again && ctx);
  })()
    .catch((e) => { console.warn('Synk:', e.message); setStatus('error', 'Synk feilet – prøver igjen'); })
    .finally(() => { running = null; });
  return running;
}

async function syncOnce() {
  if (!navigator.onLine) { setStatus('offline', 'Ikke på nett – endringer lagres på enheten og sendes senere'); return true; }
  setStatus('syncing', 'Synker …');
  let res;
  try { res = await api('blob'); } catch { setStatus('offline', 'Får ikke kontakt med serveren – prøver igjen'); return true; }
  if (res.status === 401) { await lostAccess(); return true; }
  if (!res.ok) { setStatus('error', res.data.error || 'Feil fra serveren'); return true; }
  const r = res.data;
  const st = (await get('kv', 'share-sync')) || { version: -1, base: {} };
  if (ctx.kind === 'device' && r.role !== ctx.link.role) { ctx.link.role = r.role; saveLink(ctx.link); listeners.forEach((f) => f(status)); }
  if (ctx.kind === 'owner') ctx.devices = r.devices || [];
  const remoteChanged = r.ct && r.version !== st.version;
  if (!remoteChanged && !dirty && r.ct) { setStatus('ok', `Oppdatert ${new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`); return true; }

  let key;
  try { key = await dataKey(r); } catch (e) { if (e.revoked) { await lostAccess(); return true; } throw e; }
  dirty = false;
  const hasLocal = !!(await get('kv', 'board'));
  const local = hasLocal ? await flatten(await buildPayload(APP_VERSION)) : {};
  let remote = null;
  if (r.ct) remote = await flatten(await C.decryptPayload(key, ctx.spaceId, r.epoch, r.ct));

  let merged;
  if (ctx.kind === 'device' && ctx.link.role === 'view') merged = remote || {};
  else if (remoteChanged) merged = merge(st.base, local, remote);
  else merged = local;

  const mergedH = hashes(merged);
  if (remote && !sameHashes(mergedH, hashes(local))) await applyLocal(merged, hasLocal && ctx.kind === 'owner' ? 'Før endringer fra hjelper' : null, local);
  const serverH = remote ? hashes(remote) : null;
  let version = r.version;
  const canWrite = ctx.kind === 'owner' || ctx.link.role === 'edit';
  if (canWrite && Object.keys(merged).length && (!serverH || !sameHashes(mergedH, serverH))) {
    const ct = await C.encryptPayload(key, ctx.spaceId, r.epoch, unflatten(merged));
    const w = await api('blob', { method: 'POST', body: { ifVersion: r.version, epoch: r.epoch, ct } });
    if (w.status === 409) { dirty = true; await put('kv', 'share-sync', { version: st.version, base: st.base }); return false; }
    if (w.status === 401) { await lostAccess(); return true; }
    if (!w.ok) { dirty = true; setStatus('error', w.data.error || 'Kunne ikke lagre kopien'); return true; }
    version = w.data.version;
  }
  await put('kv', 'share-sync', { version, base: mergedH });
  setStatus('ok', `Oppdatert ${new Date().toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`);
  return true;
}

async function lostAccess() {
  if (ctx.kind === 'device') {
    const id = ctx.spaceId;
    await removeLink(id); stop();
    setStatus('revoked', 'Tilgangen er fjernet. Kopien på denne enheten er slettet.');
  } else {
    // Rommet finnes ikke lenger på serveren – lag et nytt ved neste start
    await put('kv', 'share', { enabled: true });
    await put('kv', 'share-sync', { version: -1, base: {} });
    stop(); setStatus('error', 'Kopien på serveren fantes ikke. Ny kopi lages ved neste oppstart.');
  }
}

function schedule() {
  clearInterval(timer);
  timer = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, POLL_MS);
}
function stop() { clearInterval(timer); timer = null; ctx = null; }

let changeTimer = null;
window.addEventListener('pb-change', () => {
  if (applying) return;
  dirty = true;
  clearTimeout(changeTimer); changeTimer = setTimeout(syncNow, 1500);
});
window.addEventListener('online', () => syncNow());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncNow(); });

// ---------- Brukerens iPad (eier) ----------
export async function ownerConfig() { return (await get('kv', 'share')) || { enabled: true }; } // PÅ som standard
async function saveOwner(cfg) { await put('kv', 'share', cfg); }

export async function startOwner() {
  const base = shareApiBase();
  const cfg = await ownerConfig();
  if (!cfg.enabled) { setStatus('off', 'Av'); return; }
  if (!base || !(await serverAvailable(base))) { setStatus('unavailable', 'Ikke tilgjengelig ennå – serveren er ikke satt opp. Alt lagres trygt på denne iPaden.'); return; }
  if (!cfg.spaceId) {
    const res = await api('space', { method: 'POST', base });
    if (!res.ok) { setStatus('error', res.data.error || 'Kunne ikke opprette kopien'); return; }
    Object.assign(cfg, { enabled: true, api: base, spaceId: res.data.spaceId, ownerToken: res.data.ownerToken, key: C.b64u(C.randomBytes(32)), epoch: 1, devices: [] });
    await saveOwner(cfg);
    await put('kv', 'share-sync', { version: -1, base: {} });
  }
  ctx = { kind: 'owner', api: cfg.api || base, token: cfg.ownerToken, spaceId: cfg.spaceId, cfg, devices: [] };
  dirty = true;
  schedule();
  await syncNow();
}

export async function setBackupEnabled(on) {
  const cfg = await ownerConfig();
  if (!on) {
    if (cfg.spaceId && ctx?.kind === 'owner') { try { await api('delete', { method: 'POST' }); } catch { /* */ } }
    stop();
    await saveOwner({ enabled: false });
    await put('kv', 'share-sync', { version: -1, base: {} });
    setStatus('off', 'Av');
    return;
  }
  await saveOwner({ enabled: true });
  await startOwner();
}

export async function ownerDevices() {
  if (ctx?.kind !== 'owner') return [];
  const cfg = ctx.cfg;
  const out = [];
  for (const d of ctx.devices) {
    const mine = cfg.devices.find((x) => x.id === d.id);
    out.push({ ...d, name: mine && d.labelCt ? await C.openLabel(C.unb64u(mine.dk), d.labelCt) : '' });
  }
  return out;
}

// iPaden godtar koden som planleggeren har laget (skannet med QR-kode eller skrevet inn).
// Romnøkkelen pakkes inn for koden her på iPaden, så serveren aldri ser nøkkelen.
export async function acceptCode(rawCode, role = 'edit') {
  if (ctx?.kind !== 'owner') throw new Error('Slå på kryptert sikkerhetskopi først (Planleggere → På).');
  const code = C.normalizeCode(rawCode);
  if (!code) throw new Error('Koden er ikke gyldig. Den har 8 sifre.');
  await syncNow(); // sørg for at kopien på serveren er fersk
  const cfg = ctx.cfg;
  const dk = await C.codeDeviceKey(code);
  const deviceId = C.randomId(12);
  const wrap = await C.wrapKey(dk, C.unb64u(cfg.key), cfg.spaceId, cfg.epoch, deviceId);
  const res = await api('invite', { method: 'POST', body: { codeHash: await C.codeHash(code), deviceId, role, wrap } });
  if (res.status === 409 || res.status === 404) throw new Error(res.data.error || 'Koden er ugyldig eller utløpt. Lag en ny på planleggerdelen.');
  if (!res.ok) throw new Error(res.data.error || 'Kunne ikke koble til planleggeren');
  cfg.devices.push({ id: deviceId, dk: C.b64u(dk), createdAt: new Date().toISOString() });
  await saveOwner(cfg);
  return { deviceId, role };
}

// Planleggeren venter på at iPaden har godtatt koden (poller serveren, gir ingen tilgang selv).
export async function waitForAccept(rawCode, base, { timeoutMs = 6000000, onTick } = {}) {
  const code = C.normalizeCode(rawCode);
  if (!code) throw new Error('Koden er ikke gyldig.');
  const hash = await C.codeHash(code);
  const b = base || shareApiBase();
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const res = await api('ready', { base: b, query: `&h=${hash}` });
    if (res.ok && res.data.ready) return true;
    if (onTick) onTick(Math.max(0, Math.round((end - Date.now()) / 1000)));
    await new Promise((r) => setTimeout(r, 3000));
  }
  return false;
}

export async function setDeviceRole(deviceId, role) {
  const res = await api('role', { method: 'POST', body: { deviceId, role } });
  if (!res.ok) throw new Error(res.data.error || 'Kunne ikke endre tilgang');
  await syncNow();
}

// Fjern tilgang: ny nøkkel, ny kryptering, nye innpakkede nøkler bare for dem som fortsatt har tilgang
export async function revokeDevice(deviceId) {
  for (let i = 0; i < 3; i++) {
    await syncNow();
    const cfg = ctx.cfg;
    const st = (await get('kv', 'share-sync')) || { version: -1 };
    const newKey = C.randomBytes(32); const epoch = cfg.epoch + 1;
    const keepIds = ctx.devices.map((d) => d.id).filter((id) => id !== deviceId);
    const wraps = {};
    for (const id of keepIds) {
      const mine = cfg.devices.find((x) => x.id === id);
      if (mine) wraps[id] = await C.wrapKey(C.unb64u(mine.dk), newKey, cfg.spaceId, epoch, id);
    }
    const local = await flatten(await buildPayload(APP_VERSION));
    const ct = await C.encryptPayload(newKey, cfg.spaceId, epoch, unflatten(local));
    const res = await api('rotate', { method: 'POST', body: { revoke: deviceId, ifVersion: st.version, epoch, ct, wraps } });
    if (res.status === 409) continue;
    if (!res.ok) throw new Error(res.data.error || 'Kunne ikke fjerne tilgang');
    cfg.key = C.b64u(newKey); cfg.epoch = epoch;
    cfg.devices = cfg.devices.filter((x) => x.id !== deviceId && keepIds.includes(x.id));
    await saveOwner(cfg);
    await put('kv', 'share-sync', { version: res.data.version, base: hashes(local) });
    await syncNow();
    return;
  }
  throw new Error('Kunne ikke fjerne tilgang akkurat nå. Prøv igjen.');
}

// ---------- Hjelper-enhet ----------
export async function joinWithCode(rawCode, deviceName, apiOverride) {
  const code = C.normalizeCode(rawCode);
  if (!code) throw new Error('Koden er ikke gyldig. Den har 8 sifre.');
  const base = apiOverride || shareApiBase();
  if (!base) throw new Error('Kryptert sikkerhetskopi er ikke tilgjengelig ennå på denne adressen.');
  const dk = await C.codeDeviceKey(code);
  const labelCt = await C.sealLabel(dk, (deviceName || 'Hjelper').slice(0, 60));
  const res = await api('join', { method: 'POST', base, body: { codeHash: await C.codeHash(code), labelCt } });
  if (!res.ok) throw new Error(res.data.error || 'Kunne ikke koble til');
  const link = { spaceId: res.data.spaceId, deviceId: res.data.deviceId, token: res.data.token, role: res.data.role, dk: C.b64u(dk), api: base, name: '', joinedAt: new Date().toISOString() };
  saveLink(link);
  return link;
}

// Kalles før appen laster tilstand: bytter til hjelperens egen, separate database for denne brukeren
export async function startHelper(spaceId) {
  const link = links().find((l) => l.spaceId === spaceId);
  if (!link) return { ok: false, reason: 'missing' };
  setDbName(`egenstemme-h-${spaceId}`);
  ctx = { kind: 'device', api: link.api, token: link.token, spaceId, link };
  dirty = false;
  await syncNow();
  if (!ctx) return { ok: false, reason: 'revoked' };
  const prof = await get('kv', 'profile');
  if (!prof) return { ok: false, reason: 'empty' };
  if (prof.displayName && link.name !== prof.displayName) { link.name = prof.displayName; saveLink(link); }
  schedule();
  return { ok: true };
}
