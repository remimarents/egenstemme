// Deling med QR-kode og kryptert sikkerhetskopi – skjermer.
// Med vilje bygd slik: kopien krypteres på enheten, serveren ser bare chiffertekst,
// og nøkkelen finnes bare på enhetene som er koblet til.
import { h, openPanel, closePanel, toast, confirmDialog } from './ui.js';
import { get } from './store.js';
import { state } from './state.js';
import * as S from './sync.js';
import { sharingAvailable, plannerUrl } from './config.js';
import { normalizeCode } from './share-crypto.js';

const css = h('link', { rel: 'stylesheet', href: new URL('../css/share.css', import.meta.url).href });
document.head.append(css);

const ROLE_NAME = { edit: 'Kan redigere', view: 'Kan se' };

// Kode fra QR-koden (egenstemme.no/#kode=…). Leses når appen starter og godtas når iPaden er klar.
let pendingKode = null;
export function setPendingKode(code) { pendingKode = code; }

// Ny enhet som ikke åpnes fra QR-lenken: brukeren skriver inn koden fra planleggeren.
// Ingen veiviser og ingen valg. Navigasjonslinjen i Safari er ikke med, så det er bare én skjerm å skrive i.
export function askCode() {
  return new Promise((resolve) => {
    const input = h('input', { class: 'input big', placeholder: '8 sifre', autocomplete: 'off', inputmode: 'numeric', spellcheck: 'false', maxlength: '10', 'aria-label': 'Koden fra planleggeren' });
    const msg = h('p', { class: 'muted', role: 'status' });
    const wrap = h('div', { class: 'wizard' }, h('div', { class: 'wiz-card' },
      h('h2', {}, 'Koble til planleggeren'),
      h('p', {}, 'Skriv inn koden som planleggeren viser deg.'),
      input,
      h('div', { class: 'row end' }, h('button', { class: 'btn primary big', onclick: () => go() }, 'Koble til')),
      msg));
    const go = () => {
      const code = normalizeCode(input.value);
      if (!code) { msg.textContent = 'Koden har 8 sifre. Sjekk at du har skrevet den riktig.'; return; }
      wrap.remove(); resolve(code);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    document.body.append(wrap);
    setTimeout(() => input.focus(), 50);
  });
}

// ---------------- Oppstart ----------------
// Returnerer { stop: true } når en egen skjerm (koble til / velg bruker) tar over.
export async function shareBoot() {
  // Kode fra /kode/?k=… (sendes hit fra Hjem-skjerm-siden som ?kode=…). Godtas når appen er klar (startShare).
  const url = new URL(location.href);
  const kode = url.searchParams.get('kode') || new URLSearchParams(url.hash.slice(1)).get('kode');
  if (kode) {
    pendingKode = kode;
    url.searchParams.delete('kode'); url.hash = '';
    history.replaceState(null, '', url.pathname + url.search);
  }
  const qp = new URLSearchParams(location.search);
  const helperId = qp.get('hjelper');
  if (helperId) {
    const r = await S.startHelper(helperId);
    if (!r.ok) { showHelperProblem(r.reason); return { stop: true }; }
    return { helper: true };
  }
  if (!(await get('kv', 'profile'))) {
    // Enhet som allerede brukes av en planlegger: velg bruker eller sett opp. Helt ny enhet: liten lenke til planleggerdelen.
    if (S.links().length) return new Promise((resolve) => showChooser(resolve));
    document.body.append(h('a', { class: 'btn', id: 'share-join-fab', href: plannerUrl() }, 'Er du planlegger? Logg inn her'));
  }
  return { fraKodeLenke: !!kode };
}

// Kjører appen fra Hjem-skjermen (lagt til som app), eller i vanlig Safari?
export const isHomeScreenApp = () => window.navigator.standalone === true || window.matchMedia?.('(display-mode: standalone)').matches === true;

// Egen Safari-side uten kobling: appen skal åpnes fra Hjem-skjermen, ikke i Safari. Ingen kode godtas her.
export function showUseHomeScreen() {
  document.body.append(h('div', { class: 'wizard' }, h('div', { class: 'wiz-card' },
    h('h2', {}, 'Bruk EgenStemme fra Hjem-skjermen'),
    h('ol', { class: 'share-steps' },
      h('li', {}, 'Trykk Del-knappen i Safari (firkanten med pil opp).'),
      h('li', {}, 'Velg «Legg til på Hjem-skjerm» og trykk «Legg til».'),
      h('li', {}, 'Åpne EgenStemme fra Hjem-skjermen. Der skriver du inn koden fra planleggeren.')),
    h('p', { class: 'muted' }, 'Har du ikke en kode fra planleggeren, kan du prøve demoen.'),
    h('a', { class: 'btn primary big', href: 'demo/' }, 'Prøv demoen'))));
}

export async function startShare() {
  document.getElementById('share-join-fab')?.remove();
  if (S.isHelper()) { renderHelperBar(); S.onStatus(renderHelperBar); pendingKode = null; return; }
  if (sharingAvailable()) await S.startOwner();
  if (pendingKode) {
    await tryAcceptCode(pendingKode); pendingKode = null;
  }
}

// Godtar koden fra QR-koden. Markeres bare når det lykkes, så en mislykket kode kan prøves igjen.
export async function tryAcceptCode(code) {
  const mark = 'es-kode-forsokt-' + code.toUpperCase().replace(/[^0-9A-Z]/g, '');
  try {
    await S.acceptCode(code, 'edit');
    try { localStorage.setItem(mark, '1'); } catch { /* */ }
    closePanel();
    toast('Planleggeren er koblet til. Planleggeren kan nå åpne tavla.');
  } catch (err) {
    // Feilen blir stående på skjermen (ikke bare en toast som forsvinner), og «Prøv igjen» sender koden på nytt.
    openPanel('Kobling til planlegger', h('div', {},
      h('p', {}, 'Planleggeren ble ikke koblet til ennå.'),
      h('p', { class: 'banner warn' }, err.message),
      h('p', { class: 'muted' }, 'Prøv igjen. Hvis det fortsatt feiler, send meldingen over til utvikleren.'),
      h('button', { class: 'btn primary', onclick: () => tryAcceptCode(code) }, 'Prøv igjen')));
  }
}

const goHelper = (spaceId) => { const u = new URL('./', location.href); u.search = `?hjelper=${encodeURIComponent(spaceId)}`; u.hash = ''; location.href = u.href; };
const goHome = () => { location.href = plannerUrl(); }; // hjelpere/planleggere går tilbake til planleggerdelen

function screen(...kids) {
  document.getElementById('share-screen')?.remove();
  const el = h('div', { class: 'share-screen', id: 'share-screen' }, h('div', { class: 'inner' }, ...kids));
  document.body.append(el);
  return el;
}

function showChooser(resolve) {
  const list = S.links();
  const el = screen(
    h('h1', {}, 'EgenStemme'),
    list.length ? h('section', {}, h('h3', {}, 'Brukere du planlegger for'),
      ...list.map((l) => h('div', { class: 'share-dev' }, h('strong', {}, l.name || 'Bruker'), h('span', { class: 'muted' }, ROLE_NAME[l.role]),
        h('button', { class: 'btn primary', onclick: () => goHelper(l.spaceId) }, 'Åpne')))) : null,
    h('button', { class: 'btn primary big', onclick: () => { el.remove(); resolve({}); } }, 'Sett opp denne iPaden for en bruker'),
    h('a', { class: 'btn big', href: plannerUrl() }, 'Gå til planleggerdelen'));
}

function showHelperProblem(reason) {
  const msg = reason === 'revoked' ? 'Tilgangen er fjernet. Kopien på denne enheten er slettet.'
    : reason === 'missing' ? 'Denne enheten er ikke koblet til denne brukeren.'
      : 'Fikk ikke hentet brukerens oppsett. Sjekk nettet og prøv igjen.';
  screen(h('h1', {}, 'EgenStemme'), h('p', {}, msg),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: () => location.reload() }, 'Prøv igjen'), h('button', { class: 'btn', onclick: goHome }, 'Til planleggeren')));
}

// ---------------- Hjelper-linje ----------------
function renderHelperBar() {
  const link = S.helperLink();
  const old = document.getElementById('helper-bar');
  if (!link) { if (S.getStatus().code === 'revoked') showHelperProblem('revoked'); old?.remove(); return; }
  const st = S.getStatus();
  const bar = h('div', { id: 'helper-bar' },
    h('span', { class: 'grow' }, `Planlegger for ${state.profile?.displayName || link.name || 'bruker'} · ${ROLE_NAME[link.role]} · ${st.text || ''}`),
    link.role === 'edit'
      ? h('button', { class: 'btn', onclick: () => import('./adult.js').then((m) => m.openAdultMenu()) }, 'Meny')
      : h('button', { class: 'btn', onclick: () => import('./signs.js').then((m) => m.openSignList()) }, 'Tegnliste'),
    h('button', { class: 'btn', onclick: goHome }, 'Til planleggeren'));
  if (old) old.replaceWith(bar); else document.body.prepend(bar);
}
