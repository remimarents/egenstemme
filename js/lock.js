// Lokal kode (4 sifre) for voksenmodus. Ingen master-kode. Feil 5 ganger → 30 s ventetid.
const enc = new TextEncoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export async function hashPin(pin, saltB64) {
  const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256);
  return { hash: b64(bits), salt: b64(salt) };
}

const LOCK_KEY = 'pb-lockout';
function state() {
  try { return JSON.parse(localStorage.getItem(LOCK_KEY)) || { fails: 0, until: 0 }; } catch { return { fails: 0, until: 0 }; }
}
function save(s) { try { localStorage.setItem(LOCK_KEY, JSON.stringify(s)); } catch { /* */ } }

export function lockedFor() {
  return Math.max(0, state().until - Date.now());
}

export async function verifyPin(profile, pin) {
  if (lockedFor() > 0) return { ok: false, waitMs: lockedFor() };
  const { hash } = await hashPin(pin, profile.lockSalt);
  if (hash === profile.lockHash) { save({ fails: 0, until: 0 }); return { ok: true }; }
  const s = state();
  s.fails += 1;
  if (s.fails >= 5) { s.until = Date.now() + 30000; s.fails = 0; }
  save(s);
  return { ok: false, waitMs: lockedFor(), fails: s.fails };
}
