// Deling med engangs QR-kode og kryptert sikkerhetskopi – skjermer.
// Med vilje bygd slik: kopien krypteres på enheten, serveren ser bare chiffertekst,
// og nøkkelen finnes bare på enhetene som har fått QR-koden.
import { h, openPanel, closePanel, toast, confirmDialog } from './ui.js';
import { get } from './store.js';
import { state } from './state.js';
import * as S from './sync.js';
import { formatCode, normalizeCode } from './share-crypto.js';
import { qrcode } from '../vendor/qrcode/qrcode.mjs';
import { SHARING_ENABLED } from './config.js';

const css = h('link', { rel: 'stylesheet', href: new URL('../css/share.css', import.meta.url).href });
document.head.append(css);

const ROLE_NAME = { edit: 'Kan redigere', view: 'Kan se' };
export const EXPLAIN = 'Kryptert sikkerhetskopi står på med vilje. Oppsettet krypteres her på enheten før det sendes til serveren. '
  + 'Serveren lagrer bare uleselig chiffertekst og kan ikke lese tavla, bildene eller navn. Nøkkelen finnes bare på enhetene som har fått QR-koden. '
  + 'Når en hjelper fjernes, byttes nøkkelen. Slik kan hjelpere jobbe med oppsettet også når iPaden er av, og iPaden henter endringene neste gang den er på nett.';

// ---------------- Oppstart ----------------
// Returnerer { stop: true } når en egen skjerm (koble til / velg bruker) tar over.
export async function shareBoot() {
  if (!SHARING_ENABLED) return {};
  const hp = new URLSearchParams(location.hash.slice(1));
  if (hp.get('pb')) { showJoin(hp.get('pb'), hp.get('api') || ''); return { stop: true }; }
  const qp = new URLSearchParams(location.search);
  const helperId = qp.get('hjelper');
  if (helperId) {
    const r = await S.startHelper(helperId);
    if (!r.ok) { showHelperProblem(r.reason); return { stop: true }; }
    return { helper: true };
  }
  if (!(await get('kv', 'profile'))) {
    // Enhet som allerede hjelper noen: velg bruker eller sett opp. Helt ny enhet: liten knapp under oppsettet.
    if (S.links().length) return new Promise((resolve) => showChooser(resolve));
    document.body.append(h('button', { class: 'btn', id: 'share-join-fab', onclick: () => showJoin('', '') }, 'Koble til som hjelper'));
  }
  return {};
}

export async function startShare() {
  if (!SHARING_ENABLED) return;
  document.getElementById('share-join-fab')?.remove();
  if (S.isHelper()) { renderHelperBar(); S.onStatus(renderHelperBar); return; }
  S.startOwner();
}

const goHelper = (spaceId) => { const u = new URL('./', location.href); u.search = `?hjelper=${encodeURIComponent(spaceId)}`; u.hash = ''; location.href = u.href; };
const goHome = () => { const u = new URL('./', location.href); u.search = ''; u.hash = ''; location.href = u.href; };

function screen(...kids) {
  document.getElementById('share-screen')?.remove();
  const el = h('div', { class: 'share-screen', id: 'share-screen' }, h('div', { class: 'inner' }, ...kids));
  document.body.append(el);
  return el;
}

function showChooser(resolve) {
  const list = S.links();
  const el = screen(
    h('h1', {}, 'EgenStemme'),
    list.length ? h('section', {}, h('h3', {}, 'Brukere du hjelper'),
      ...list.map((l) => h('div', { class: 'share-dev' }, h('strong', {}, l.name || 'Bruker'), h('span', { class: 'muted' }, ROLE_NAME[l.role]),
        h('button', { class: 'btn primary', onclick: () => goHelper(l.spaceId) }, 'Åpne')))) : null,
    h('button', { class: 'btn primary big', onclick: () => { el.remove(); resolve({}); } }, 'Sett opp denne iPaden for en bruker'),
    h('button', { class: 'btn big', onclick: () => showJoin('', '') }, 'Koble til som hjelper (QR-kode eller engangskode)'));
}

function showHelperProblem(reason) {
  const msg = reason === 'revoked' ? 'Tilgangen er fjernet. Kopien på denne enheten er slettet.'
    : reason === 'missing' ? 'Denne enheten er ikke koblet til denne brukeren.'
      : 'Fikk ikke hentet brukerens oppsett. Sjekk nettet og prøv igjen.';
  screen(h('h1', {}, 'EgenStemme'), h('p', {}, msg),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Prøv igjen'), h('button', { class: 'btn', onclick: goHome }, 'Til start')));
}

// ---------------- Koble til som hjelper ----------------
function showJoin(prefill, apiOverride) {
  const codeIn = h('input', { class: 'input big', value: prefill ? formatCode(normalizeCode(prefill) || prefill) : '', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', 'aria-label': 'Engangskode' });
  const nameIn = h('input', { class: 'input big', placeholder: 'Enhetsnavn, f.eks. Kommunens PC', 'aria-label': 'Enhetsnavn' });
  const msg = h('p', { class: 'muted' });
  const scanBox = h('div', {});
  const go = async (btn) => {
    btn.disabled = true; msg.textContent = 'Kobler til …';
    try {
      const link = await S.joinWithCode(codeIn.value, nameIn.value.trim() || 'Hjelper', apiOverride || undefined);
      history.replaceState(null, '', location.pathname);
      goHelper(link.spaceId);
    } catch (e) { msg.textContent = e.message; btn.disabled = false; }
  };
  const btn = h('button', { class: 'btn primary big', onclick: (e) => go(e.currentTarget) }, 'Koble til');
  screen(
    h('h1', {}, 'Koble til som hjelper'),
    h('p', {}, 'Du får tilgang til denne ene brukerens oppsett. Koden gjelder i 10 minutter og kan brukes én gang.'),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Engangskode'), codeIn),
    navigator.mediaDevices?.getUserMedia ? h('button', { class: 'btn', onclick: () => scan(scanBox, (code) => { codeIn.value = formatCode(code); }) }, '📷 Skann QR-kode') : null,
    scanBox,
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Navn på denne enheten'), nameIn),
    btn, msg,
    h('button', { class: 'btn ghost', onclick: goHome }, 'Avbryt'));
}

async function loadJsQR() {
  if (window.jsQR) return window.jsQR;
  await new Promise((res, rej) => document.head.append(h('script', { src: new URL('../vendor/jsqr/jsQR.js', import.meta.url).href, onload: res, onerror: rej })));
  return window.jsQR;
}

async function scan(box, onCode) {
  let stream;
  try {
    const jsQR = await loadJsQR();
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const video = h('video', { playsinline: true, muted: true });
    video.srcObject = stream; await video.play();
    const stopBtn = h('button', { class: 'btn ghost small', onclick: () => end() }, 'Stopp kamera');
    box.replaceChildren(video, stopBtn);
    const canvas = document.createElement('canvas'); const g = canvas.getContext('2d', { willReadFrequently: true });
    let live = true;
    const end = () => { live = false; stream.getTracks().forEach((t) => t.stop()); box.replaceChildren(); };
    const tick = () => {
      if (!live) return;
      if (video.videoWidth) {
        canvas.width = video.videoWidth; canvas.height = video.videoHeight; g.drawImage(video, 0, 0);
        const r = jsQR(g.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
        if (r?.data) {
          let code = null;
          try { code = normalizeCode(new URLSearchParams(new URL(r.data).hash.slice(1)).get('pb')); } catch { code = normalizeCode(r.data); }
          if (code) { end(); onCode(code); toast('Koden er lest.'); return; }
        }
      }
      requestAnimationFrame(tick);
    };
    tick();
  } catch {
    stream?.getTracks().forEach((t) => t.stop());
    box.replaceChildren(h('p', { class: 'muted' }, 'Fikk ikke brukt kameraet. Skriv inn koden i stedet.'));
  }
}

// ---------------- Hjelper-linje ----------------
function renderHelperBar() {
  const link = S.helperLink();
  const old = document.getElementById('helper-bar');
  if (!link) { if (S.getStatus().code === 'revoked') showHelperProblem('revoked'); old?.remove(); return; }
  const st = S.getStatus();
  const bar = h('div', { id: 'helper-bar' },
    h('span', { class: 'grow' }, `Hjelper for ${state.profile?.displayName || link.name || 'bruker'} · ${ROLE_NAME[link.role]} · ${st.text || ''}`),
    link.role === 'edit'
      ? h('button', { class: 'btn', onclick: () => import('./adult.js').then((m) => m.openAdultMenu()) }, 'Meny')
      : h('button', { class: 'btn', onclick: () => import('./signs.js').then((m) => m.openSignList()) }, 'Tegnliste'),
    h('button', { class: 'btn', onclick: goHome }, 'Bytt bruker'));
  if (old) old.replaceWith(bar); else document.body.prepend(bar);
}

// ---------------- Innstillinger › Tilgang ----------------
export async function openAccess() {
  if (S.isHelper()) return openHelperAccess();
  const statusEl = h('p', { class: 'share-status' });
  const devBox = h('div', {});
  const toggle = h('div', { class: 'seg' });
  const giveBtn = h('button', { class: 'btn primary', onclick: openGive }, 'Gi tilgang');
  const paint = async () => {
    const cfg = await S.ownerConfig();
    const st = S.getStatus();
    statusEl.textContent = cfg.enabled ? (st.text || 'Starter …') : 'Av – oppsettet ligger bare på denne iPaden.';
    toggle.replaceChildren(...[[true, 'På'], [false, 'Av']].map(([v, label]) => h('button', { class: `seg-btn${cfg.enabled === v ? ' on' : ''}`, onclick: async () => {
      if (v === cfg.enabled) return;
      if (!v && !(await confirmDialog('Slå av kryptert sikkerhetskopi? Kopien på serveren slettes, og hjelpere mister tilgangen.', { ok: 'Slå av', danger: true }))) return;
      await S.setBackupEnabled(v); paint();
    } }, label)));
    const ready = cfg.enabled && !['unavailable', 'off', 'init'].includes(st.code) && cfg.spaceId;
    giveBtn.disabled = !ready;
    const devs = ready ? await S.ownerDevices() : [];
    devBox.replaceChildren(...(devs.length ? devs.map((d) => h('div', { class: 'share-dev' },
      h('strong', {}, d.name || 'Hjelper-enhet'),
      h('div', { class: 'seg small' }, ...['view', 'edit'].map((r) => h('button', { class: `seg-btn${d.role === r ? ' on' : ''}`, onclick: async () => {
        if (d.role === r) return;
        try { await S.setDeviceRole(d.id, r); toast(`${d.name || 'Enheten'}: ${ROLE_NAME[r]}`); paint(); } catch (e) { toast(e.message); }
      } }, ROLE_NAME[r]))),
      h('button', { class: 'btn danger small', onclick: async () => {
        if (!(await confirmDialog(`Fjerne tilgangen for «${d.name || 'enheten'}»? Nøkkelen byttes, så enheten ikke kan lese nye kopier.`, { ok: 'Fjern tilgang', danger: true }))) return;
        try { await S.revokeDevice(d.id); toast('Tilgangen er fjernet.'); paint(); } catch (e) { toast(e.message); }
      } }, 'Fjern tilgang'))) : [h('p', { class: 'muted' }, ready ? 'Ingen enheter har tilgang ennå.' : '')]));
  };
  const off = S.onStatus(() => paint());
  openPanel('Tilgang', h('div', {},
    h('section', { class: 'set-sec' }, h('h3', {}, 'Kryptert sikkerhetskopi'),
      h('div', { class: 'row wrap' }, toggle, statusEl),
      h('div', { class: 'share-explain' }, EXPLAIN)),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Enheter med tilgang'), devBox, giveBtn,
      h('p', { class: 'muted' }, 'Personalet kobler til her på brukerens iPad etter beskjed fra vergen. Trykk «Gi tilgang», velg tilgangsnivå og la hjelperen scanne QR-koden – eller skrive inn engangskoden på PC.'))),
  { onClose: off });
  paint();
}

function openGive() {
  let role = 'edit';
  const roleSeg = h('div', { class: 'seg' });
  const paintRole = () => roleSeg.replaceChildren(...['edit', 'view'].map((r) => h('button', { class: `seg-btn${role === r ? ' on' : ''}`, onclick: () => { role = r; paintRole(); } }, ROLE_NAME[r])));
  paintRole();
  const out = h('div', {});
  let timer = null;
  const make = async (btn) => {
    btn.disabled = true;
    try {
      const inv = await S.createInvite(role);
      const qr = qrcode(0, 'M'); qr.addData(inv.url); qr.make();
      const qrEl = h('div', { html: qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) });
      const left = h('span', {});
      const end = Date.now() + inv.expiresIn * 1000;
      clearInterval(timer);
      timer = setInterval(() => {
        const s = Math.max(0, Math.round((end - Date.now()) / 1000));
        left.textContent = s ? `Gjelder i ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}, én gang` : 'Koden er utløpt.';
        if (!s) { clearInterval(timer); qrEl.style.opacity = '.2'; }
      }, 1000);
      out.replaceChildren(h('div', { class: 'share-qr' }, qrEl,
        h('div', {}, h('p', {}, 'Engangskode'), h('p', { class: 'share-code', 'data-code': inv.code }, formatCode(inv.code)), h('p', { class: 'muted' }, left),
          h('p', { class: 'muted' }, 'Scann med kameraet, eller åpne EgenStemme på PC-en, velg «Koble til som hjelper» og skriv inn koden.'))));
    } catch (e) { out.replaceChildren(h('p', {}, e.message)); }
    btn.disabled = false;
  };
  openPanel('Gi tilgang', h('div', {},
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tilgangsnivå'), roleSeg),
    h('button', { class: 'btn primary big', onclick: (e) => make(e.currentTarget) }, 'Lag engangskode'),
    out),
  { onClose: () => { clearInterval(timer); openAccess(); } });
}

function openHelperAccess() {
  const link = S.helperLink();
  openPanel('Tilgang', h('div', {},
    h('p', {}, `Denne enheten er koblet til som hjelper (${ROLE_NAME[link.role]}).`),
    h('p', { class: 'share-status' }, S.getStatus().text || ''),
    h('div', { class: 'share-explain' }, EXPLAIN),
    h('button', { class: 'btn danger', onclick: async () => {
      if (!(await confirmDialog('Koble fra? Kopien på denne enheten slettes. Brukerens iPad kan også fjerne tilgangen.', { ok: 'Koble fra', danger: true }))) return;
      await S.removeLink(link.spaceId); closePanel(); goHome();
    } }, 'Koble fra denne enheten')));
}
