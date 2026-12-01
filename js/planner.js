// Planleggerdelen (egenstemme.no/planlegger/): egen side for foreldre, lærere og miljøterapeuter.
// Samme oppbygning som Min Dagsplan: planleggeren logger inn, legger til brukere og viser en QR-kode per bruker.
// QR-koden peker til egenstemme.no/#kode=<kode>. Brukerens iPad åpner adressen med kamera-appen og kobler seg
// til av seg selv. Krypteringsnøkkelen pakkes inn på iPaden, så den aldri passerer serveren (docs/DELING.md).
// Selve tavla åpnes i planleggermodus i hovedappen (../?hjelper=<rom>).
import { h, toast, confirmDialog } from './ui.js';
import { api, loginForm } from './account.js';
import { shareApiBase } from './config.js';
import * as S from './sync.js';
import * as C from './share-crypto.js';
import { qrcode } from '../vendor/qrcode/qrcode.mjs';

const root = document.getElementById('planner');
// Brukere får kodenavn, ikke reelle navn: én bokstav og 1–3 sifre, f.eks. S1, m2, f3.
const CODE_NAME = /^[A-Za-zÆØÅæøå]\d{1,3}$/;
const show = (...kids) => root.replaceChildren(...kids.filter(Boolean));
const ROLE_NAME = { edit: 'Kan redigere', view: 'Kan se' };

const openBoard = (spaceId) => { const u = new URL('../', location.href); u.search = `?hjelper=${encodeURIComponent(spaceId)}`; u.hash = ''; location.href = u.href; };
const myLinks = (me) => S.links().filter((l) => !l.account || !me || l.account === me.username);

async function whoAmI() {
  try { return { me: await api('me') }; } catch (err) { return { me: null, offline: err.status === 0 }; }
}

async function boot() {
  const { me, offline } = await whoAmI();
  if (me) return showHome(me);
  if (offline) return showHome(null, { offline: true });
  showLogin();
}

function head(me) {
  return h('header', { class: 'pl-head' },
    h('div', {}, h('h1', {}, 'EgenStemme Planlegger'),
      me ? h('div', { class: 'who' }, 'Innlogget som ', h('strong', {}, me.name || me.username)) : null),
    me ? h('div', { class: 'row wrap' },
      me.isAdmin ? h('a', { class: 'btn', href: '/konto/admin.html' }, 'Admin: kontoer') : null,
      h('button', { class: 'btn', onclick: async () => {
        try { await api('logout', {}); } catch { /* */ }
        toast('Logget ut.'); showLogin();
      } }, 'Logg ut')) : null);
}

function showLogin() {
  show(
    head(null),
    h('section', { class: 'pl-card' },
      h('h2', {}, 'Logg inn'),
      h('p', {}, 'Samme konto som i Min Dagsplan. Har du ikke konto ennå, trykk «Opprett en konto».'),
      loginForm((me) => showHome(me), { register: true }),
      h('p', {}, h('a', { href: '/konto/glemt-passord.html' }, 'Glemt passord?'))),
    h('section', { class: 'pl-card' },
      h('h2', {}, 'Er du brukeren?'),
      h('p', {}, 'Talebrettet ligger på ', h('a', { href: '../' }, 'egenstemme.no'), '. Planleggerdelen er for voksne som hjelper brukeren.')));
}

function showHome(me, { offline = false } = {}) {
  const shareOk = !!shareApiBase();
  const usersBox = h('div', {});
  const paintUsers = () => {
    const now = myLinks(me);
    usersBox.replaceChildren(...(now.length ? now.map((l) => h('div', { class: 'pl-user' },
      h('span', { class: 'name' }, l.name || 'Bruker', h('br'), h('span', { class: 'role' }, ROLE_NAME[l.role] || '')),
      h('button', { class: 'btn primary', onclick: () => openBoard(l.spaceId) }, l.role === 'edit' ? 'Åpne tavla' : 'Se tavla'),
      h('button', { class: 'btn ghost', onclick: async () => {
        if (!(await confirmDialog(`Fjerne «${l.name || 'brukeren'}» fra denne enheten? Kopien her slettes. Lag en ny QR-kode for å koble til igjen.`, { ok: 'Fjern', danger: true }))) return;
        await S.removeLink(l.spaceId); toast('Fjernet fra denne enheten.'); paintUsers();
      } }, 'Fjern'))) : [h('p', { class: 'muted' }, 'Ingen brukere ennå. Legg til den første under.')]));
  };
  paintUsers();

  show(
    head(me),
    offline ? h('p', { class: 'banner warn' }, 'Ikke på nett. Du kan åpne brukere som er lagret på denne enheten, men ikke legge til nye.') : null,
    h('section', { class: 'pl-card' }, h('h2', {}, 'Mine brukere'), usersBox),
    me ? h('section', { class: 'pl-card' },
      h('h2', {}, 'Legg til bruker'),
      shareOk ? addUserForm(me, paintUsers) : h('p', { class: 'banner warn' }, 'Kobling til brukere er ikke slått på ennå på denne adressen. Deling-API-et må settes opp først (se docs/DELING.md).')) : null,
    h('section', { class: 'pl-card' },
      h('h2', {}, 'Slik er det bygd'),
      h('p', { class: 'muted' }, 'Tavla, bilder og opptak krypteres på enhetene. Serveren ser bare chiffertekst. Nøkkelen pakkes inn på brukerens iPad og lagres bare på enhetene som er koblet til. Brukerens iPad kan når som helst fjerne tilgangen.')));
}

// Planleggeren skriver inn navnet på brukeren og viser QR-koden. Brukerens iPad skanner den. Planleggerdelen venter og kobler seg til selv.
function addUserForm(me, paintUsers) {
  const nameIn = h('input', { class: 'input big', placeholder: 'f.eks. S1, m2 eller f3', autocomplete: 'off', maxlength: '4', 'aria-label': 'Kodenavn på brukeren' });
  const out = h('div', {});
  const btn = h('button', { class: 'btn primary big', type: 'button', onclick: async () => {
    const name = nameIn.value.trim();
    if (!CODE_NAME.test(name)) { toast('Bruk et kodenavn: én bokstav og 1–3 sifre, f.eks. S1, m2 eller f3.'); return; }
    btn.disabled = true;
    try { await showPairing({ me, name, out, onDone: paintUsers }); } catch (err) { out.replaceChildren(h('p', { class: 'banner warn' }, err.message)); }
    btn.disabled = false;
  } }, 'Lag QR-kode');
  return h('div', { class: 'pl-add' },
    h('ol', { class: 'pl-steps' },
      h('li', {}, 'Skriv inn et kodenavn for iPaden, f.eks. S1, m2 eller f3. Bruk ikke reelle navn. Trykk «Lag QR-kode».'),
      h('li', {}, 'På brukerens iPad: åpne kamera-appen og scann QR-koden. Siden åpnes i Safari. Trykk Del → «Legg til på Hjem-skjerm», og åpne EgenStemme fra Hjem-skjermen. Der kobles den til.'),
      h('li', {}, 'Koden gjelder i 100 minutter og kan brukes én gang. Hold denne siden åpen til iPaden er koblet til.')),
    h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Kodenavn (ikke reelt navn)'), nameIn),
    btn, out);
}

async function showPairing({ me, name, out, onDone }) {
  const base = shareApiBase();
  const code = C.newCode();
  const url = new URL('../', location.href); url.hash = `kode=${code}`;
  const qr = qrcode(0, 'M');
  qr.addData(url.href); qr.make();
  const status = h('p', { class: 'muted', role: 'status' }, 'Venter på at brukerens iPad skanner koden …');
  out.replaceChildren(h('div', { class: 'share-qr' },
    h('div', { html: qr.createSvgTag({ cellSize: 6, margin: 2, scalable: true }) }),
    h('div', {},
      h('p', {}, 'Hvis kameraet ikke virker, skriv denne adressen i Safari på iPaden:'),
      h('p', { class: 'share-code' }, url.href),
      status)));
  const ok = await S.waitForAccept(code, base, { onTick: (s) => { if (s) status.textContent = `Venter på at brukerens iPad skanner koden … (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})`; } });
  if (!ok) { status.textContent = 'Koden utløp før iPaden skannet den. Trykk «Lag QR-kode» for en ny.'; return; }
  status.textContent = 'Koblet. Henter tilgang …';
  const link = await S.joinWithCode(code, `Planlegger ${me.name || me.username}`, undefined);
  S.saveLink({ ...link, name, account: me.username });
  toast(`«${name}» er koblet til.`);
  out.replaceChildren(h('p', { class: 'banner' }, `«${name}» er koblet til. Finn brukeren under Mine brukere.`));
  onDone();
}

boot().catch((err) => {
  console.error(err);
  root.replaceChildren(h('p', { class: 'banner warn' }, `Planleggerdelen kunne ikke starte: ${err.message}`));
});
