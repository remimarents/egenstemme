// Tale: (1) innspilt lyd → (2) uttalekorrigert tekst → (3) knappens tekst. Web Speech nb-NO.
import { get } from './store.js';

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
const norm = (l) => (l || '').replaceAll('_', '-').toLowerCase();
const isNorwegian = (v) => /^(nb|no|nn)(-|$)/.test(norm(v.lang));

export function voices() {
  return synth ? synth.getVoices() : [];
}
export function norwegianVoices() {
  return voices().filter(isNorwegian);
}
export function onVoicesChanged(fn) {
  if (synth) synth.addEventListener?.('voiceschanged', fn);
}

let profileRef = null;
export function setSpeechProfile(p) { profileRef = p; }

function pickVoice() {
  const vs = voices();
  const choice = profileRef?.voice;
  if (choice) {
    const v = vs.find((x) => x.voiceURI === choice.uri) || vs.find((x) => x.name === choice.name);
    if (v) return v;
  }
  const nb = vs.filter(isNorwegian);
  return nb.find((v) => norm(v.lang) === 'nb-no' && v.default) || nb.find((v) => norm(v.lang) === 'nb-no') || nb[0] || null;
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
    if (v) u.voice = v;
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
    if (s.recordingId) merged.push({ ...s });
    else if (merged.length && !merged.at(-1).recordingId) merged.at(-1).text += ' ' + s.text;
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
