// EgenStemme v1 – hovedmodul (tm-modus)
import { requestPersistence } from './store.js';
import { loadVocab, defaultBoard, upgradeBoard, refreshAutoSymbols, BOARD_VERSION, DUTY_ID } from './vocab.js';
import { state, loadState, saveBoard, saveProfile, currentPage, onRender, render, APP_VERSION, snapshot, defaultProfile } from './state.js';
import { renderGrid } from './board-view.js';
import { attachTouchGuard } from './touch-guard.js';
import { speakCell, speakSegments, stopAll, setSpeechProfile, beep } from './speech.js';
import { prefetchVoicePack } from './voice.js';
import { symbolUrl } from './symbols.js';
import { h, toast } from './ui.js';
import { openAdultMenu, openSettings, runSetupWizard, backupReminder } from './adult.js';
import { plannerUrl } from './config.js';
import { renderEditor, handleEditTap, attachEditDrag } from './editor.js';
import { shareBoot, startShare, askCode, setPendingKode, tryAcceptCode, isHomeScreenApp, showUseHomeScreen } from './share.js'; // deling + kryptert sikkerhetskopi
import { formsFor, openForms } from './forms.js';
import { isDemo, showDemoIntro, attachDemoGuard } from './demo.js';
const DEMO = isDemo();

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
  $('#btn-forms').disabled = !formsFor(state.strip[state.strip.length - 1]?.cell);
}

// «Ordform»: bytt siste ord i stripen til en annen form (spiser → spiste)
function changeLastForm() {
  const last = state.strip[state.strip.length - 1];
  if (!last) return;
  openForms(last.cell, (text) => {
    last.cell = { ...last.cell, label: text, spoken: text, recordingId: undefined };
    renderStrip();
    if (state.profile.tapMode !== 'stripe') speakCell(last.cell);
  });
}

function speakStrip() {
  if (!state.strip.length) return;
  speakSegments(state.strip.map((it) => ({ text: it.cell.spoken || it.cell.label, recordingId: it.cell.recordingId })));
  const s = $('#strip'); s.classList.add('speaking'); setTimeout(() => s.classList.remove('speaking'), 900);
}

// ---------- Navigasjon ----------
function goHome() { state.pageStack = ['home']; render(); }
function goBack() { if (state.pageStack.length > 1) state.pageStack.pop(); render(); }
function openPage(id) { if (state.board.pages[id] || id === DUTY_ID) { state.pageStack.push(id); render(); } }

function renderNav() {
  const page = currentPage();
  const inFolder = state.pageStack.length > 1;
  const title = $('#page-title');
  if (page.id === 'home') title.textContent = state.profile.displayName ? `${state.profile.displayName}` : 'Hjem';
  else {
    // Brødsmulesti: «Alle kategorier › Mat › Middag» – siste ledd er uthevet
    const names = state.pageStack.slice(1).map((id) => (id === DUTY_ID ? 'Hvem er på jobb i dag?' : state.board.pages[id]?.name)).filter(Boolean);
    title.replaceChildren(...names.flatMap((n, i) => [i ? h('span', { class: 'crumb-sep' }, ' › ') : null, h('span', { class: i === names.length - 1 ? 'crumb-last' : 'crumb' }, n)]).filter(Boolean));
  }
  $('#btn-back').disabled = !inFolder;
  $('#btn-home').classList.toggle('current', !inFolder);
  $('#btn-phrases').classList.toggle('current', page.id === 'fraser');
  $('#btn-cards').classList.toggle('current', state.pageStack[1] === 'minekort');
}

// ---------- Aktivering i tm-modus ----------
function activateCell(el) {
  const idx = Number(el.dataset.cell);
  const page = currentPage();
  const cell = page.cells[idx];
  if (!cell) return;
  if (state.mode === 'edit') return; // redigering håndteres i editor.js (trykk og dra)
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
// Hold fingeren 2 sekunder øverst til venstre for å skrive inn en ny kode fra planleggeren.
// Brukes når planleggeren kobler seg til på nytt. Ingen PIN-kode.
function attachRelinkCorner() {
  // Synlig knapp øverst til venstre. Holdes inne i 1,5 sekund for å unngå trykk ved et uhell.
  const el = h('button', { id: 'relink-corner', type: 'button', 'aria-label': 'Koble til planlegger (hold inne)', title: 'Hold inne for å koble til planlegger' }, '🔑 Planlegger');
  Object.assign(el.style, {
    position: 'fixed', left: 'max(10px, env(safe-area-inset-left))', top: 'max(10px, env(safe-area-inset-top))', zIndex: '60',
    padding: '10px 14px', minHeight: '44px', borderRadius: '14px', border: '0', background: '#16324f', color: '#fff',
    font: '600 15px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif', boxShadow: '0 4px 14px rgba(0,0,0,.25)',
    touchAction: 'none', userSelect: 'none', WebkitTouchCallout: 'none',
  });
  let timer = null;
  const cancel = () => { clearTimeout(timer); timer = null; el.style.opacity = ''; };
  el.addEventListener('pointerdown', () => {
    cancel();
    el.style.opacity = '.6';
    timer = setTimeout(async () => { timer = null; el.style.opacity = ''; await tryAcceptCode(await askCode()); }, 1500);
  });
  el.addEventListener('pointerup', cancel);
  el.addEventListener('pointerleave', cancel);
  el.addEventListener('pointercancel', cancel);
  document.body.append(el);
}
// ---------- Hovedrender ----------
function renderAll() {
  setSpeechProfile(state.profile);
  document.body.dataset.mode = state.mode;
  const app = $('#app');
  app.dataset.theme = state.profile.theme || 'lys';
  app.dataset.spacing = state.profile.spacing || 'normal';
  renderNav();
  renderStrip();
  if (state.mode === 'edit') renderEditor();
  else renderGrid(gridEl(), currentPage(), state.profile);
}

async function boot() {
  // Planleggere har en egen side med innlogging. Gamle snarveier (?planlegger / #planlegger) sendes dit.
  if (new URLSearchParams(location.search).has('planlegger') || location.hash === '#planlegger') { location.replace(plannerUrl()); return; }

  // Blokker sveip/zoom/kontekstmeny i tm-modus
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('dblclick', (e) => e.preventDefault());

  // Demoen bruker egen lagring og hopper over oppsett og deling
  if (DEMO) { const { setDbName } = await import('./store.js'); setDbName('egenstemme-demo'); }
  const share = DEMO ? {} : await shareBoot(); // QR-tilkobling / hjelper-modus
  if (share.stop) return;

  await loadVocab();
  await loadState();
  if (DEMO) { if (!state.profile?.setupDone) state.profile = { ...defaultProfile(), ...(state.profile || {}), setupDone: true }; }
  else if (!state.profile?.setupDone) {
    // Ny enhet: koden kommer fra QR-lenken, eller brukeren skriver den inn. Ingen veiviser og ingen valg:
    // standardoppsettet lages, og tavla vises. Stemme, nivå og alt annet settes av planleggeren.
    if (!share.fraKodeLenke) {
      // Kode skrives bare inn i appen fra Hjem-skjermen. Åpnes siden i Safari, vises en veiledning i stedet.
      if (!isHomeScreenApp()) { showUseHomeScreen(); return; }
      setPendingKode(await askCode());
    }
    state.profile = { ...defaultProfile(), setupDone: true };
    await saveProfile();
  }
  if (!state.board) {
    state.board = defaultBoard(state.profile.level);
    await saveBoard();
  } else if ((state.board.version || 1) < BOARD_VERSION) {
    // Ny tavlestruktur (v3). Den gamle tavla legges i Versjoner først.
    await snapshot(`Før oppgradering til tavle v${BOARD_VERSION}`);
    state.board = upgradeBoard(state.board);
    await saveBoard();
    setTimeout(() => toast('Tavla er oppdatert med flere ord og kategorier. Den gamle ligger under Versjoner.', 6000), 800);
  }
  if (refreshAutoSymbols(state.board)) await saveBoard(); // nye symboler til ord som manglet
  requestPersistence();
  onRender(renderAll);

  $('#btn-speak').addEventListener('click', speakStrip);
  $('#btn-del').addEventListener('click', () => { state.strip.pop(); renderStrip(); });
  $('#btn-clear').addEventListener('click', () => { state.strip = []; stopAll(); renderStrip(); });
  $('#btn-forms').addEventListener('click', changeLastForm);
  $('#btn-home').addEventListener('click', goHome);
  $('#btn-back').addEventListener('click', goBack);
  $('#btn-cards').addEventListener('click', () => { if (currentPage().id === 'minekort') goHome(); else { state.pageStack = ['home', 'minekort']; render(); } });
  $('#btn-phrases').addEventListener('click', () => { if (currentPage().id === 'fraser') goHome(); else { state.pageStack = ['home', 'fraser']; render(); } });
  $('#strip').addEventListener('click', speakStrip);
  attachTouchGuard(gridEl(), {
    getSettings: () => (state.mode === 'edit' ? { holdMs: 0, onRelease: false, repeatMs: 0, ignoreMulti: true } : state.profile.touch),
    onActivate: activateCell,
  });
  attachEditDrag(gridEl());
  if (!DEMO) attachRelinkCorner();
  render();
  if (DEMO) { showDemoIntro(); attachDemoGuard($('#grid')); }
  else startShare();
  // Planleggerdelen kan åpne innstillingene direkte (?hjelper=…&innst=1), uten å vise tavla først.
  if (share.helper && new URLSearchParams(location.search).has('innst')) {
    const u = new URL(location.href); u.searchParams.delete('innst'); history.replaceState(null, '', u.pathname + u.search);
    openSettings();
  }

  if (!DEMO) backupReminder();
  document.body.classList.remove('booting'); // tavla vises først når oppstarten er ferdig

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), { scope: new URL('../', import.meta.url).href }).catch(() => {});
  }
  // Last ned innleste ord i bakgrunnen, slik at stemmen virker uten nett.
  if ((state.profile?.voicePack ?? 'remi') !== 'device') setTimeout(() => prefetchVoicePack(), 4000);
  window.__pb = { state, render, version: APP_VERSION, openAdultMenu }; // for testing
}

boot().catch((err) => {
  console.error(err);
  document.body.classList.remove('booting');
  document.body.append(h('pre', { class: 'fatal' }, `EgenStemme kunne ikke starte: ${err.message}`));
});

export { goHome, renderStrip };
