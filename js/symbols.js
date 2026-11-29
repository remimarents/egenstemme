// Symboler i v1: egne tegnsymboler, Dagsplan-symbolene og Mulberry Symbols (CC BY-SA 4.0), pluss egne foto.
// Alle bildefiler ligger på samme server som appen og caches av service workeren (virker uten nett).
import { get } from './store.js';
import { SIGN_SYMBOLS, PHRASE_SIGNS } from './vocab.js';

export const dagsplanUrl = (file) => `symbols/dagsplan/${file}.webp`;
export const mulberryUrl = (file) => `vendor/mulberry/EN/${encodeURIComponent(file)}.svg`;
export const SOURCES = {
  dagsplan: { name: 'Dagsplan', credit: 'Dagsplan-symboler (egne illustrasjoner)' },
  mulberry: { name: 'Mulberry', credit: 'Mulberry Symbols © Steve Lee, CC BY-SA 4.0' },
  sign: { name: 'Tegnsymbol', credit: 'Egne tegnsymboler for EgenStemme' },
  photo: { name: 'Eget foto', credit: '' },
};

const objectUrls = new Map();
export async function photoUrl(id) {
  if (objectUrls.has(id)) return objectUrls.get(id);
  const rec = await get('media', id);
  if (!rec?.blob) return null;
  const url = URL.createObjectURL(rec.blob);
  objectUrls.set(id, url);
  return url;
}

export function signSymbolFor(cell, profile) {
  if (!profile?.features?.signSymbols || !cell) return null;
  if (cell.symbol?.src !== 'auto') return null; // eget valg (foto, annet symbol) vinner
  const key = SIGN_SYMBOLS[cell.vocabId] ? cell.vocabId : PHRASE_SIGNS[cell.vocabId];
  return key ? SIGN_SYMBOLS[key] : null;
}

// Automatisk symbol for ord fra ordlisten: profilens foretrukne kilde først, så den andre.
export function autoChoice(symbol, profile) {
  const order = profile?.symbolPrefs?.primary === 'mulberry' ? ['mulberry', 'dagsplan'] : ['dagsplan', 'mulberry'];
  for (const src of order) if (symbol?.[src]) return { src, ref: symbol[src] };
  return null;
}

export function resolveSymbol(cell, profile) {
  const s = cell?.symbol;
  if (!s || s.src === 'none') return null;
  const sign = signSymbolFor(cell, profile);
  if (sign) return { src: 'sign', url: sign };
  const pick = s.src === 'auto' ? autoChoice(s, profile) : s;
  if (!pick) return null;
  if (pick.src === 'dagsplan') return { src: 'dagsplan', url: dagsplanUrl(pick.ref) };
  if (pick.src === 'mulberry') return { src: 'mulberry', url: mulberryUrl(pick.ref) };
  if (pick.src === 'sign') return { src: 'sign', url: SIGN_SYMBOLS[pick.ref] };
  if (pick.src === 'photo') return { src: 'photo', ref: pick.ref };
  return null;
}

export async function symbolUrl(cell, profile) {
  const r = resolveSymbol(cell, profile);
  if (!r) return null;
  return r.src === 'photo' ? photoUrl(r.ref) : r.url;
}

// ---------- Søk (lokalt, ingen nett nødvendig for selve søket) ----------
let index = null;
export async function loadSymbolIndex() {
  if (index) return index;
  const [dag, mul] = await Promise.all([fetch('data/dagsplan-symbols.json').then((r) => r.json()), fetch('data/mulberry-nb.json').then((r) => r.json())]);
  index = { dag, mul: mul.symboler, mulberryVersion: mul.mulberryVersion };
  return index;
}

// Samme normalisering som Dagsplans symbol-search.js
export function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('nb').trim();
}
export const englishName = (file) => file.replace(/_,_to$/, '').replace(/_,_/g, ' ').replace(/_/g, ' ').trim();

// localNames: profilens egne norske Mulberry-navn { fil: [ord] }
export async function searchSymbols(query, localNames = {}) {
  const q = normalize(query);
  if (!q) return [];
  const { dag, mul } = await loadSymbolIndex();
  const score = (label) => { const t = normalize(label); return t === q ? 0 : t.startsWith(q) ? 1 : t.includes(q) ? 2 : -1; };
  const hits = [];
  for (const d of dag) {
    const s = score(d.name);
    if (s >= 0) hits.push({ src: 'dagsplan', ref: d.file, label: d.name, s });
  }
  for (const [file, m] of Object.entries(mul)) {
    const nb = [...(localNames[file] || []), ...m.nb];
    let best = -1; let label = '';
    for (const w of nb) { const s = score(w); if (s >= 0 && (best < 0 || s < best)) { best = s; label = w; } }
    if (best >= 0) { hits.push({ src: 'mulberry', ref: file, label, s: best }); continue; }
    const enWords = normalize(englishName(file)).split(/\s+/);
    const en = normalize(englishName(file)) === q ? 0 : enWords.some((w) => w.startsWith(q)) ? 1 : -1;
    if (en >= 0) hits.push({ src: 'mulberry', ref: file, label: `${englishName(file)} (engelsk)`, s: en + 3, english: true });
  }
  const seen = new Set();
  return hits.sort((a, b) => a.s - b.s || (a.src === 'dagsplan' ? -1 : 1))
    .filter((h) => { const k = `${h.src}:${h.ref}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, 40);
}

export function urlFor(src, ref) {
  return src === 'dagsplan' ? dagsplanUrl(ref) : src === 'mulberry' ? mulberryUrl(ref) : null;
}

// Skaler foto ned før lagring (sparer plass)
export async function downscaleImage(file, max = 600) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
}

// Kvadratisk utsnitt (midten) – egnet for portrettfoto på kort. Respekterer EXIF-rotasjon.
export async function downscaleSquare(file, size = 480) {
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { bmp = await createImageBitmap(file); }
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement('canvas');
  c.width = c.height = Math.min(size, side);
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
}

// Hvor mange symbolfiler som ligger i offline-cachen
export async function offlineSymbolStatus() {
  try {
    const list = self.PB_SYMBOLS || [];
    const c = await caches.open('pb-symbols-v1');
    let n = 0;
    for (const u of list) if (await c.match(new URL(u, location.href).href)) n++;
    return { cached: n, total: list.length };
  } catch { return null; }
}
