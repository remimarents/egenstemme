// Voksenvisninger: kode, meny, oppsettveiviser, innstillinger, sikkerhetskopi, versjoner, om symboler, hjelp.
import { state, saveProfile, saveBoard, render, defaultProfile, snapshot, APP_VERSION } from './state.js';
import { h, openPanel, closePanel, toast, confirmDialog, pinPad, download, fmtDate } from './ui.js';
import { hashPin, verifyPin, lockedFor } from './lock.js';
import { LEVELS, defaultBoard, changeLevel, SIGN_SYMBOLS } from './vocab.js';
import { speakSegments, setSpeechProfile, listPickerVoices, voiceKey, findVoice, voiceLabel, refreshVoices } from './speech.js';
import { attachTouchGuard } from './touch-guard.js';
import { offlineSymbolStatus, dagsplanUrl, mulberryUrl } from './symbols.js';
import { exportEncrypted, decryptFile, restorePayload } from './backup.js';
import { openFindWord } from './find.js';
import { openNavSoknad } from './nav-soknad.js';
import { listSnapshots, put, wipeEverything } from './store.js';
import { enterEditMode } from './editor.js';
import { openSignList } from './signs.js';
import { openDutyList } from './cards.js';
import { showWelcome, openAboutEgenStemme } from './landing.js';
import { openAccess } from './share.js';
import { sharingAvailable } from './config.js';
import { sloganEl, startSloganRotation } from './brand.js';
import { isHelper } from './sync.js';
import { openAccount, currentAccount } from './account.js';
import { voicePackStatus, prefetchVoicePack, loadVoicePack } from './voice.js';

// ---------------- Kode og meny ----------------
export async function openAdultMenu() {
  if (isHelper()) { showMenu(); return; } // hjelperen er allerede godkjent med QR-koden
  const ok = await pinPad({
    title: 'Voksenmodus', subtitle: 'Skriv den lokale koden',
    onSubmit: async (pin) => {
      const r = await verifyPin(state.profile, pin);
      if (r.ok) return true;
      if (r.waitMs > 0) return `For mange forsøk. Vent ${Math.ceil(r.waitMs / 1000)} sekunder.`;
      return `Feil kode (${r.fails} av 5)`;
    },
  });
  if (ok) showMenu();
}

function daysSince(iso) { return iso ? (Date.now() - new Date(iso).getTime()) / 86400000 : Infinity; }

function showMenu() {
  startSloganRotation();
  const tile = (icon, title, desc, fn) => h('button', { class: 'tile', onclick: fn }, h('span', { class: 'tile-icon' }, icon), h('strong', {}, title), h('small', {}, desc));
  const needBackup = daysSince(state.profile.lastBackupAt) > 30;
  const body = h('div', {},
    needBackup ? h('div', { class: 'banner warn' }, state.profile.lastBackupAt ? `Ingen sikkerhetskopi på ${Math.floor(daysSince(state.profile.lastBackupAt))} dager.` : 'Det er ikke tatt sikkerhetskopi ennå.', ' ',
      h('button', { class: 'btn small', onclick: openBackup }, 'Ta sikkerhetskopi nå')) : null,
    h('div', { class: 'tiles' },
      tile('✏️', 'Rediger tavla', 'Tekst, symbol, foto, lyd, skjul og flytt', () => { closePanel(); enterEditMode(); }),
      tile('👥', 'Hvem er på jobb i dag?', 'Velg personale som vises for bruker', openDutyList),
      tile('🔎', 'Finn et ord', 'Se hvor et ord står, så du kan modellere', openFindWord),
      tile('🤟', 'Tegn til tale', 'Tegnliste: lærer / kan / bruker', openSignList),
      tile('⚙️', 'Innstillinger', 'Tale, berøring, nivå og visning', openSettings),
      tile('💾', 'Sikkerhetskopi', 'Kryptert .egenstemme-fil', openBackup),
      sharingAvailable() && tile('🧑‍🏫', 'Planleggere', 'Koble til planleggere · kryptert sikkerhetskopi', openAccess),
      tile('🕘', 'Versjoner', 'Gå tilbake til et tidligere oppsett', openVersions),
      tile('👤', 'Konto', 'Logg inn med kontoen fra Min Dagsplan', openAccount),
      tile('📝', 'Lag NAV-søknad', 'Ferdig utkast du kopierer eller skriver ut', openNavSoknad),
      tile('💬', 'Om EgenStemme', 'Dette er brukerens stemme', openAboutEgenStemme),
      tile('🖼️', 'Om stemme og symboler', 'Kilder og lisenser', openAbout),
      tile('❓', 'Hjelp og oppsett', 'Hjem-skjerm, Guidet tilgang, tips', openHelp),
    ),
    sloganEl('p', 'menu-slogan'),
    h('p', { class: 'muted center' }, `EgenStemme ${APP_VERSION} · ${sharingAvailable() ? 'lagres på denne iPaden · kryptert kopi på server' : 'alt lagres bare på denne iPaden'}`));
  openPanel('Voksenmeny', body);
  // Admin-flis bare for administratoren (sjekkes mot serveren, virker ikke uten nett).
  currentAccount().then((me) => {
    if (!me?.isAdmin || !body.isConnected) return;
    body.querySelector('.tiles')?.append(tile('🛡️', 'Admin: kontoer', 'Opprett, endre og slett kontoer', () => { location.href = '/konto/admin.html'; }));
  });
}

// ---------------- Oppsettveiviser ----------------
export function runSetupWizard() {
  return showWelcome().then(() => new Promise((resolve) => {
    const p = defaultProfile();
    let step = 0;
    const wrap = h('div', { class: 'wizard' });
    document.body.append(wrap);

    const nav = (back, next, nextLabel = 'Neste') => h('div', { class: 'row end wiz-nav' },
      back ? h('button', { class: 'btn ghost', onclick: back }, 'Tilbake') : null,
      next ? h('button', { class: 'btn primary big', onclick: next }, nextLabel) : null);

    const steps = [
      () => h('div', {},
        h('h2', {}, '1. Velg startnivå'),
        h('p', { class: 'lead' }, sharingAvailable() ? 'Alt oppsett lagres på denne iPaden. En kryptert sikkerhetskopi står på som standard – serveren kan ikke lese den.' : 'Alt oppsett lagres bare på denne iPaden – ingen navn eller tavler sendes til en server.'),
        h('div', { class: 'level-pick' }, ...[1, 2, 3].map((lv) => h('button', { class: `level-card${p.level === lv ? ' on' : ''}`, onclick: () => { p.level = lv; paint(); } },
          h('div', { class: 'mini-grid', style: { '--cols': LEVELS[lv].cols, '--rows': LEVELS[lv].rows } }, ...Array.from({ length: LEVELS[lv].cols * LEVELS[lv].rows }, () => h('i'))),
          h('strong', {}, LEVELS[lv].name),
          h('small', {}, lv === 1 ? 'Store knapper, de viktigste ordene' : lv === 2 ? 'Kjerneord + temamapper' : 'Flere ord på samme plass')))),
        h('p', { class: 'muted' }, 'Ordene står på samme plass på nivå 2 og 3, så tm kan vokse uten å lære plasseringen på nytt.'),
        nav(null, () => { step = 1; paint(); })),
      () => {
        const nameIn = h('input', { class: 'input big', value: p.displayName, placeholder: 'Valgfritt – vises bare på denne iPaden', oninput: (e) => { p.displayName = e.target.value.trim(); } });
        const voiceSel = h('select', { class: 'input' });
        const fill = () => {
          const { list, norwegian } = listPickerVoices();
          const sel = p.voice;
          voiceSel.replaceChildren(
            h('option', { value: '' }, norwegian ? 'Standard norsk stemme' : 'Ingen norsk stemme funnet – standard'),
            ...list.map((v, i) => h('option', { value: voiceKey(v, i), selected: !!(sel && ((sel.uri === v.voiceURI && sel.name === v.name) || sel.uri === voiceKey(v, i))) }, voiceLabel(v))),
          );
        };
        refreshVoices(fill);
        voiceSel.onchange = () => { const v = findVoice(voiceSel.value); p.voice = v ? { uri: v.voiceURI, name: v.name, lang: v.lang } : null; };
        return h('div', {},
          h('h2', {}, '2. Navn og stemme'),
          h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Visningsnavn for tm'), nameIn),
          h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Stemme'), voiceSel),
          h('button', { class: 'btn', onclick: () => { setSpeechProfile(p); speakSegments([{ text: 'Hei! Jeg vil ha mer.' }]); } }, '▶ Test stemmen'),
          h('p', { class: 'muted' }, 'Tips: Last ned Nora eller Henrik under Tilgjengelighet → Opplest innhold (eller Les og snakk) → Stemmer, og åpne appen helt på nytt etterpå. Siri-stemmer og enkelte Premium-varianter vises ikke i Safari – det er en begrensning hos Apple.'),
          nav(() => { step = 0; paint(); }, () => { step = 2; paint(); }));
      },
      () => h('div', {},
        h('h2', {}, '3. Lag en voksenkode'),
        h('p', { class: 'lead' }, 'Koden (4 sifre) beskytter redigering, innstillinger og tegnlisten. Den lagres bare på denne iPaden. Det finnes ingen hovedkode – skriv den ned et trygt sted.'),
        h('p', {}, 'Voksenmenyen åpnes ved å holde fingeren i 2 sekunder i det øverste venstre hjørnet av knappelinjen.'),
        nav(() => { step = 1; paint(); }, async () => {
          const first = await pinPad({ title: 'Velg kode', subtitle: '4 sifre', onSubmit: async () => true });
          if (!first) return;
          const second = await pinPad({ title: 'Gjenta koden', subtitle: 'Skriv samme kode en gang til', onSubmit: async (pin) => (pin === first ? true : 'Kodene var ikke like. Prøv igjen.') });
          if (!second) return;
          const { hash, salt } = await hashPin(first);
          p.lockHash = hash; p.lockSalt = salt;
          step = 3; paint();
        }, 'Velg kode')),
      () => h('div', {},
        h('h2', {}, 'Klart!'),
        h('ul', { class: 'checklist' },
          h('li', {}, 'Legg EgenStemme til på Hjem-skjermen (Del-knappen i Safari → «Legg til på Hjem-skjerm»). Da beholdes dataene, og appen virker uten nett.'),
          h('li', {}, 'Slå på Guidet tilgang (Innstillinger → Tilgjengelighet) så tm ikke går ut av appen ved et uhell.'),
          h('li', {}, 'Ta en kryptert sikkerhetskopi fra voksenmenyen når oppsettet er klart.')),
        sloganEl('p', 'wiz-slogan'),
        nav(null, async () => {
          p.setupDone = true;
          state.profile = p;
          state.board = defaultBoard(p.level);
          await saveProfile(); await saveBoard();
          wrap.remove(); resolve();
        }, 'Start EgenStemme')),
    ];
    const paint = () => wrap.replaceChildren(h('div', { class: 'wiz-card' }, h('div', { class: 'wiz-steps' }, ...[0, 1, 2, 3].map((i) => h('span', { class: i <= step ? 'on' : '' }))), steps[step]()));
    paint();
  }));
}

// ---------------- Innstillinger ----------------
function openSettings() {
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
      h('button', { class: 'btn', onclick: () => speakSegments([{ text: 'Jeg vil ha mer drikke.' }]) }, '▶ Test'),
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
    sec('Kode og enhet',
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn', onclick: changePin }, 'Endre voksenkode'),
        h('button', { class: 'btn danger', onclick: resetDevice }, 'Slett alt på denne iPaden'))),
  );
  openPanel('Innstillinger', body);
}

async function changePin() {
  const first = await pinPad({ title: 'Ny kode', subtitle: '4 sifre', onSubmit: async () => true });
  if (!first) return;
  const second = await pinPad({ title: 'Gjenta ny kode', onSubmit: async (pin) => (pin === first ? true : 'Kodene var ikke like.') });
  if (!second) return;
  const { hash, salt } = await hashPin(first);
  state.profile.lockHash = hash; state.profile.lockSalt = salt;
  await saveProfile(); toast('Koden er endret.');
}

async function resetDevice() {
  if (!(await confirmDialog('Dette sletter tavla, tegnlisten, foto, opptak og innstillinger på denne iPaden. Har du en sikkerhetskopi?', { ok: 'Slett alt', danger: true }))) return;
  if (!(await confirmDialog('Er du helt sikker? Dette kan ikke angres uten sikkerhetskopi.', { ok: 'Ja, slett alt', danger: true }))) return;
  await wipeEverything();
  localStorage.clear();
  location.reload();
}

// ---------------- Sikkerhetskopi ----------------
function openBackup() {
  const p = state.profile;
  const pass1 = h('input', { class: 'input', type: 'password', placeholder: 'Passord (minst 8 tegn)', autocomplete: 'new-password' });
  const pass2 = h('input', { class: 'input', type: 'password', placeholder: 'Gjenta passord', autocomplete: 'new-password' });
  const status = h('p', { class: 'muted' });
  const fileIn = h('input', { type: 'file', accept: '.egenstemme,application/octet-stream', class: 'input' });
  const passIn = h('input', { class: 'input', type: 'password', placeholder: 'Passordet filen ble laget med', autocomplete: 'off' });
  const preview = h('div', {});

  const doExport = async (e) => {
    if (pass1.value.length < 8) return toast('Passordet må ha minst 8 tegn.');
    if (pass1.value !== pass2.value) return toast('Passordene er ikke like.');
    e.target.disabled = true; status.textContent = 'Krypterer …';
    try {
      const blob = await exportEncrypted(pass1.value, APP_VERSION);
      const name = `egenstemme-${new Date().toISOString().slice(0, 10)}.egenstemme`;
      const file = new File([blob], name, { type: 'application/octet-stream' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: 'EgenStemme sikkerhetskopi' }); } catch { download(blob, name); }
      } else download(blob, name);
      p.lastBackupAt = new Date().toISOString(); await saveProfile();
      status.textContent = `Ferdig: ${name} (${Math.round(blob.size / 1024)} kB). Lagre den i Filer, ikke på e-post.`;
      pass1.value = ''; pass2.value = '';
    } catch (err) { status.textContent = `Feil: ${err.message}`; }
    e.target.disabled = false;
  };

  const doDecrypt = async (e) => {
    const f = fileIn.files?.[0];
    if (!f) return toast('Velg en .egenstemme-fil først.');
    e.target.disabled = true; preview.replaceChildren(h('p', { class: 'muted' }, 'Dekrypterer …'));
    try {
      const payload = await decryptFile(f, passIn.value);
      const pages = Object.keys(payload.board?.pages || {}).length;
      preview.replaceChildren(h('div', { class: 'banner' },
        h('p', {}, h('strong', {}, 'Innhold: '), `laget ${fmtDate(payload.createdAt)}, ${payload.profile?.displayName ? `navn «${payload.profile.displayName}», ` : ''}nivå ${payload.board?.level}, ${pages} sider, ${payload.profile?.signList?.length || 0} tegn i tegnlisten, ${payload.media?.length || 0} foto/opptak.`),
        h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDialog('Erstatte alt på denne iPaden med innholdet i filen? Nåværende oppsett lagres under Versjoner først.', { ok: 'Erstatt alt', danger: true }))) return;
          await snapshot('Før import');
          state.profile = await restorePayload(payload);
          state.board = payload.board; state.pageStack = ['home']; state.strip = [];
          closePanel(); render(); toast('Sikkerhetskopien er lastet inn.');
        } }, 'Erstatt alt')));
    } catch (err) { preview.replaceChildren(h('p', { class: 'error' }, err.message)); }
    e.target.disabled = false;
  };

  const body = h('div', { class: 'settings' },
    h('section', { class: 'set-sec' }, h('h3', {}, 'Lag kryptert sikkerhetskopi'),
      h('p', {}, 'Filen inneholder tavla, tegnlisten, foto, opptak og innstillinger, kryptert med passordet (AES-GCM). Voksenkoden følger ikke med. Uten passordet kan filen ikke åpnes – heller ikke av oss.'),
      h('p', { class: 'muted' }, p.lastBackupAt ? `Sist tatt: ${fmtDate(p.lastBackupAt)}` : 'Ingen sikkerhetskopi er tatt ennå.'),
      h('div', { class: 'row wrap' }, pass1, pass2, h('button', { class: 'btn primary', onclick: doExport }, 'Lag .egenstemme-fil')),
      status),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Hent inn sikkerhetskopi'),
      h('p', {}, 'Velg filen, skriv passordet, se innholdet og bekreft. Feil passord endrer ingenting.'),
      h('div', { class: 'row wrap' }, fileIn, passIn, h('button', { class: 'btn', onclick: doDecrypt }, 'Åpne fil')),
      preview));
  openPanel('Sikkerhetskopi', body);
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
        const keep = { lockHash: state.profile.lockHash, lockSalt: state.profile.lockSalt, signList: state.profile.signList };
        state.profile = { ...state.profile, ...data.profile, ...keep };
        state.pageStack = ['home'];
        await saveBoard(); await saveProfile();
        closePanel(); render(); toast('Oppsettet er gjenopprettet.');
      } }, 'Gjenopprett')))) : h('p', { class: 'empty-note' }, 'Ingen øyeblikksbilder ennå.'));
  openPanel('Versjoner', body);
}

// ---------------- Om symboler ----------------
function openAbout() {
  const body = h('div', { class: 'about' },
    h('section', { class: 'set-sec', 'data-voice-credit': '', hidden: true }, h('h3', {}, 'Stemmen'),
      h('p', {}, 'Innleste ord og fraser er laget med Fish Audio S2 Pro, med en klon av Remi Marents sin stemme (laget med hans samtykke). Built with Fish Audio.'),
      h('p', { class: 'muted' }, 'This model is licensed under the Fish Audio Research License, Copyright © 39 AI, INC. All Rights Reserved. ',
        h('a', { href: 'voice/FISH-AUDIO-LICENSE.md', target: '_blank', rel: 'noopener' }, 'Les lisensen'), '.'),
      h('p', { class: 'muted' }, 'Ord som ikke er innlest, og egne kort, sies med stemmen som er valgt på iPaden.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Dagsplan-symboler'),
      h('img', { class: 'about-logo', src: dagsplanUrl('spise'), alt: '' }),
      h('p', {}, 'Symbolene fra Dagsplan (ferdighet.no/dagsplan) er egne illustrasjoner laget for Dagsplan, og brukes i EgenStemme med samme navn på norsk.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Mulberry Symbols'),
      h('img', { class: 'about-logo', src: mulberryUrl('drink_,_to'), alt: '' }),
      h('p', {}, 'Mulberry Symbols © 2018–2026 Steve Lee (mulberrysymbols.org), versjon 3.6.1. Lisens: Creative Commons Navngivelse-DelPåSammeVilkår 4.0 (CC BY-SA 4.0), https://creativecommons.org/licenses/by-sa/4.0/.'),
      h('p', { class: 'muted' }, 'Symbolene er ikke endret. De norske navnene er EgenStemme sin egen oversettelse (fil: data/mulberry/NorwegianSymbolNames.csv, samme format som Mulberrys finske oversettelse) og deles under samme lisens.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Egne tegnsymboler (tegn til tale)'),
      h('div', { class: 'row wrap' }, ...Object.entries(SIGN_SYMBOLS).map(([k, src]) => h('figure', { class: 'about-sign' }, h('img', { src, alt: k }), h('figcaption', {}, k.toUpperCase())))),
      h('p', {}, 'Tegningene av FERDIG, HJELP, MER og VIL er tegnet for EgenStemme i egen stil (FERDIG med Remis eget foto som referanse). De er ikke kopier av Statpeds tegninger eller video.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Statped – Tegnordbok'),
      h('p', {}, 'Knappen «Åpne i Tegnordbok» lenker til Statpeds Tegnordbok (tegnordbok.no / minetegn.no). Statped tillater lenking, men ikke innbygging eller kopiering. EgenStemme lagrer derfor ingen video eller tegninger fra Statped – bare ordet og statusen i tegnlisten.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Egne foto'),
      h('p', {}, 'Foto du legger inn selv (Mine kort, og egne symboler), også bilder av personale, lagres bare på denne iPaden og i den krypterte sikkerhetskopien. Ingenting sendes til noen server. Be om lov før du tar bilde av en person, og slett kortet når personen slutter – da fjernes bildet også.')));
  openPanel('Om stemme og symboler', body);
  loadVoicePack().then((m) => { const sec = body.querySelector('[data-voice-credit]'); if (m && sec) sec.hidden = false; });
}

// ---------------- Hjelp ----------------
function openHelp() {
  const body = h('div', { class: 'about' },
    h('section', { class: 'set-sec' }, h('h3', {}, 'Legg til på Hjem-skjermen'),
      h('ol', {}, h('li', {}, 'Åpne EgenStemme i Safari.'), h('li', {}, 'Trykk Del-knappen (firkant med pil).'), h('li', {}, 'Velg «Legg til på Hjem-skjerm».')),
      h('p', { class: 'muted' }, 'Viktig: Safari kan slette data for nettsider som ikke er brukt på 7 dager, men ikke for apper på Hjem-skjermen.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Guidet tilgang'),
      h('p', {}, 'Innstillinger → Tilgjengelighet → Guidet tilgang → slå på og velg kode. Åpne EgenStemme og trippelklikk sideknappen for å starte.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Voksenmenyen'),
      h('p', {}, 'Hold fingeren i 2 sekunder øverst til venstre på knappelinjen (til venstre for Hjem-knappen), og skriv koden. Fem feil gir 30 sekunders pause. Det finnes ingen hovedkode: har dere glemt koden, må appen slettes og sikkerhetskopien hentes inn.')),
    h('section', { class: 'set-sec' }, h('h3', {}, 'Gode vaner'),
      h('ul', {}, h('li', {}, 'Modeller: pek på ordene selv når du snakker med tm.'), h('li', {}, 'Vent: gi tm god tid til å svare, og ikke spør på nytt med en gang.'), h('li', {}, 'Ny hjelper? Bruk «Finn et ord» i voksenmenyen for å se hvor ordene står.'), h('li', {}, 'Ikke flytt ord som tm allerede har lært plasseringen til.'), h('li', {}, 'Ta sikkerhetskopi etter større endringer.'),
        h('li', {}, 'Gratis kurs fra Statped: «Innføring og bruk av tegn-til-tale».'))),
    h('p', { class: 'muted' }, 'EgenStemme kan brukes alene eller sammen med en talemaskin fra NAV.'));
  openPanel('Hjelp og oppsett', body);
}

export function backupReminder() { /* Påminnelsen vises i voksenmenyen – tm-modus skal være stille. */ }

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
