// PrateBoks v1 – hovedmodul (tm-modus)
import { requestPersistence } from './store.js';
import { loadVocab, defaultBoard } from './vocab.js';
import { state, loadState, saveBoard, currentPage, onRender, render, APP_VERSION } from './state.js';
import { renderGrid } from './board-view.js';
import { attachTouchGuard } from './touch-guard.js';
import { speakCell, speakSegments, stopAll, setSpeechProfile, beep } from './speech.js';
import { symbolUrl } from './symbols.js';
import { h, toast } from './ui.js';
import { openAdultMenu, runSetupWizard, backupReminder } from './adult.js';
import { renderEditor, handleEditTap } from './editor.js';

const $ = (s) => document.querySelector(s);
const gridEl = () => $('#grid');

// ---------- Meldingsstripe ----------
function renderStrip() {
  const strip = $('#strip');
  if (!state.strip.length) {
    strip.replaceChildren(h('span', { class: 'strip-hint' }, state.profile.tapMode === 'snakk' ? 'Trykk på et ord for å si det' : 'Trykk på ord for å lage en setning'));
  } else {
    strip.replaceChildren(...state.strip.map((it) => {
      const img = h('img', { alt: '' });
      symbolUrl(it.cell, state.profile).then((u) => { if (u) img.src = u; else img.remove(); });
      return h('span', { class: 'chip', style: { '--wc': '' } }, it.cell.symbol?.src === 'none' ? null : img, h('span', {}, it.cell.label));
    }));
    strip.scrollLeft = strip.scrollWidth;
  }
  $('#strip-bar').classList.toggle('speak-only', state.profile.tapMode === 'snakk');
}

function speakStrip() {
  if (!state.strip.length) return;
  speakSegments(state.strip.map((it) => ({ text: it.cell.spoken || it.cell.label, recordingId: it.cell.recordingId })));
  const s = $('#strip'); s.classList.add('speaking'); setTimeout(() => s.classList.remove('speaking'), 900);
}

// ---------- Navigasjon ----------
function goHome() { state.pageStack = ['home']; render(); }
function goBack() { if (state.pageStack.length > 1) state.pageStack.pop(); render(); }
function openPage(id) { if (state.board.pages[id]) { state.pageStack.push(id); render(); } }

function renderNav() {
  const page = currentPage();
  const inFolder = state.pageStack.length > 1;
  $('#page-title').textContent = page.id === 'home' ? (state.profile.displayName ? `${state.profile.displayName}` : 'Hjem') : page.name;
  $('#btn-back').disabled = !inFolder;
  $('#btn-home').classList.toggle('current', !inFolder);
  $('#btn-phrases').classList.toggle('current', page.id === 'fraser');
}

// ---------- Aktivering i tm-modus ----------
function activateCell(el) {
  const idx = Number(el.dataset.cell);
  const page = currentPage();
  const cell = page.cells[idx];
  if (!cell) return;
  if (state.mode === 'edit') { handleEditTap(idx); return; }
  if (state.profile.touch.clickSound) beep();
  const t = cell.action?.type;
  if (t === 'folder') { openPage(cell.action.target); return; }
  if (t === 'phrase') {
    if (cell.action.alarm && state.profile.features.alarmSound) beep({ freq: 1200, ms: 160, volume: 0.25, times: 3 });
    speakCell(cell);
    if (state.profile.features.autoHome && state.pageStack.length > 1) setTimeout(goHome, 350);
    return;
  }
  const mode = state.profile.tapMode;
  if (mode !== 'stripe') speakCell(cell);
  if (mode !== 'snakk') { state.strip.push({ cell: { ...cell } }); renderStrip(); }
  if (state.profile.features.autoHome && page.folder && !cell.action?.starter) setTimeout(goHome, 350);
}

// ---------- Skjult hjørne (lang-trykk 2 s) ----------
function attachCorner() {
  const c = $('#corner');
  let timer = null;
  const start = (e) => { e.preventDefault(); c.classList.add('arming'); timer = setTimeout(() => { c.classList.remove('arming'); openAdultMenu(); }, 2000); };
  const stop = () => { clearTimeout(timer); c.classList.remove('arming'); };
  c.addEventListener('pointerdown', start);
  c.addEventListener('pointerup', stop);
  c.addEventListener('pointerleave', stop);
  c.addEventListener('pointercancel', stop);
}

// ---------- Hovedrender ----------
function renderAll() {
  setSpeechProfile(state.profile);
  document.body.dataset.mode = state.mode;
  renderNav();
  renderStrip();
  if (state.mode === 'edit') renderEditor();
  else renderGrid(gridEl(), currentPage(), state.profile);
}

async function boot() {
  // Blokker sveip/zoom/kontekstmeny i tm-modus
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  await loadVocab();
  await loadState();
  if (!state.profile?.setupDone) {
    await runSetupWizard();
  }
  if (!state.board) {
    state.board = defaultBoard(state.profile.level);
    await saveBoard();
  }
  requestPersistence();
  onRender(renderAll);

  $('#btn-speak').addEventListener('click', speakStrip);
  $('#btn-del').addEventListener('click', () => { state.strip.pop(); renderStrip(); });
  $('#btn-clear').addEventListener('click', () => { state.strip = []; stopAll(); renderStrip(); });
  $('#btn-home').addEventListener('click', goHome);
  $('#btn-back').addEventListener('click', goBack);
  $('#btn-phrases').addEventListener('click', () => { if (currentPage().id === 'fraser') goHome(); else { state.pageStack = ['home', 'fraser']; render(); } });
  $('#strip').addEventListener('click', speakStrip);
  attachCorner();
  attachTouchGuard(gridEl(), {
    getSettings: () => (state.mode === 'edit' ? { holdMs: 0, onRelease: false, repeatMs: 0, ignoreMulti: true } : state.profile.touch),
    onActivate: activateCell,
  });
  render();

  backupReminder();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: new URL('../', import.meta.url).href }).catch(() => {});
  }
  window.__pb = { state, render, version: APP_VERSION, openAdultMenu }; // for testing
}

boot().catch((err) => {
  console.error(err);
  document.body.append(h('pre', { class: 'fatal' }, `PrateBoks kunne ikke starte: ${err.message}`));
});

export { goHome, renderStrip };
