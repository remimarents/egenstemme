// Kryptert sikkerhetskopi (.egenstemme): AES-GCM, nøkkel fra passord via PBKDF2 (600 000 iterasjoner).
import { entries, get, put, clear } from './store.js';

const MAGIC = 'EGENSTEMME1';
const ITER = 600000;
const enc = new TextEncoder();
const dec = new TextDecoder();

async function deriveKey(pass, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' }, base,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const blobToB64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });
const b64ToBlob = (b64, type) => new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type });

async function gzip(bytes) {
  if (typeof CompressionStream === 'undefined') return { bytes, gz: false };
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return { bytes: new Uint8Array(await new Response(s).arrayBuffer()), gz: true };
}
async function gunzip(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

export async function buildPayload(appVersion) {
  const profile = await get('kv', 'profile');
  const board = await get('kv', 'board');
  const media = [];
  for (const [id, rec] of await entries('media')) {
    media.push({ id, kind: rec.kind, type: rec.blob?.type || '', createdAt: rec.createdAt, data: await blobToB64(rec.blob) });
  }
  const p = { ...profile };
  delete p.lockHash; delete p.lockSalt; // koden følger ikke med filen
  return { format: 1, appVersion, createdAt: new Date().toISOString(), profile: p, board, media };
}

export async function exportEncrypted(pass, appVersion) {
  const payload = await buildPayload(appVersion);
  const { bytes, gz } = await gzip(enc.encode(JSON.stringify(payload)));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(pass, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, bytes));
  const header = enc.encode(MAGIC);
  const out = new Uint8Array(header.length + 1 + 16 + 12 + ct.length);
  out.set(header, 0); out[header.length] = gz ? 1 : 0;
  out.set(salt, header.length + 1); out.set(iv, header.length + 17); out.set(ct, header.length + 29);
  return new Blob([out], { type: 'application/octet-stream' });
}

export async function decryptFile(file, pass) {
  const buf = new Uint8Array(await file.arrayBuffer());
  const h = enc.encode(MAGIC).length;
  if (dec.decode(buf.slice(0, h)) !== MAGIC) throw new Error('Dette er ikke en sikkerhetskopi fra EgenStemme.');
  const gz = buf[h] === 1;
  const salt = buf.slice(h + 1, h + 17); const iv = buf.slice(h + 17, h + 29); const ct = buf.slice(h + 29);
  const key = await deriveKey(pass, salt);
  let plain;
  try { plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, ct)); } catch { throw new Error('Feil passord, eller filen er skadet.'); }
  if (gz) plain = await gunzip(plain);
  const payload = JSON.parse(dec.decode(plain));
  if (payload.format !== 1) throw new Error('Ukjent filformat.');
  return payload;
}

// Erstatt alt (koden på denne enheten beholdes)
export async function restorePayload(payload) {
  const current = await get('kv', 'profile');
  const profile = { ...payload.profile, lockHash: current?.lockHash, lockSalt: current?.lockSalt };
  await clear('media');
  for (const m of payload.media || []) await put('media', m.id, { kind: m.kind, createdAt: m.createdAt, blob: b64ToBlob(m.data, m.type) });
  await put('kv', 'board', payload.board);
  await put('kv', 'profile', profile);
  return profile;
}
