// Ordforråd og standardtavler (nivå 1/2/3). Data: data/vocab-nb.json
import { uid } from './store.js';

export const SIGN_SYMBOLS = {
  vil: 'img/tegn/vil.jpg',
  ferdig: 'img/tegn/ferdig.jpg',
  mer: 'img/tegn/mer.jpg',
  hjelp: 'img/tegn/hjelp.jpg',
};
// Hurtigfraser som får tegnsymbol
export const PHRASE_SIGNS = { 'f-jeg-trenger-hjelp': 'hjelp', 'f-jeg-er-ferdig': 'ferdig' };

export const WORD_CLASSES = {
  q: { name: 'Spørreord', color: '#8e5bd6' },
  pron: { name: 'Pronomen', color: '#f2c200' },
  verb: { name: 'Verb', color: '#2e9d4f' },
  noun: { name: 'Substantiv', color: '#f08a24' },
  adj: { name: 'Adjektiv', color: '#2f7fd8' },
  adv: { name: 'Adverb', color: '#8b5a2b' },
  prep: { name: 'Preposisjon', color: '#e05fa6' },
  social: { name: 'Sosialt', color: '#d87fb8' },
  neg: { name: 'Viktig / nekting', color: '#d93a3a' },
  folder: { name: 'Mappe', color: '#5d6b7a' },
  misc: { name: 'Annet', color: '#9aa5b1' },
  person: { name: 'Person', color: '#f2c200' },
  start: { name: 'Setningsstarter', color: '#9aa5b1' },
};

// ---------------------------------------------------------------------------
// Tavlestruktur (versjon 3)
//   Hjem (nivå 1: 4×3 · nivå 2: 6×6 · nivå 3: 8×6). Nivå 2 = rad 0–5, kol 0–5 av nivå 3 (samme plass).
//   Kolonner venstre→høyre følger Statpeds anbefaling (spørreord, pronomen, verb, substantiv, adjektiv):
//     spørreord | pronomen | hjelpeverb | handlingsverb | substantiv (mapper) | adjektiv/adverb/svar | beskrivelser | tid og småord
//   Alle kategorier = fast side 6×5 med hovedkategoriene i fast rekkefølge (Mine kort først).
//   Kategorier med undermapper: kategoriside (mapper) → underside (setningsstarter + ord, 6×5).
//   Data (ord, kategorier, symboler): data/vocab-nb.json, generert av tools/build_vocab3.py.
// ---------------------------------------------------------------------------
export const BOARD_VERSION = 3;
export const LEVELS = {
  1: { cols: 4, rows: 3, name: 'Nivå 1 – 12 ruter' },
  2: { cols: 6, rows: 6, name: 'Nivå 2 – 36 ruter' },
  3: { cols: 8, rows: 6, name: 'Nivå 3 – 48 ruter' },
};
export const HUB_ID = 'alle';
export const DUTY_ID = 'pajobb';
// Standard ordklasse (farge) for brukerens egne kort
export const CARD_DEFAULT_CLS = { 'mk-familie': 'person', 'mk-venner': 'person', 'mk-personale': 'person', 'mk-aktiviteter': 'verb', 'mk-steder': 'noun', 'mk-ting': 'noun' };
export const CARD_NOUN = { 'mk-familie': 'familiemedlem', 'mk-venner': 'venn', 'mk-personale': 'ansatt', 'mk-aktiviteter': 'aktivitet', 'mk-steder': 'sted', 'mk-ting': 'ting' };
export const isCardPage = (page) => page?.kind === 'cards';

let vocab = null;
export async function loadVocab() {
  if (vocab) return vocab;
  const res = await fetch('data/vocab-nb.json');
  vocab = await res.json();
  vocab.catById = Object.fromEntries(vocab.categories.map((c) => [c.id, c]));
  return vocab;
}
export const getVocab = () => vocab;

const autoSym = (o) => ({ src: 'auto', dagsplan: o.dagsplan || undefined, mulberry: o.mulberry || undefined });

export function wordCell(vocabId) {
  const w = vocab.words[vocabId];
  if (!w) return null;
  if (w.cls === 'start') {
    return { id: uid('c'), vocabId, label: `${w.label} …`, spoken: w.label, cls: 'start', symbol: { src: 'none' }, action: { type: 'word', starter: true }, hidden: false };
  }
  return { id: uid('c'), vocabId, label: w.label, cls: w.cls, symbol: autoSym(w), action: { type: 'word' }, hidden: false };
}
function folderCell(target, label, symSrc) {
  return { id: uid('c'), vocabId: `mappe-${target}`, label, cls: 'folder', symbol: autoSym(symSrc || {}), action: { type: 'folder', target }, hidden: false };
}
const catCell = (id) => { const c = vocab.catById[id]; return folderCell(id, c.label, c); };
const hubCell = () => folderCell(HUB_ID, 'Alle kategorier', { mulberry: 'menu' });

function cellFor(key) {
  if (!key) return null;
  if (key === '@alle') return hubCell();
  return key.startsWith('@') ? catCell(key.slice(1)) : wordCell(key);
}

export function homePage(level) {
  const L = LEVELS[level];
  const src = level === 1 ? vocab.level1 : vocab.master;
  const cells = [];
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) cells.push(cellFor(src[r]?.[c]));
  return { id: 'home', name: 'Hjem', cols: L.cols, rows: L.rows, cells, kind: 'home' };
}

const PAGE = { cols: 6, rows: 5 };
const fill = (cells) => { while (cells.length < PAGE.cols * PAGE.rows) cells.push(null); return cells.slice(0, PAGE.cols * PAGE.rows); };
const page = (id, name, cells, extra = {}) => ({ id, name, ...PAGE, cells: fill(cells), folder: true, ...extra });

function hubPage() {
  return page(HUB_ID, 'Alle kategorier', vocab.categories.map((c) => catCell(c.id)), { kind: 'hub' });
}

const starterCell = (text, id) => ({ id: uid('c'), vocabId: `start-${id}`, label: `${text} …`, spoken: text, cls: 'start', symbol: { src: 'none' }, action: { type: 'word', starter: true }, hidden: false });

function categoryPages(c) {
  const out = [];
  const mk = (sub, pid, name, extra) => {
    const cells = c.starter ? [starterCell(c.starter, c.id)] : [];
    for (const v of sub.words) cells.push(wordCell(v));
    return page(pid, name, cells, extra);
  };
  if (c.subs.length === 1 && c.subs[0].id === null) {
    out.push(mk(c.subs[0], c.id, c.label, { kind: 'words', cat: c.id }));
    return out;
  }
  out.push(page(c.id, c.label, c.subs.map((s) => folderCell(s.id, s.label, s)), { kind: 'category', cat: c.id }));
  for (const s of c.subs) {
    if (c.id === 'minekort') {
      const cells = [];
      if (s.id === 'mk-personale') cells.push({ id: uid('c'), vocabId: 'mappe-pajobb', label: 'Hvem er på jobb i dag?', cls: 'folder', symbol: { src: 'auto', dagsplan: 'hjelper', mulberry: 'care_assistant_1a' }, action: { type: 'folder', target: DUTY_ID }, hidden: false });
      out.push(page(s.id, s.label, cells, { kind: 'cards', cat: c.id, parent: c.id, emptyText: 'Her legger personalet inn egne kort med bilde og navn (voksenmenyen → Rediger tavla).' }));
    } else out.push(mk(s, s.id, s.label, { kind: 'words', cat: c.id, parent: c.id }));
  }
  return out;
}

function phrasesPage() {
  const cells = vocab.phrases.map((p) => ({
    id: uid('c'), vocabId: p.id, label: p.label, cls: p.cls,
    symbol: autoSym(p), action: { type: 'phrase' }, hidden: false,
  }));
  cells.push({
    id: uid('c'), vocabId: 'f-alarm', label: 'Ring etter hjelp!', spoken: 'Hjelp! Kan noen komme?', cls: 'neg',
    symbol: { src: 'auto', dagsplan: 'hjelper', mulberry: 'help_,_to' }, action: { type: 'phrase', alarm: true }, hidden: false,
  });
  while (cells.length < 16) cells.push(null);
  return { id: 'fraser', name: 'Hurtigfraser', cols: 4, rows: 4, cells, folder: true, kind: 'phrases' };
}

export function defaultBoard(level) {
  const pages = { home: homePage(level), fraser: phrasesPage(), [HUB_ID]: hubPage() };
  for (const c of vocab.categories) for (const p of categoryPages(c)) pages[p.id] = p;
  return { id: 'main', version: BOARD_VERSION, level, pages };
}

// Eldre tavler (versjon < 3) får ny struktur. Egne kort (Mine kort) tas med hvis de finnes.
export function upgradeBoard(old) {
  const fresh = defaultBoard(old.level || 2);
  for (const id of Object.keys(fresh.pages)) {
    if (fresh.pages[id].kind === 'cards' && old.pages?.[id]) fresh.pages[id] = old.pages[id];
  }
  return fresh;
}

// Ord som tidligere stod uten symbol, men nå har fått et: fyll inn symbolet i eksisterende tavler.
// Rører ikke plassering, egne symboler eller egne valg (bare «auto»-ruter uten symbol i dag).
export function refreshAutoSymbols(board) {
  let changed = 0;
  for (const p of Object.values(board?.pages || {})) {
    for (const c of p.cells || []) {
      if (!c || c.symbol?.src !== 'auto' || c.symbol.dagsplan || c.symbol.mulberry || !c.vocabId) continue;
      const w = vocab?.words?.[c.vocabId];
      if (!w || (!w.dagsplan && !w.mulberry)) continue;
      c.symbol = autoSym(w);
      changed++;
    }
  }
  return changed;
}

// «Hvem er på jobb i dag?» – bygges ut fra Personale-kortene som er huket av for dagens dato.
export const todayISO = () => new Date().toLocaleDateString('sv-SE');
export function dutyPeople(board) {
  const src = board.pages['mk-personale'];
  return (src?.cells || []).filter((c) => c && c.person);
}
export function dutyPage(board) {
  const on = dutyPeople(board).filter((c) => c.onDutyDate === todayISO() && !c.hidden);
  const n = on.length;
  const cols = n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.max(1, Math.ceil(n / cols));
  return { id: DUTY_ID, name: 'Hvem er på jobb i dag?', cols, rows, cells: on, folder: true, dynamic: true, kind: 'duty',
    emptyText: 'Ingen er lagt inn på jobb i dag. Personalet velger det i voksenmenyen.' };
}

// Bytt nivå: ord på nivå 2 og 3 beholder (rad, kol); egne endringer på samme plass beholdes.
export function changeLevel(board, newLevel) {
  const old = board.pages.home;
  const fresh = homePage(newLevel);
  const keep = board.level !== 1 && newLevel !== 1;
  if (keep) {
    for (let r = 0; r < fresh.rows; r++) for (let c = 0; c < fresh.cols; c++) {
      if (r < old.rows && c < old.cols) fresh.cells[r * fresh.cols + c] = old.cells[r * old.cols + c];
    }
  }
  const pages = { ...board.pages, home: fresh };
  return { ...board, level: newLevel, pages };
}

export function allVocabWords() {
  return Object.values(vocab.words).map((w) => w.label);
}

// Finn et ord/kort på tavla: returnerer [{label, path:[sidenavn…], stack:[sideId…], idx}] (for «Finn ord» i redigering)
export function findOnBoard(board, query) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const names = (id) => board.pages[id]?.name;
  const hits = [];
  for (const p of Object.values(board.pages)) {
    p.cells.forEach((cell, idx) => {
      if (!cell || cell.action?.type === 'folder') return;
      const l = (cell.label || '').toLowerCase().replace(/ …$/, '');
      if (!l.includes(q)) return;
      const stack = p.id === 'home' ? ['home'] : p.id === 'fraser' ? ['home', 'fraser']
        : p.parent ? ['home', p.parent, p.id] : p.cat && p.cat !== p.id ? ['home', p.cat, p.id] : ['home', p.id];
      hits.push({ label: cell.label, rank: l === q ? 0 : l.startsWith(q) ? 1 : 2, path: stack.map(names).filter(Boolean), stack, idx, cell });
    });
  }
  return hits.sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label, 'nb')).slice(0, 40);
}
