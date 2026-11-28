// Redigeringsmodus (voksen, bak kode): endre tekst, symbol, foto, lyd, skjul, flytt.
import { state, saveBoard, currentPage, render, snapshot } from './state.js';
import { renderGrid } from './board-view.js';
import { WORD_CLASSES, getVocab, SIGN_SYMBOLS } from './vocab.js';
import { h, toast, confirmDialog } from './ui.js';
import { searchSymbols, urlFor, downscaleImage, symbolUrl, resolveSymbol, SOURCES, englishName } from './symbols.js';
import { saveProfile } from './state.js';
import { put, uid } from './store.js';
import { canRecord, startRecording } from './recorder.js';
import { speakCell } from './speech.js';

const ed = { selected: null, moveMode: false, moveFrom: null, undo: [], redo: [], recorder: null };
const $ = (s) => document.querySelector(s);

export function enterEditMode() {
  ed.selected = null; ed.moveMode = false; ed.moveFrom = null; ed.undo = []; ed.redo = [];
  state.mode = 'edit';
  render();
  toast('Redigering: trykk på en knapp for å endre den, eller på + for å legge til.');
}

async function exitEditMode() {
  await saveBoard();
  await snapshot('Etter redigering');
  state.mode = 'tm';
  ed.selected = null;
  render();
  toast('Lagret');
}

function pushUndo() {
  ed.undo.push(JSON.stringify(state.board));
  if (ed.undo.length > 30) ed.undo.shift();
  ed.redo = [];
}
async function commit({ keepPanel = true } = {}) {
  await saveBoard();
  renderGridOnly();
  if (keepPanel) renderPanel();
}
function undo() {
  if (!ed.undo.length) return toast('Ingenting å angre');
  ed.redo.push(JSON.stringify(state.board));
  state.board = JSON.parse(ed.undo.pop());
  saveBoard(); render();
}
function redo() {
  if (!ed.redo.length) return toast('Ingenting å gjøre om');
  ed.undo.push(JSON.stringify(state.board));
  state.board = JSON.parse(ed.redo.pop());
  saveBoard(); render();
}

function renderGridOnly() {
  renderGrid($('#grid'), currentPage(), state.profile, { edit: true, selectedIdx: ed.selected, moveFrom: ed.moveFrom });
}

export function renderEditor() {
  const bar = $('#edit-bar');
  bar.replaceChildren(
    h('button', { class: 'btn primary', onclick: exitEditMode }, '✓ Ferdig'),
    h('button', { class: 'btn', onclick: undo, disabled: !ed.undo.length }, '↶ Angre'),
    h('button', { class: 'btn', onclick: redo, disabled: !ed.redo.length }, '↷ Gjør om'),
    h('button', { class: `btn${ed.moveMode ? ' on' : ''}`, onclick: () => { ed.moveMode = !ed.moveMode; ed.moveFrom = null; ed.selected = null; render(); } }, ed.moveMode ? '✥ Flytter …' : '✥ Flytt'),
    h('span', { class: 'edit-hint' }, ed.moveMode
      ? (ed.moveFrom == null ? 'Trykk på knappen som skal flyttes.' : 'Trykk der den skal stå (bytter plass). Husk: ord bør stå fast.')
      : 'Trykk på en knapp for å endre den.'),
  );
  renderGridOnly();
  renderPanel();
}

export function handleEditTap(idx) {
  const page = currentPage();
  if (ed.moveMode) {
    if (ed.moveFrom == null) { ed.moveFrom = idx; render(); return; }
    if (ed.moveFrom !== idx) {
      pushUndo();
      const a = page.cells[ed.moveFrom]; page.cells[ed.moveFrom] = page.cells[idx]; page.cells[idx] = a;
      saveBoard();
    }
    ed.moveFrom = null; render();
    return;
  }
  if (!page.cells[idx]) {
    pushUndo();
    page.cells[idx] = { id: uid('c'), label: 'Nytt ord', cls: 'noun', symbol: { src: 'none' }, action: { type: 'word' }, hidden: false, isNew: true };
    saveBoard();
  }
  ed.selected = idx;
  render();
}

function field(label, input, hint) {
  return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label), input, hint ? h('small', {}, hint) : null);
}

function renderPanel() {
  const panel = $('#edit-panel');
  const page = currentPage();
  const cell = ed.selected != null ? page.cells[ed.selected] : null;
  if (!cell) {
    panel.replaceChildren(h('div', { class: 'ep-empty' },
      h('h3', {}, page.name),
      h('p', {}, ed.moveMode ? 'Flyttemodus er på.' : 'Velg en knapp i rutenettet.'),
      h('p', { class: 'muted' }, 'Tomme ruter viser +. Skjulte knapper beholder plassen sin og vises ikke for tm.')));
    return;
  }
  const vocab = getVocab();
  const change = (fn) => { pushUndo(); fn(); delete cell.isNew; commit(); };

  // Tekst + hurtig-legg-til fra ordlisten
  const dl = h('datalist', { id: 'vocab-list' }, ...Object.values(vocab.words).map((w) => h('option', { value: w.label })));
  const labelIn = h('input', { class: 'input', value: cell.label, list: 'vocab-list', onchange: (e) => {
    const v = e.target.value.trim(); if (!v) return;
    const known = Object.values(vocab.words).find((w) => w.label.toLowerCase() === v.toLowerCase());
    change(() => {
      cell.label = v;
      if (known && (cell.isNew || cell.symbol?.src === 'none')) {
        cell.vocabId = known.id; cell.cls = known.cls; cell.symbol = { src: 'auto', dagsplan: known.dagsplan, mulberry: known.mulberry };
        toast(`Fant «${known.label}» i ordlisten – symbol og ordklasse er lagt til.`);
      }
    });
  } });
  const spokenIn = h('input', { class: 'input', value: cell.spoken || '', placeholder: cell.label, onchange: (e) => change(() => { cell.spoken = e.target.value.trim() || undefined; }) });
  const clsSel = h('select', { class: 'input', onchange: (e) => change(() => { cell.cls = e.target.value; }) },
    ...Object.entries(WORD_CLASSES).filter(([k]) => k !== 'folder' || cell.action?.type === 'folder').map(([k, v]) => h('option', { value: k, selected: cell.cls === k }, v.name)));

  // Symbol
  const preview = h('img', { class: 'sym-preview', alt: '' });
  symbolUrl(cell, state.profile).then((u) => { if (u) preview.src = u; else preview.replaceWith(h('div', { class: 'sym-preview none' }, 'Ingen symbol')); });
  const results = h('div', { class: 'sym-results' });
  const searchIn = h('input', { class: 'input', placeholder: 'Søk i Dagsplan- og Mulberry-symboler', value: '' });
  const pick = (hit) => change(() => {
    cell.symbol = { src: hit.src, ref: hit.ref };
    // Lær norsk navn for Mulberry-symbolet lokalt (kan eksporteres til oversettelsesfilen)
    if (hit.src === 'mulberry' && cell.label) {
      const names = state.profile.mulberryNames || (state.profile.mulberryNames = {});
      const list = names[hit.ref] || (names[hit.ref] = []);
      const word = cell.label.replace(/ …$/, '').trim().toLowerCase();
      if (word && !list.includes(word)) { list.push(word); saveProfile(); }
    }
  });
  const doSearch = async () => {
    const r = await searchSymbols(searchIn.value || cell.label, state.profile.mulberryNames);
    if (!r.length) { results.replaceChildren(h('p', { class: 'muted' }, 'Ingen treff. Prøv et annet ord – eller et engelsk ord for Mulberry.')); return; }
    results.replaceChildren(...r.map((hit) => h('button', { class: `sym-pick src-${hit.src}`, title: `${hit.label} – ${SOURCES[hit.src].name}`, onclick: () => pick(hit) },
      h('img', { src: urlFor(hit.src, hit.ref), alt: hit.label, loading: 'lazy' }),
      h('span', { class: 'sym-src' }, hit.src === 'dagsplan' ? 'D' : 'M'),
      h('span', { class: 'sym-name' }, hit.label))));
  };
  searchIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
  const current = resolveSymbol(cell, state.profile);
  const srcNote = current ? `Kilde: ${SOURCES[current.src]?.name || current.src}${cell.symbol?.src === 'auto' ? ' (automatisk)' : ''}${current.src === 'mulberry' && cell.symbol?.ref ? ` · ${englishName(cell.symbol.ref)}` : ''}` : '';
  const fileIn = h('input', { type: 'file', accept: 'image/*', class: 'hidden-file', onchange: async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const blob = await downscaleImage(f);
    const id = uid('foto');
    await put('media', id, { kind: 'photo', blob, createdAt: new Date().toISOString() });
    change(() => { cell.symbol = { src: 'photo', ref: id }; });
  } });
  const hasSign = SIGN_SYMBOLS[cell.vocabId];

  // Lyd
  const recBtn = h('button', { class: 'btn', disabled: !canRecord() }, ed.recorder ? '■ Stopp opptak' : '● Ta opp egen stemme');
  recBtn.addEventListener('click', async () => {
    if (!ed.recorder) {
      try { ed.recorder = await startRecording(); renderPanel(); toast('Tar opp … trykk Stopp når du er ferdig.'); } catch { toast('Fikk ikke tilgang til mikrofonen.'); }
    } else {
      const blob = await ed.recorder.stop(); ed.recorder = null;
      const id = uid('lyd');
      await put('media', id, { kind: 'audio', blob, createdAt: new Date().toISOString() });
      change(() => { cell.recordingId = id; });
      toast('Opptak lagret – det spilles i stedet for talesyntesen.');
    }
  });

  panel.replaceChildren(h('div', { class: 'ep' },
    h('div', { class: 'ep-head' }, h('h3', {}, cell.label), h('button', { class: 'btn ghost', onclick: () => { ed.selected = null; render(); } }, 'Lukk')),
    dl,
    field('Tekst på knappen', labelIn, 'Skriv et ord fra ordlisten for å få symbol automatisk.'),
    field('Sies som (uttale)', spokenIn, 'Tomt = teksten leses.'),
    field('Ordklasse / farge', clsSel),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Symbol'),
      h('div', { class: 'sym-row' }, preview,
        h('div', { class: 'col' },
          h('button', { class: 'btn', onclick: () => fileIn.click() }, '📷 Eget foto'), fileIn,
          srcNote ? h('small', { class: 'muted' }, srcNote) : null,
          cell.symbol?.src !== 'none' ? h('button', { class: 'btn ghost', onclick: () => change(() => { cell.symbol = { src: 'none' }; }) }, 'Fjern symbol') : null,
          hasSign ? h('small', { class: 'muted' }, state.profile.features.signSymbols ? 'Tegnsymbol vises (kan slås av i Innstillinger).' : 'Tegnsymbol finnes (slått av i Innstillinger).') : null)),
      h('div', { class: 'row' }, searchIn, h('button', { class: 'btn', onclick: doSearch }, 'Søk')),
      results),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Lyd'),
      h('div', { class: 'row wrap' }, recBtn,
        h('button', { class: 'btn', onclick: () => speakCell(cell) }, '▶ Hør'),
        cell.recordingId ? h('button', { class: 'btn ghost', onclick: () => change(() => { delete cell.recordingId; }) }, 'Slett opptak') : null),
      !canRecord() ? h('small', { class: 'muted' }, 'Opptak støttes ikke i denne nettleseren.') : null),
    cell.action?.type === 'folder' ? h('button', { class: 'btn', onclick: () => { state.pageStack.push(cell.action.target); ed.selected = null; render(); } }, '📂 Åpne mappen for å redigere den') : null,
    h('div', { class: 'row wrap ep-foot' },
      h('button', { class: 'btn', onclick: () => change(() => { cell.hidden = !cell.hidden; }) }, cell.hidden ? '👁 Vis knappen' : '🙈 Skjul knappen'),
      cell.action?.type !== 'folder' ? h('button', { class: 'btn danger', onclick: async () => {
        if (!(await confirmDialog(`Slette «${cell.label}»? Ruten blir tom. Du kan angre.`, { ok: 'Slett', danger: true }))) return;
        pushUndo(); page.cells[ed.selected] = null; ed.selected = null; commit();
      } }, 'Slett') : null),
  ));
}
