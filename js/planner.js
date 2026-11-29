// Planleggerdelen (egenstemme.no/planlegger/): egen side for foreldre, lærere og miljøterapeuter.
// Innlogging med kontoen fra Min Dagsplan. Brukerens iPad kobles til med engangskode fra iPaden selv,
// slik at krypteringsnøkkelen aldri passerer serveren (se docs/PLANLEGGER.md og docs/DELING.md).
// Selve tavla åpnes i planleggermodus i hovedappen (../?hjelper=<rom>), med full meny uten iPadens kode.
import { h, toast, confirmDialog } from './ui.js';
import { api, loginForm } from './account.js';
import { shareApiBase } from './config.js';
import * as S from './sync.js';
import { joinForm } from './share.js';

const root = document.getElementById('planner');
const show = (...kids) => root.replaceChildren(...kids.filter(Boolean));
const ROLE_NAME = { edit: 'Kan redigere', view: 'Kan se' };
const NAME_KEY = 'pb-planlegger-enhetsnavn';

// Engangskode fra QR-koden (#pb=…&api=…). Leses én gang og fjernes fra adressefeltet.
const hp = new URLSearchParams(location.hash.slice(1));
let pending = hp.get('pb') ? { code: hp.get('pb'), api: hp.get('api') || '' } : null;
if (pending) history.replaceState(null, '', location.pathname + location.search);

const openBoard = (spaceId) => { const u = new URL('../', location.href); u.search = `?hjelper=${encodeURIComponent(spaceId)}`; u.hash = ''; location.href = u.href; };
const myLinks = (me) => S.links().filter((l) => !l.account || !me || l.account === me.username);
const savedName = () => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } };
const saveName = (n) => { try { localStorage.setItem(NAME_KEY, n); } catch { /* */ } };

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
      h('p', {}, 'Bruk samme konto som i Min Dagsplan.'),
      pending ? h('p', { class: 'banner' }, 'Du har en engangskode fra brukerens iPad. Logg inn først, så kobler vi til.') : null,
      loginForm((me) => showHome(me)),
      h('p', {}, h('a', { href: '/konto/glemt-passord.html' }, 'Glemt passord?'))),
    h('section', { class: 'pl-card' },
      h('h2', {}, 'Er du brukeren?'),
      h('p', {}, 'Talebrettet ligger på ', h('a', { href: '../' }, 'egenstemme.no'), '. Planleggerdelen er for voksne som hjelper brukeren.')));
}

function showHome(me, { offline = false } = {}) {
  const shareOk = !!shareApiBase();
  const list = myLinks(me);
  const usersBox = h('div', {});
  const paintUsers = () => {
    const now = myLinks(me);
    usersBox.replaceChildren(...(now.length ? now.map((l) => h('div', { class: 'pl-user' },
      h('span', { class: 'name' }, l.name || 'Bruker', h('br'), h('span', { class: 'role' }, ROLE_NAME[l.role] || '')),
      h('button', { class: 'btn primary', onclick: () => openBoard(l.spaceId) }, l.role === 'edit' ? 'Åpne tavla' : 'Se tavla'),
      h('button', { class: 'btn ghost', onclick: async () => {
        if (!(await confirmDialog(`Fjerne «${l.name || 'brukeren'}» fra denne enheten? Kopien her slettes. Du trenger en ny kode fra brukerens iPad for å koble til igjen.`, { ok: 'Fjern', danger: true }))) return;
        await S.removeLink(l.spaceId); toast('Fjernet fra denne enheten.'); paintUsers();
      } }, 'Fjern'))) : [h('p', { class: 'muted' }, 'Du er ikke koblet til noen brukere på denne enheten ennå.')]));
  };
  paintUsers();

  const join = joinForm({
    prefill: pending?.code || '',
    apiOverride: pending?.api || '',
    deviceName: savedName(),
    onJoined: async (link) => {
      pending = null;
      S.saveLink({ ...link, account: me?.username || '' });
      saveName(join.querySelector('[aria-label="Enhetsnavn"]')?.value.trim() || '');
      toast('Koblet til. Åpner tavla …');
      openBoard(link.spaceId);
    },
  });

  show(
    head(me),
    offline ? h('p', { class: 'banner warn' }, 'Ikke på nett. Du kan åpne brukere som er lagret på denne enheten, men ikke logge inn eller koble til nye.') : null,
    h('section', { class: 'pl-card' }, h('h2', {}, 'Mine brukere'), usersBox),
    me ? h('section', { class: 'pl-card' },
      h('h2', {}, 'Koble til en ny bruker'),
      shareOk ? [
        h('ol', { class: 'pl-steps' },
          h('li', {}, 'På brukerens iPad: hold i hjørnet til venstre for Hjem i 2 sekunder og skriv voksenkoden.'),
          h('li', {}, 'Velg ', h('strong', {}, 'Planleggere'), ' → ', h('strong', {}, 'Koble til planlegger'), ' → ', h('strong', {}, 'Lag engangskode'), '.'),
          h('li', {}, 'Skann QR-koden, eller skriv inn koden under. Koden gjelder i 10 minutter og kan brukes én gang.')),
        join,
      ] : h('p', { class: 'banner warn' }, 'Kobling til brukere er ikke slått på ennå på denne adressen. Deling-API-et må settes opp først (se docs/DELING.md).')) : null,
    h('section', { class: 'pl-card' },
      h('h2', {}, 'Slik er det bygd'),
      h('p', { class: 'muted' }, 'Tavla, bilder og opptak krypteres på enhetene. Serveren ser bare chiffertekst. Nøkkelen kommer fra engangskoden på brukerens iPad og lagres bare på denne enheten. Brukerens iPad kan når som helst fjerne tilgangen.')));

  // QR-koden inneholder engangskoden: koble til med en gang, uten at noen må taste den.
  if (me && shareOk && pending) join.requestSubmit();
}

boot().catch((err) => {
  console.error(err);
  root.replaceChildren(h('p', { class: 'banner warn' }, `Planleggerdelen kunne ikke starte: ${err.message}`));
});
