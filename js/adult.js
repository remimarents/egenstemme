// Meny og innstillinger i planleggermodus (tavla). Ingen kode, ingen veiviser og ingen sikkerhetskopi på enheten:
// alt dette styres fra planleggeren.
import { state, saveProfile, render, APP_VERSION } from './state.js';
import { h, openPanel, closePanel, toast, download, fmtDate } from './ui.js';
import { LEVELS, changeLevel, SIGN_SYMBOLS } from './vocab.js';
import { speakSegments, setSpeechProfile, listPickerVoices, voiceKey, findVoice, voiceLabel, refreshVoices } from './speech.js';
import { attachTouchGuard } from './touch-guard.js';
import { offlineSymbolStatus, dagsplanUrl, mulberryUrl } from './symbols.js';
import { openFindWord } from './find.js';
import { listSnapshots } from './store.js';
import { enterEditMode } from './editor.js';
import { openSignList } from './signs.js';
import { openDutyList } from './cards.js';
import { sharingAvailable } from './config.js';
import { sloganEl } from './brand.js';
import { voicePackStatus, prefetchVoicePack, loadVoicePack } from './voice.js';

// ---------------- Meny (i planleggermodus) ----------------
// Knappen «Meny» i planleggerens linje. Brukeren har ingen meny på egen enhet.
export function openAdultMenu() { showMenu(); }

function showMenu() {
  const tile = (icon, title, desc, fn) => h('button', { class: 'tile', onclick: fn }, h('span', { class: 'tile-icon' }, icon), h('strong', {}, title), h('small', {}, desc));
  const body = h('div', {},
    h('div', { class: 'tiles' },
      tile('✏️', 'Rediger tavla', 'Tekst, symbol, foto, lyd, skjul og flytt', () => { closePanel(); enterEditMode(); }),
      tile('👥', 'Hvem er på jobb i dag?', 'Velg personale som vises for bruker', openDutyList),
      tile('🔎', 'Finn et ord', 'Se hvor et ord står, så du kan modellere', openFindWord),
      tile('🤟', 'Tegn til tale', 'Tegnliste: lærer / kan / bruker', openSignList),
      tile('⚙️', 'Innstillinger', 'Tale, berøring, nivå og visning', openSettings),
      tile('🕘', 'Versjoner', 'Gå tilbake til et tidligere oppsett', openVersions)),
    sloganEl('p', 'menu-slogan'));
  openPanel('Meny', body);
}

// ---------------- Innstillinger ----------------
export function openSettings() {
  const p = state.profile;
  const save = () => { saveProfile(); render(); };
  const sec = (title, ...kids) => h('section', { class: 'set-sec' }, h('h3', {}, title), ...kids);
  const toggle = (label, get, set, hint) => h('label', { class: 'toggle' },
    h('input', { type: 'checkbox', checked: get(), onchange: (e) => { set(e.target.checked); save(); } }), h('span', { class: 'sw' }), h('span', {}, label, hint ? h('small', {}, hint) : null));
  const range = (label, min, max, step, get, set, fmt) => {
    const out = h('output', {}, fmt(get()));
    return h('label', { class: 'field' }, h('span', { class: 'field-label' }, label, ' ', out),
      h('input', { type: 'range', min, max, step, value: get(), oninput: (e) => { set(Number(e.target.value)); out.textContent = fmt(Number(e.target.value)); }, onchange: save }));
  };
  const seg = (options, get, set) => h('div', { class: 'seg' }, ...options.map(([v, label]) => h('button', { class: `seg-btn${get() === v ? ' on' : ''}`, onclick: (e) => { set(v); save(); e.target.parentElement.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('on', b === e.target)); } }, label)));

  // Stemme
  const voiceSel = h('select', { class: 'input' });
  const fillVoices = () => {
    const { list, norwegian } = listPickerVoices();
    const sel = p.voice;
    voiceSel.replaceChildren(
      h('option', { value: '' }, norwegian ? 'Standard norsk stemme' : 'Ingen norsk stemme funnet – standard'),
      ...list.map((v, i) => h('option', { value: voiceKey(v, i), selected: !!(sel && ((sel.uri === v.voiceURI && sel.name === v.name) || sel.uri === voiceKey(v, i))) }, voiceLabel(v))),
    );
  };
  refreshVoices(fillVoices);
  voiceSel.onchange = () => { const v = findVoice(voiceSel.value); p.voice = v ? { uri: v.voiceURI, name: v.name, lang: v.lang } : null; save(); };

  // Uttaleordliste
  const pronList = h('ul', { class: 'pron-list' });
  const paintPron = () => pronList.replaceChildren(...p.pronunciations.map((x, i) => h('li', {}, h('span', {}, `«${x.text}» sies som «${x.spoken}»`),
    h('button', { class: 'btn ghost small', onclick: () => speakSegments([{ text: x.text }]) }, '▶'),
    h('button', { class: 'btn ghost small', onclick: () => { p.pronunciations.splice(i, 1); save(); paintPron(); } }, 'Fjern'))));
  paintPron();
  const pText = h('input', { class: 'input', placeholder: 'Ord' });
  const pSpoken = h('input', { class: 'input', placeholder: 'Sies som' });

  // Testflate for berøring
  const testCount = h('output', {}, '0');
  const testPad = h('div', { class: 'touch-test', 'data-highlight': p.touch.highlight }, h('button', { class: 'cell', 'data-cell': '0', style: { '--wc': '#2e9d4f' } }, h('span', { class: 'label' }, 'Prøv meg')));
  let n = 0;
  attachTouchGuard(testPad, { getSettings: () => p.touch, onActivate: () => { n++; testCount.textContent = String(n); } });

  // Offline-status for symbolene
  const symStatus = h('span', {}, '…');
  offlineSymbolStatus().then((r) => { symStatus.textContent = r ? `${r.cached} av ${r.total} symbolfiler ligger klare uten nett.` : 'Ukjent (service worker ikke aktiv ennå).'; });

  const packStatus = h('p', { class: 'muted' }, '…');
  const paintPack = () => voicePackStatus().then((r) => {
    packStatus.textContent = (p.voicePack ?? 'remi') === 'device'
      ? 'Alle ord sies med iPad-stemmen under.'
      : r ? `${r.cached} av ${r.total} innleste ord og fraser ligger klare uten nett. Egne kort og ord som ikke er innlest, sies med iPad-stemmen under.` : 'Innleste ord brukes når iPaden er på nett.';
  });
  const packBox = h('div', { hidden: true },
    h('h4', {}, 'Ord og fraser på tavla'),
    seg([['remi', 'EgenStemme-stemmen (Remi)'], ['device', 'iPad-stemmen']], () => p.voicePack ?? 'remi', (v) => { p.voicePack = v; setSpeechProfile(p); paintPack(); if (v !== 'device') prefetchVoicePack().then(paintPack); }),
    packStatus);
  loadVoicePack().then((m) => { if (m) { packBox.hidden = false; paintPack(); } });
  const body = h('div', { class: 'settings' },
    sec('Tale',
      packBox,
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'iPad-stemme'), voiceSel),
      h('p', { class: 'muted' }, 'Tips: Last ned Nora eller Henrik under Tilgjengelighet → Opplest innhold (eller Les og snakk) → Stemmer, og åpne appen helt på nytt etterpå. Siri-stemmer og enkelte Premium-varianter vises ikke i Safari – det er en begrensning hos Apple.'),
      range('Hastighet', 0.5, 1.5, 0.05, () => p.rate, (v) => { p.rate = v; }, (v) => `${Math.round(v * 100)} %`),
      h('button', { class: 'btn', onclick: () => speakSegments([{ text: 'Jeg vil ha noe å drikke.' }]) }, '▶ Test'),
      h('h4', {}, 'Når tm trykker på et ord'),
      seg([['begge', 'Si ordet og legg i stripen'], ['snakk', 'Bare si ordet'], ['stripe', 'Bare legg i stripen']], () => p.tapMode, (v) => { p.tapMode = v; }),
      h('h4', {}, 'Uttaleordliste'),
      pronList,
      h('div', { class: 'row' }, pText, pSpoken, h('button', { class: 'btn', onclick: () => { if (pText.value && pSpoken.value) { p.pronunciations.push({ text: pText.value.trim(), spoken: pSpoken.value.trim() }); pText.value = ''; pSpoken.value = ''; save(); paintPron(); } } }, 'Legg til'))),
    sec('Berøring',
      range('Holdetid før aktivering', 0, 2000, 50, () => p.touch.holdMs, (v) => { p.touch.holdMs = v; }, (v) => (v ? `${v} ms` : 'av')),
      range('Pause etter valg (ignorer gjentatte trykk)', 0, 3000, 50, () => p.touch.repeatMs, (v) => { p.touch.repeatMs = v; }, (v) => (v ? `${v} ms` : 'av')),
      toggle('Aktiver ved slipp', () => p.touch.onRelease, (v) => { p.touch.onRelease = v; }, 'Knappen virker når fingeren løftes, ikke når den settes ned.'),
      toggle('Ignorer flere fingre', () => p.touch.ignoreMulti, (v) => { p.touch.ignoreMulti = v; }, 'Trykk med to eller flere fingre samtidig gjør ingenting.'),
      toggle('Klikklyd ved trykk', () => p.touch.clickSound, (v) => { p.touch.clickSound = v; }),
      h('h4', {}, 'Markering under trykk'),
      seg([['kontur', 'Kontur'], ['fyll', 'Fyll'], ['invertert', 'Invertert'], ['av', 'Av']], () => p.touch.highlight, (v) => { p.touch.highlight = v; testPad.dataset.highlight = v; }),
      h('h4', {}, 'Prøv innstillingene'),
      h('div', { class: 'row' }, testPad, h('p', {}, 'Aktiveringer: ', testCount))),
    sec('Visning og ordforråd',
      h('h4', {}, 'Nivå'),
      seg(Object.entries(LEVELS).map(([k, v]) => [Number(k), v.name]), () => state.board.level, async (v) => {
        if (v === state.board.level) return;
        await snapshot(`Før bytte til nivå ${v}`);
        state.board = changeLevel(state.board, v); p.level = v; state.pageStack = ['home'];
        await saveBoard(); render(); toast(`Byttet til ${LEVELS[v].name}. Forrige oppsett ligger under Versjoner.`);
      }),
      h('h4', {}, 'Fargekoding etter ordklasse'),
      seg([['kant', 'Kantlinje'], ['fyll', 'Fyll'], ['av', 'Av']], () => p.colorMode, (v) => { p.colorMode = v; }),
      h('h4', {}, 'Bakgrunn på talebrettet'),
      seg([['lys', 'Lys'], ['mork', 'Mørk']], () => p.theme || 'lys', (v) => { p.theme = v; }),
      h('h4', {}, 'Avstand mellom knapper'),
      seg([['tett', 'Tett'], ['normal', 'Normal'], ['luftig', 'Luftig']], () => p.spacing || 'normal', (v) => { p.spacing = v; }),
      toggle('Vis tekst under symbolet', () => p.showLabels, (v) => { p.showLabels = v; }),
      toggle('Bruk egne tegnsymboler', () => p.features.signSymbols, (v) => { p.features.signSymbols = v; }, `Viser tegn-til-tale-tegning på ${Object.keys(SIGN_SYMBOLS).map((s) => s.toUpperCase()).join(', ')} i stedet for vanlig symbol.`),
      toggle('Tilbake til Hjem etter ord i en mappe', () => p.features.autoHome, (v) => { p.features.autoHome = v; }),
      toggle('Varsellyd på «Ring etter hjelp»', () => p.features.alarmSound, (v) => { p.features.alarmSound = v; })),
    sec('Symboler',
      h('h4', {}, 'Foretrukket kilde for ord fra ordlisten'),
      seg([['dagsplan', 'Dagsplan først'], ['mulberry', 'Mulberry først']], () => p.symbolPrefs.primary, (v) => { p.symbolPrefs.primary = v; }),
      h('p', { class: 'muted' }, 'Bytte av kilde flytter ingen knapper. Egne valg på en knapp (foto eller et bestemt symbol) beholdes.'),
      h('p', {}, symStatus),
      h('h4', {}, 'Norske navn på Mulberry-symboler'),
      h('p', {}, `Når du velger et Mulberry-symbol i redigering, lagres knappeteksten som norsk navn på denne iPaden (${Object.keys(p.mulberryNames || {}).length} symboler så langt). Eksporter dem i samme format som Mulberrys finske oversettelse for å bygge den norske oversettelsen.`),
      h('button', { class: 'btn', onclick: exportMulberryNames }, 'Eksporter NorwegianSymbolNames.csv')),
  );
  openPanel('Innstillinger', body);
}

// ---------------- Versjoner ----------------
async function openVersions() {
  const snaps = await listSnapshots();
  const body = h('div', {},
    h('p', { class: 'muted' }, 'Et øyeblikksbilde lagres automatisk etter hver redigering og før nivåbytte og import (de 20 siste beholdes).'),
    snaps.length ? h('ul', { class: 'snap-list' }, ...snaps.map((s) => h('li', {},
      h('span', {}, h('strong', {}, fmtDate(s.createdAt)), ` – ${s.reason}`),
      h('button', { class: 'btn', onclick: async () => {
        if (!(await confirmDialog(`Gå tilbake til oppsettet fra ${fmtDate(s.createdAt)}? Nåværende oppsett lagres først.`, { ok: 'Gjenopprett' }))) return;
        await snapshot('Før gjenoppretting');
        const data = JSON.parse(s.payload);
        state.board = data.board;
        const keep = { signList: state.profile.signList };
        state.profile = { ...state.profile, ...data.profile, ...keep };
        state.pageStack = ['home'];
        await saveBoard(); await saveProfile();
        closePanel(); render(); toast('Oppsettet er gjenopprettet.');
      } }, 'Gjenopprett')))) : h('p', { class: 'empty-note' }, 'Ingen øyeblikksbilder ennå.'));
  openPanel('Versjoner', body);
}

// Eksporter norske Mulberry-navn i samme format som Mulberrys FinnishSymbolNames.csv
async function exportMulberryNames() {
  const text = await (await fetch('data/mulberry/NorwegianSymbolNames.csv')).text();
  const local = state.profile.mulberryNames || {};
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean);
  const out = [lines[0]];
  let added = 0;
  for (const line of lines.slice(1)) {
    const [id, en, nb, cat] = line.split(';');
    let name = nb;
    if (!name && local[en]?.length) { name = local[en][0]; added++; }
    out.push([id, en, name, cat].join(';'));
  }
  download(new Blob(['\uFEFF' + out.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }), 'NorwegianSymbolNames.csv');
  toast(`Eksportert. ${added} nye norske navn fra denne iPaden er med.`);
}
