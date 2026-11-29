// Tale: (1) innspilt lyd → (2) ferdig innlest stemme (voice/) → (3) uttalekorrigert tekst → (4) knappens tekst med Web Speech nb-NO.
import { clipFor, loadVoicePack } from './voice.js';
import { get } from './store.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const norm = (l) => (l || '').replace(/_/g, '-').toLowerCase();

export function isNorwegian(v) {
  const lang = norm(v?.lang);
  const name = (v?.name || '').toLowerCase();
  if (/^(nb|no|nn)(-|$)/.test(lang)) return true;
  if (/norwegian|norsk|norge/.test(lang)) return true;
  if (/norwegian|norsk/.test(name)) return true;
  return false;
}

export function voices() {
  try { return synth ? (synth.getVoices() || []) : []; } catch { return []; }
}
export function norwegianVoices() {
  return voices().filter(isNorwegian);
}

const voiceListeners = new Set();
let watching = false;
let pollTimer = null;
let polls = 0;

function notifyVoices() {
  for (const fn of voiceListeners) {
    try { fn(); } catch { /* */ }
  }
}

function startVoicePoll(reset = false) {
  if (!synth) return;
  if (reset) { clearInterval(pollTimer); pollTimer = null; polls = 0; }
  if (pollTimer) return;
  const tick = () => {
    polls += 1;
    try { synth.getVoices(); } catch { /* */ }
    notifyVoices();
    // iOS fyller listen sent og noen ganger uten voiceschanged
    if (polls >= 10) { clearInterval(pollTimer); pollTimer = null; }
  };
  tick();
  pollTimer = setInterval(tick, 350);
}

function watchVoices() {
  if (!synth || watching) return;
  watching = true;
  synth.addEventListener?.('voiceschanged', () => { notifyVoices(); startVoicePoll(true); });
  startVoicePoll();
}

export function onVoicesChanged(fn) {
  if (typeof fn === 'function') voiceListeners.add(fn);
  watchVoices();
}

/** Kjør når stemmevelgeren åpnes, slik at iOS får tid til å fylle listen. */
export function refreshVoices(fn) {
  if (typeof fn === 'function') voiceListeners.add(fn);
  watchVoices();
  startVoicePoll(true);
  fn?.();
}

watchVoices();

export function qualityLabel(name) {
  const n = name || '';
  if (/premium/i.test(n)) return 'Premium';
  if (/forbedret/i.test(n)) return 'forbedret';
  if (/enhanced/i.test(n)) return 'forbedret';
  if (/natural|neural/i.test(n)) return 'naturlig';
  if (/compact|kompakt/i.test(n)) return 'kompakt';
  return '';
}

export function voiceLabel(v) {
  const q = qualityLabel(v.name);
  const already = q && new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(v.name);
  let s = v.lang ? `${v.name} (${v.lang})` : v.name;
  if (q && !already) s += ` – ${q}`;
  if (v.localService === false) s += ' – nett';
  return s;
}

export function voiceKey(v, i) {
  return `${i}::${v.voiceURI || ''}::${v.name}::${norm(v.lang)}`;
}

export function findVoice(uri, name, lang) {
  const list = voices();
  if (uri && String(uri).includes('::')) {
    const [idx, u, nm, lg] = String(uri).split('::');
    const at = list[Number(idx)];
    if (at && (at.voiceURI || '') === u && at.name === nm) return at;
    return list.find((v) => (v.voiceURI || '') === u && v.name === nm && norm(v.lang) === lg)
      || list.find((v) => (v.voiceURI || '') === u && v.name === nm)
      || list.find((v) => v.name === nm && isNorwegian(v))
      || null;
  }
  if (uri) {
    const hits = list.filter((v) => v.voiceURI === uri);
    if (hits.length === 1) return hits[0];
    if (name && hits.length) {
      const named = hits.find((v) => v.name === name && (!lang || norm(v.lang) === norm(lang))) || hits.find((v) => v.name === name);
      if (named) return named;
    }
    if (hits[0]) return hits[0];
  }
  if (name) {
    const named = list.filter((v) => v.name === name);
    if (lang) {
      const hit = named.find((v) => norm(v.lang) === norm(lang));
      if (hit) return hit;
    }
    if (named.length) return named[0];
  }
  return null;
}

/** Alle norske stemmer, uten å slå sammen varianter med samme navn. Hvis ingen norske finnes, hele listen. */
export function listPickerVoices() {
  const all = voices();
  const nb = all.filter(isNorwegian);
  const list = nb.length ? nb.slice() : all.slice();
  if (nb.length) list.sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name) || (a.voiceURI || '').localeCompare(b.voiceURI || ''));
  return { list, norwegian: nb.length > 0 };
}

let profileRef = null;
export function setSpeechProfile(p) { profileRef = p; }

const QUALITY_RE = /premium|enhanced|forbedret|natural|neural/i;
const COMPACT_RE = /compact/i;

function voiceScore(v) {
  const lang = norm(v.lang);
  let s = 0;
  if (lang === 'nb-no') s += 20;
  else if (lang.startsWith('nb')) s += 16;
  else if (lang.startsWith('no')) s += 10;
  else if (lang.startsWith('nn')) s += 6;
  else if (isNorwegian(v)) s += 8;
  const name = v.name || '';
  if (/premium/i.test(name)) s += 60;
  else if (QUALITY_RE.test(name)) s += 50;
  if (COMPACT_RE.test(name)) s -= 25;
  if (v.localService !== false) s += 4;
  if (v.default) s += 2;
  if (/nora/i.test(v.name || '')) s += 8;
  if (/henrik/i.test(v.name || '')) s += 4;
  return s;
}

/** Beste norske stemme som er installert: Premium/Enhanced/forbedret/Natural/Neural først, deretter nb-NO, så annen no/nn. */
export function bestNorwegianVoice() {
  const nb = voices().filter(isNorwegian);
  if (!nb.length) return null;
  return [...nb].sort((a, b) => voiceScore(b) - voiceScore(a) || a.name.localeCompare(b.name))[0];
}

function pickVoice() {
  const choice = profileRef?.voice;
  if (choice) {
    const v = findVoice(choice.uri, choice.name, choice.lang);
    if (v) return v;
  }
  return bestNorwegianVoice();
}

/** Si en setning med beste norske stemme, uavhengig av brukerens valgte profilstemme. */
export function speakBest(text) {
  if (!synth || !text) return null;
  try { synth.cancel(); } catch { /* */ }
  const u = new SpeechSynthesisUtterance(String(text));
  const v = bestNorwegianVoice();
  if (v) {
    try { u.voice = v; } catch { /* tester og enkelte nettlesere avviser stemmeobjektet */ }
  }
  u.lang = v?.lang || 'nb-NO';
  u.rate = 1;
  try { synth.speak(u); } catch { /* */ }
  return v;
}

export function whenVoicesReady() {
  return new Promise((resolve) => {
    if (!synth) return resolve();
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    if (voices().length) return finish();
    onVoicesChanged(() => { if (voices().length) finish(); });
    setTimeout(finish, 3500);
  });
}

export function applyPronunciation(text) {
  const list = profileRef?.pronunciations || [];
  let out = String(text);
  for (const { text: t, spoken } of list) {
    if (!t || !spoken) continue;
    const re = new RegExp(`(^|[^\\p{L}])(${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?=$|[^\\p{L}])`, 'giu');
    out = out.replace(re, (_, pre) => pre + spoken);
  }
  return out;
}

let currentAudio = null;
let queue = [];
let playing = false;

export function stopAll() {
  queue = [];
  playing = false;
  try { synth?.cancel(); } catch { /* */ }
  if (currentAudio) { currentAudio.pause(); currentAudio = null; }
}

function speakText(text) {
  return new Promise((resolve) => {
    if (!synth || !text) return resolve();
    const u = new SpeechSynthesisUtterance(applyPronunciation(text));
    const v = pickVoice();
    if (v) {
      try { u.voice = v; } catch { /* */ }
    }
    u.lang = v?.lang || 'nb-NO';
    u.rate = profileRef?.rate || 1;
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    u.onend = finish; u.onerror = finish;
    // Sikkerhetsnett hvis onend aldri kommer (kjent i Safari)
    setTimeout(finish, 1500 + text.length * 180);
    synth.speak(u);
  });
}

/** Ferdig innlest stemme er på, med mindre stemmen er satt til iPad-stemmen. */
function usePack() { return (profileRef?.voicePack ?? 'remi') !== 'device'; }
loadVoicePack('remi');

function playClip(url) {
  return new Promise((resolve) => {
    const a = new Audio(url);
    currentAudio = a;
    a.playbackRate = profileRef?.rate || 1;
    let ok = false;
    a.onplaying = () => { ok = true; };
    a.onended = () => resolve(true);
    a.onerror = () => resolve(ok);
    a.play().catch(() => resolve(false));
  }).finally(() => { currentAudio = null; });
}

async function playRecording(id) {
  const rec = await get('media', id);
  if (!rec?.blob) return false;
  const url = URL.createObjectURL(rec.blob);
  await new Promise((resolve) => {
    const a = new Audio(url);
    currentAudio = a;
    a.onended = resolve; a.onerror = resolve;
    a.play().catch(resolve);
  });
  URL.revokeObjectURL(url);
  currentAudio = null;
  return true;
}

// segments: [{text, recordingId?}]
export function speakSegments(segments, { interrupt = true } = {}) {
  if (interrupt) stopAll();
  // Slå sammen tekst uten opptak til én ytring for naturlig flyt
  const merged = [];
  for (const s of segments) {
    // Ferdig innlest lyd brukes bare når uttaleordlisten ikke endrer teksten.
    const clip = !s.recordingId && usePack() && applyPronunciation(s.text) === String(s.text) ? clipFor(s.text) : null;
    const last = merged[merged.length - 1];
    if (s.recordingId || clip) merged.push({ ...s, clip });
    else if (last && !last.recordingId && !last.clip) last.text += ' ' + s.text;
    else merged.push({ text: s.text });
  }
  queue.push(...merged);
  if (!playing) run();
}

async function run() {
  playing = true;
  while (queue.length) {
    const s = queue.shift();
    if (s.recordingId && (await playRecording(s.recordingId))) continue;
    if (s.clip && (await playClip(s.clip))) continue;
    await speakText(s.text);
  }
  playing = false;
}

export function speakCell(cell) {
  speakSegments([{ text: cell.spoken || cell.label, recordingId: cell.recordingId }]);
}

// Kort klikk / alarm via WebAudio
let ctx = null;
export function beep({ freq = 880, ms = 40, volume = 0.08, times = 1 } = {}) {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < times; i++) {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = freq; g.gain.value = volume;
      o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * (ms / 1000) * 2;
      o.start(t); o.stop(t + ms / 1000);
    }
  } catch { /* */ }
}
