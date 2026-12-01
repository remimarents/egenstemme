// Ferdig innleste ord og fraser (Fish S2 Pro). Lydfilene ligger i voice/<stemme>/ og lagres for bruk uten nett.
// Nøkkelen er normalisert tekst, samme regel som tools/voice/collect.py.
export const VOICE_PACKS = { remi: { name: 'EgenStemme-stemmen (Remi)', dir: 'voice/remi/' } };
const CACHE = 'es-voice-remi-v1';

let manifest = null;     // { key: filnavn }
let loading = null;

export function voiceKey(t) {
  return String(t ?? '').normalize('NFC').trim().toLowerCase()
    .replace(/\s*…$/, '').replace(/[.!?,;:]+$/, '').trim().replace(/\s+/g, ' ');
}

export function loadVoicePack(id = 'remi') {
  const pack = VOICE_PACKS[id];
  if (!pack) return Promise.resolve(null);
  if (manifest) return Promise.resolve(manifest);
  loading ??= fetch(pack.dir + 'index.json').then((r) => (r.ok ? r.json() : null)).then((m) => { manifest = m; return m; }).catch(() => null);
  return loading;
}

/** URL til ferdig lydfil for teksten, eller null. */
// Finnes ikke teksten i pakken, lages den på forespørsel på mindagsplan.no og lagres i databasen (samme som Min Dagsplan).
// Svarer serveren ikke ennå, faller avspillingen tilbake til iPad-stemmen.
const ON_DEMAND = 'https://mindagsplan.no/api/voice/clip?t=';
export function clipFor(text, id = 'remi') {
  if (!manifest) return null;
  const file = manifest[voiceKey(text)];
  if (file) return VOICE_PACKS[id].dir + file;
  return navigator.onLine ? ON_DEMAND + encodeURIComponent(String(text)) : null;
}

/** Legger alle lydfilene i cachen i bakgrunnen, slik at stemmen virker uten nett. */
export async function prefetchVoicePack(id = 'remi') {
  if (!('caches' in window) || !navigator.onLine) return;
  const m = await loadVoicePack(id);
  if (!m) return;
  try {
    const cache = await caches.open(CACHE);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname.split('/').pop()));
    const missing = [...new Set(Object.values(m))].filter((f) => !have.has(f));
    for (let i = 0; i < missing.length; i += 12) {
      if (!navigator.onLine) return;
      await Promise.all(missing.slice(i, i + 12).map((f) => cache.add(VOICE_PACKS[id].dir + f).catch(() => {})));
    }
  } catch { /* privat modus eller full lagring: appen bruker nett eller iPad-stemmen */ }
}

export async function voicePackStatus(id = 'remi') {
  const m = await loadVoicePack(id);
  if (!m || !('caches' in window)) return null;
  try {
    const cache = await caches.open(CACHE);
    const have = new Set((await cache.keys()).map((r) => new URL(r.url).pathname.split('/').pop()));
    const files = [...new Set(Object.values(m))];
    return { cached: files.filter((f) => have.has(f)).length, total: files.length };
  } catch { return null; }
}
