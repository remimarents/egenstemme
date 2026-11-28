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
};

// Hovedrutenett 6 rader × 8 kolonner. Nivå 2 = rad 0–4, kol 0–5 (samme plass).
// Kolonner venstre→høyre: spørreord, pronomen, hjelpeverb, handlingsverb, adjektiv/adverb, mapper, ekstra.
const MASTER = [
  ['hva', 'jeg', 'vil', 'ga', 'ikke', '@mat', 'ja', 'na'],
  ['hvor', 'du', 'kan', 'spise', 'mer', '@drikke', 'nei', 'etterpa'],
  ['hvem', 'vi', 'liker', 'drikke', 'ferdig', '@folelser', 'stopp', 'igjen'],
  ['hei', 'det', 'har', 'se', 'bra', '@kropp', 'ta', 'pa'],
  ['hjelp', 'noen', 'er', 'leke', 'vondt', '@steder', 'gi', 'i'],
  ['hvorfor', 'han', 'trenger', 'komme', 'stor', '@aktiviteter', 'liten', 'med'],
];
const LEVEL1 = [
  ['ja', 'nei', 'hjelp', 'stopp'],
  ['jeg', 'vil', 'ikke', 'mer'],
  ['ferdig', 'spise', 'drikke', 'leke'],
];
export const LEVELS = {
  1: { cols: 4, rows: 3, name: 'Nivå 1 – 12 ruter' },
  2: { cols: 6, rows: 5, name: 'Nivå 2 – 30 ruter' },
  3: { cols: 8, rows: 6, name: 'Nivå 3 – 48 ruter' },
};

let vocab = null;
export async function loadVocab() {
  if (vocab) return vocab;
  const res = await fetch('data/vocab-nb.json');
  vocab = await res.json();
  return vocab;
}
export const getVocab = () => vocab;

export function wordCell(vocabId) {
  const w = vocab.words[vocabId];
  if (!w) return null;
  return {
    id: uid('c'), vocabId, label: w.label, cls: w.cls,
    symbol: { src: 'auto', dagsplan: w.dagsplan, mulberry: w.mulberry },
    action: { type: 'word' }, hidden: false,
  };
}
function folderCell(fid) {
  const f = vocab.folders.find((x) => x.id === fid);
  return {
    id: uid('c'), vocabId: `mappe-${fid}`, label: f.label, cls: 'folder',
    symbol: { src: 'auto', dagsplan: f.dagsplan, mulberry: f.mulberry },
    action: { type: 'folder', target: fid }, hidden: false,
  };
}

function cellFor(key) {
  if (!key) return null;
  return key.startsWith('@') ? folderCell(key.slice(1)) : wordCell(key);
}

export function homePage(level) {
  const L = LEVELS[level];
  const src = level === 1 ? LEVEL1 : MASTER;
  const cells = [];
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) cells.push(cellFor(src[r]?.[c]));
  return { id: 'home', name: 'Hjem', cols: L.cols, rows: L.rows, cells };
}

function folderPage(f, level) {
  const cols = 6;
  const rows = 3;
  const cells = [];
  cells.push({
    id: uid('c'), vocabId: `start-${f.id}`, label: `${f.starter} …`, spoken: f.starter, cls: 'misc',
    symbol: { src: 'none' }, action: { type: 'word', starter: true }, hidden: false,
  });
  for (const v of f.items) cells.push(wordCell(v));
  while (cells.length < cols * rows) cells.push(null);
  return { id: f.id, name: f.label, cols, rows, cells: cells.slice(0, cols * rows), folder: true };
}

function phrasesPage() {
  const cells = vocab.phrases.map((p) => ({
    id: uid('c'), vocabId: p.id, label: p.label, cls: p.cls,
    symbol: { src: 'auto', dagsplan: p.dagsplan, mulberry: p.mulberry }, action: { type: 'phrase' }, hidden: false,
  }));
  cells.push({
    id: uid('c'), vocabId: 'f-alarm', label: 'Ring etter hjelp!', spoken: 'Hjelp! Kan noen komme?', cls: 'neg',
    symbol: { src: 'auto', dagsplan: 'hjelper', mulberry: 'help_,_to' }, action: { type: 'phrase', alarm: true }, hidden: false,
  });
  while (cells.length < 12) cells.push(null);
  return { id: 'fraser', name: 'Hurtigfraser', cols: 4, rows: 3, cells, folder: true };
}

export function defaultBoard(level) {
  const pages = { home: homePage(level), fraser: phrasesPage() };
  for (const f of vocab.folders) pages[f.id] = folderPage(f, level);
  return { id: 'main', version: 1, level, pages };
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
