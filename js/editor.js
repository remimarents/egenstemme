// Redigeringsmodus (voksen, bak kode): endre tekst, symbol, foto, lyd, skjul, flytt.
import { state, saveBoard, currentPage, render, snapshot } from './state.js';
import { renderGrid } from './board-view.js';
import { WORD_CLASSES, getVocab, SIGN_SYMBOLS, isCardPage, CARD_DEFAULT_CLS, findOnBoard, todayISO, MY_PHRASES } from './vocab.js';
import { openCardDialog } from './cards.js';
import { h, toast, confirmDialog, openPanel, closePanel } from './ui.js';
import { searchSymbols, urlFor, downscaleImage, downscaleSquare, symbolUrl, resolveSymbol, SOURCES, englishName } from './symbols.js';
import { saveProfile } from './state.js';
import { put, del, uid } from './store.js';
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
  bar.replaceChildren(...[
    h('button', { class: 'btn primary', onclick: exitEditMode }, '✓ Ferdig'),
    h('button', { class: 'btn', onclick: undo, disabled: !ed.undo.length }, '↶ Angre'),
    h('button', { class: 'btn', onclick: redo, disabled: !ed.redo.length }, '↷ Gjør om'),
    h('button', { class: `btn${ed.moveMode ? ' on' : ''}`, onclick: () => { ed.moveMode = !ed.moveMode; ed.moveFrom = null; ed.selected = null; render(); } }, ed.moveMode ? '✥ Flytter …' : '✥ Flytt'),
    isCardPage(currentPage()) ? h('button', { class: 'btn accent', onclick: () => addCard(currentPage(), null) }, '＋ Nytt kort') : null,
    h('button', { class: 'btn', onclick: openFind }, '🔎 Finn ord'),
    h('span', { class: 'edit-hint' }, ed.moveMode
      ? (ed.moveFrom == null ? 'Trykk på knappen som skal flyttes.' : 'Trykk der den skal stå (bytter plass). Husk: ord bør stå fast.')
      : 'Trykk på en knapp for å endre den.'),
  ].filter(Boolean)); // null her ble ellers vist som teksten «null» i redigeringslinjen
  renderGridOnly();
  renderPanel();
}

async function addCard(page, idx) {
  const r = await openCardDialog(page.id);
  if (!r) return;
  let target = idx;
  if (target == null || page.cells[target]) target = page.cells.findIndex((c) => !c);
  if (target < 0) { toast('Siden er full. Slett et kort først.'); return; }
  pushUndo();
  let symbol = { src: 'none' };
  if (r.blob) {
    const id = uid('foto');
    await put('media', id, { kind: 'photo', blob: r.blob, createdAt: new Date().toISOString() });
    symbol = { src: 'photo', ref: id };
  }
  // Hent siden på nytt: synk eller angre/gjør om kan ha byttet ut state.board mens dialogen var åpen.
  // Ellers blir kortet skrevet til en gammel kopi, som ikke lagres.
  const pg = state.board.pages[page.id] || page;
  if (target == null || pg.cells[target]) target = pg.cells.findIndex((c) => !c);
  if (target < 0) { toast('Siden er full. Slett et kort først.'); return; }
  pg.cells[target] = { id: uid('c'), label: r.name, cls: CARD_DEFAULT_CLS[pg.id] || 'noun', symbol, action: { type: 'word' }, hidden: false, userCard: true, ...(pg.id === 'mk-personale' ? { person: true } : {}) };
  ed.selected = target;
  await saveBoard();
  render();
  toast(`«${r.name}» er lagt til.`);
}

// «Legg til»: snarveier til det personalet oftest vil legge inn selv.
function goTo(stack) { state.pageStack = stack; ed.selected = null; ed.moveMode = false; }
async function addCardOn(pageId) {
  const page = state.board.pages[pageId];
  if (!page) return toast('Fant ikke siden.');
  goTo(['home', 'minekort', pageId]); render();
  await addCard(page, null);
}
function addOwnOn(pageId, stack) {
  const page = state.board.pages[pageId];
  if (!page) return toast('Fant ikke siden.');
  const idx = page.cells.indexOf(null);
  goTo(stack);
  if (idx < 0) { render(); return toast('Siden er full. Slett eller bytt ut en knapp først.'); }
  handleEditTap(idx);
  toast('Skriv teksten i feltet til høyre.');
}
function addHere() {
  const page = currentPage();
  if (page.dynamic || isCardPage(page)) return isCardPage(page) ? addCard(page, null) : toast('Velg en annen side.');
  const idx = page.cells.indexOf(null);
  if (idx < 0) return toast('Denne siden er full. Gå til en side med tomme ruter (+), eller bruk «Mine kort».');
  handleEditTap(idx);
}
function addSection() {
  const b = (ico, text, fn) => h('button', { class: 'add-btn', type: 'button', onclick: fn }, h('span', { class: 'add-ico' }, ico), h('span', {}, text));
  return h('section', { class: 'add-sec' },
    h('h3', {}, 'Legg til'),
    h('div', { class: 'add-grid' },
      b('🧑‍⚕️', 'Personale med bilde', () => addCardOn('mk-personale')),
      b('👪', 'Familie med bilde', () => addCardOn('mk-familie')),
      b('🧑‍🤝‍🧑', 'Venn med bilde', () => addCardOn('mk-venner')),
      b('⭐', 'Favoritt eller ting med bilde', () => addCardOn('mk-ting')),
      b('💬', 'Egen frase', () => addOwnOn(MY_PHRASES, ['home', 'minekort', MY_PHRASES])),
      b('🔤', 'Eget ord på denne siden', addHere)),
    h('p', { class: 'muted' }, 'Bilder lagres bare på denne iPaden og i den krypterte sikkerhetskopien.'),
    myCardsNav());
}
// Mine kort som tekstliste i panelet: rett til Familie, Personale osv. uten å lete i rutenettet.
function myCardsNav() {
  const cat = getVocab()?.catById?.minekort;
  if (!cat) return null;
  const cur = currentPage().id;
  const count = (id) => (state.board.pages[id]?.cells || []).filter(Boolean).length;
  return h('div', { class: 'mk-nav' },
    h('h3', {}, 'Mine kort'),
    ...cat.subs.filter((sub) => state.board.pages[sub.id]).map((sub) => h('button', {
      type: 'button', class: `mk-link${cur === sub.id ? ' current' : ''}`,
      onclick: () => { goTo(['home', 'minekort', sub.id]); render(); },
    }, h('span', {}, sub.label), h('span', { class: 'muted' }, String(count(sub.id))))));
}

// Finn et ord på tavla (viser hvor det ligger) og hopp dit.
function openFind() {
  const out = h('div', { class: 'find-results' });
  const input = h('input', { class: 'input', placeholder: 'Skriv et ord, f.eks. «egg» eller «tannlege»', 'aria-label': 'Finn ord', autocomplete: 'off' });
  const run = () => {
    const hits = findOnBoard(state.board, input.value);
    if (!input.value.trim()) { out.replaceChildren(); return; }
    if (!hits.length) { out.replaceChildren(h('p', { class: 'muted' }, 'Ingen treff på tavla. Du kan legge til ordet selv med + i en tom rute.')); return; }
    out.replaceChildren(...hits.map((x) => h('button', { class: 'find-hit', onclick: () => {
      closePanel(); state.pageStack = x.stack; ed.selected = x.idx; ed.moveMode = false; render();
    } }, h('strong', {}, x.label), h('span', { class: 'muted' }, x.path.join(' › ')))));
  };
  input.addEventListener('input', run);
  openPanel('Finn ord', h('div', {}, input, out));
  setTimeout(() => input.focus(), 50);
}

export function handleEditTap(idx) {
  const page = currentPage();
  if (page.dynamic) { toast('Denne siden lages av Personale-kortene. Endre kortene under Mine kort → Personale.'); return; }
  if (!page.cells[idx] && isCardPage(page)) { addCard(page, idx); return; }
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
    const phrase = page.kind === 'phrases';
    page.cells[idx] = { id: uid('c'), label: phrase ? 'Ny frase' : 'Nytt ord', cls: phrase ? 'social' : 'noun', symbol: { src: 'none' }, action: { type: phrase ? 'phrase' : 'word' }, hidden: false, isNew: true };
    saveBoard();
  }
  ed.selected = idx;
  render();
}

// Dra og slipp i redigering: dra en knapp over en annen rute for å bytte plass. Et enkelt trykk gjør det samme som før.
// Trykk håndteres her (ikke i berøringsvernet), så et trykk og et drag ikke blir to ting.
let drag = null;
export function attachEditDrag(root) {
  const cellUnder = (x, y) => document.elementFromPoint(x, y)?.closest?.('[data-cell]') || null;
  const mark = (el) => {
    root.querySelectorAll('.drop-target').forEach((x) => { x.classList.remove('drop-target'); });
    if (el) el.classList.add('drop-target');
  };
  root.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'edit') return;
    const el = e.target.closest?.('[data-cell]');
    if (!el) return;
    drag = { idx: Number(el.dataset.cell), x: e.clientX, y: e.clientY, dragging: false, id: e.pointerId };
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id || ed.moveMode || currentPage().dynamic) return;
    if (!drag.dragging) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 12) return;
      drag.dragging = true;
      root.querySelector(`[data-cell="${drag.idx}"]`)?.classList.add('drag-from');
    }
    mark(cellUnder(e.clientX, e.clientY));
  });
  const finish = (e, cancelled) => {
    const st = drag;
    drag = null;
    mark(null);
    if (!st || e.pointerId !== st.id || state.mode !== 'edit') return;
    if (!st.dragging) { if (!cancelled) handleEditTap(st.idx); return; }
    root.querySelector('.drag-from')?.classList.remove('drag-from');
    if (cancelled) return;
    const to = cellUnder(e.clientX, e.clientY);
    const toIdx = to ? Number(to.dataset.cell) : null;
    if (toIdx == null || toIdx === st.idx) return;
    const page = currentPage();
    if (page.dynamic) return;
    pushUndo();
    const a = page.cells[st.idx]; page.cells[st.idx] = page.cells[toIdx]; page.cells[toIdx] = a;
    saveBoard();
    render();
  };
  root.addEventListener('pointerup', (e) => finish(e, false));
  root.addEventListener('pointercancel', (e) => finish(e, true));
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
      addSection(),
      h('h3', {}, page.name),
      h('p', {}, ed.moveMode ? 'Flyttemodus er på.' : 'Trykk på en knapp i rutenettet for å endre den.'),
      h('p', { class: 'muted' }, isCardPage(page) ? 'Trykk + eller «＋ Nytt kort» for å legge inn bilde og navn.' : 'Tomme ruter viser +. Skjulte knapper beholder plassen sin og vises ikke for tm.')));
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
    const blob = cell.userCard ? await downscaleSquare(f) : await downscaleImage(f);
    const id = uid('foto');
    await put('media', id, { kind: 'photo', blob, createdAt: new Date().toISOString() });
    const old = cell.userCard && cell.symbol?.src === 'photo' ? cell.symbol.ref : null;
    change(() => { cell.symbol = { src: 'photo', ref: id }; });
    if (old) { await del('media', old); ed.undo = []; ed.redo = []; } // gammelt personbilde fjernes fra iPaden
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
    h('div', { class: 'ep-head' }, h('h3', {}, cell.label),
      // Mappen åpnes øverst, ellers havner knappen nederst i panelet og kan være utenfor skjermen.
      cell.action?.type === 'folder' ? h('button', { class: 'btn primary', onclick: () => { state.pageStack.push(cell.action.target); ed.selected = null; render(); } }, '📂 Åpne mappen') : null,
      h('button', { class: 'btn ghost', onclick: () => { ed.selected = null; render(); } }, 'Lukk')),
    dl,
    field('Tekst på knappen', labelIn, 'Skriv et ord fra ordlisten for å få symbol automatisk.'),
    field('Sies som (uttale)', spokenIn, 'Tomt = teksten leses.'),
    field('Ordklasse / farge', clsSel),
    cell.person ? h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Hvem er på jobb i dag?'),
      h('button', { class: `btn${cell.onDutyDate === todayISO() ? ' on' : ''}`, onclick: () => change(() => { if (cell.onDutyDate === todayISO()) delete cell.onDutyDate; else cell.onDutyDate = todayISO(); }) },
        cell.onDutyDate === todayISO() ? '✓ På jobb i dag (trykk for å fjerne)' : 'Legg til som «på jobb i dag»'),
      h('small', {}, 'Gjelder bare i dag. Vises for bruker under Personale → «Hvem er på jobb i dag?».')) : null,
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
        const photo = cell.userCard && cell.symbol?.src === 'photo';
        if (!(await confirmDialog(photo ? `Slette «${cell.label}»? Bildet fjernes også fra iPaden og kan ikke hentes tilbake.` : `Slette «${cell.label}»? Ruten blir tom. Du kan angre.`, { ok: 'Slett', danger: true }))) return;
        if (photo) { await del('media', cell.symbol.ref); ed.undo = []; ed.redo = []; } else pushUndo();
        page.cells[ed.selected] = null; ed.selected = null; commit();
      } }, 'Slett') : null),
  ));
}
