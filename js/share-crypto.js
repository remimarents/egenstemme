// Kryptering for deling og sikkerhetskopi. Alt skjer på enheten (WebCrypto, AES-GCM 256).
// Serveren får bare chiffertekst, hasher og innpakkede nøkler – aldri nøkler i klartekst.
const enc = new TextEncoder();
const dec = new TextDecoder();

export const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
// Store buffere: unngå «too many arguments» i String.fromCharCode
function b64uBig(bytes) {
  let s = ''; const u = new Uint8Array(bytes);
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64uBig(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return u;
}

export const randomBytes = (n) => crypto.getRandomValues(new Uint8Array(n));
export const randomId = (n = 12) => b64u(randomBytes(n));

// Engangskode: 20 tegn (100 bit), Crockford base32, vist som XXXX-XXXX-XXXX-XXXX-XXXX
const ALPH = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function newCode() {
  const b = randomBytes(13); let bits = 0, val = 0, out = '';
  for (const x of b) { val = (val << 8) | x; bits += 8; while (bits >= 5 && out.length < 20) { out += ALPH[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return out;
}
export function normalizeCode(input) {
  const s = String(input || '').toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  return s.length === 20 && [...s].every((c) => ALPH.includes(c)) ? s : null;
}
export const formatCode = (c) => c.match(/.{1,4}/g).join('-');

export async function sha256hex(text) {
  const d = await crypto.subtle.digest('SHA-256', enc.encode(text));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export const codeHash = (code) => sha256hex(`pb-invite:${code}`);

// Enhetsnøkkel avledes av engangskoden (HKDF). Serveren ser aldri koden, bare hashen.
export async function codeDeviceKey(code) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode('egenstemme-deling-v1'), info: enc.encode('device-key') }, base, 256);
  return new Uint8Array(bits);
}

async function aesKey(raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); }
export async function seal(raw, bytes, aad) {
  const iv = randomBytes(12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(aad) }, await aesKey(raw), bytes));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return b64uBig(out);
}
export async function open(raw, str, aad) {
  const u = unb64uBig(str);
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: enc.encode(aad) }, await aesKey(raw), u.slice(12)));
}

// Eldre iPader/Safari mangler CompressionStream: da lagres oppsettet ukomprimert (JSON starter med «{»),
// og gzip kjennes igjen på magiske bytes (1f 8b). Formatet er dermed bakoverkompatibelt begge veier.
const hasGzip = () => typeof CompressionStream !== 'undefined' && typeof DecompressionStream !== 'undefined';
async function gzip(bytes) {
  if (!hasGzip()) return bytes;
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function gunzip(bytes) {
  if (!(bytes[0] === 0x1f && bytes[1] === 0x8b)) return bytes; // ukomprimert
  if (!hasGzip()) throw new Error('Denne enheten kan ikke åpne komprimerte data. Oppdater iPadOS.');
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

// Hele oppsettet → komprimert → kryptert. Rom-id og nøkkelepoke er bundet inn (AAD).
export async function encryptPayload(key, spaceId, epoch, payload) {
  return seal(key, await gzip(enc.encode(JSON.stringify(payload))), `pb1|${spaceId}|${epoch}`);
}
export async function decryptPayload(key, spaceId, epoch, ct) {
  return JSON.parse(dec.decode(await gunzip(await open(key, ct, `pb1|${spaceId}|${epoch}`))));
}
export const wrapKey = (deviceKey, dataKey, spaceId, epoch, deviceId) => seal(deviceKey, dataKey, `wrap|${spaceId}|${epoch}|${deviceId}`);
export const unwrapKey = (deviceKey, wrap, spaceId, epoch, deviceId) => open(deviceKey, wrap, `wrap|${spaceId}|${epoch}|${deviceId}`);
export const sealLabel = (deviceKey, name) => seal(deviceKey, enc.encode(name), 'label');
export async function openLabel(deviceKey, ct) { try { return dec.decode(await open(deviceKey, ct, 'label')); } catch { return ''; } }
