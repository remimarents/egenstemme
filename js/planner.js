// Planleggerdelen (egenstemme.no/planlegger/): egen side for foreldre, lærere og miljøterapeuter.
// Samme oppbygning som Min Dagsplan: planleggeren logger inn, legger til brukere og viser en QR-kode per bruker.
// QR-koden peker til egenstemme.no/#kode=<kode>. Brukerens iPad åpner adressen med kamera-appen og kobler seg
// til av seg selv. Krypteringsnøkkelen pakkes inn på iPaden, så den aldri passerer serveren (docs/DELING.md).
// Selve tavla åpnes i planleggermodus i hovedappen (../?hjelper=<rom>).
import { h, toast, confirmDialog } from './ui.js';
import { api, loginForm, asToken, setAsToken } from './account.js';
import { shareApiBase } from './config.js';
import * as S from './sync.js';
import * as C from './share-crypto.js';
import { qrcode } from '../vendor/qrcode/qrcode.mjs';
import { markEl } from './brand.js';

const root = document.getElementById('planner');
const show = (...kids) => root.replaceChildren(...kids.filter(Boolean));
const ROLE_NAME = { edit: 'Kan redigere', view: 'Kan se' };

// Åpner tavla i hovedappen. extra = tilleggsparametre, f.eks. innst=1 for å åpne innstillingene direkte.
const openBoard = (spaceId, extra = '') => { const u = new URL('../', location.href); u.search = `?hjelper=${encodeURIComponent(spaceId)}${extra}`; u.hash = ''; location.href = u.href; };
const myLinks = (me) => S.links().filter((l) => !l.account || !me || l.account === me.username);

async function whoAmI() {
  try { return { me: await api('me') }; } catch (err) { return { me: null, offline: err.status === 0 }; }
}

// «Logg inn som» fra administrasjonen: tokenet ligger i adressen (#as=…) og lagres bare i denne fanen.
function takeImpersonationToken() {
  const m = location.hash.match(/#as=([A-Za-z0-9_-]{20,})/);
  if (m) { setAsToken(m[1]); history.replaceState(null, '', location.pathname + location.search); }
}

async function boot() {
  takeImpersonationToken();
  const { me, offline } = await whoAmI();
  if (me) return route(me);
  if (asToken()) return showEnded('Innloggingen i denne fanen er utløpt eller avsluttet. Lukk fanen og logg inn som planlegger på nytt fra administrasjonen.');
  if (offline) return showHome(null, { offline: true });
  showLogin();
}

function showEnded(text) {
  show(head(null),
    h('section', { class: 'pl-card' }, h('h2', {}, 'Ikke innlogget'), h('p', {}, text)));
}

// Topplinjen: logo, innlogget bruker, hjelp og logg ut.
function head(me) {
  const logout = async () => {
    // Logg ut og gå til forsiden på EgenStemme
    try { await api('logout', {}); } catch { /* */ }
    setAsToken('');
    location.href = new URL('../', location.href).href;
  };
  return h('header', { class: 'pl-top' },
    h('div', { class: 'pl-top-row' },
      h('a', { href: '../', class: 'pl-brand' }, markEl({ size: 44 }), h('span', {}, h('strong', {}, 'EgenStemme'), h('small', {}, 'Planlegger'))),
      me ? h('div', { class: 'pl-who' }, h('span', {}, 'Innlogget som ', h('strong', {}, me.name || me.username))) : null),
    h('div', { class: 'pl-top-row' },
      h('nav', { class: 'pl-nav', 'aria-label': 'Meny' },
        h('a', { href: 'hjelp.html' }, '❔ Hjelp og manual'),
        me ? h('button', { type: 'button', onclick: logout }, 'Logg ut') : null)));
}

// Kortseksjon med tittel, ikon og et valgfritt spørsmålstegn som viser hjelp.
// hint: tekst eller elementer. Vises bare når brukeren trykker på spørsmålstegnet.
function section(title, { icon = '', hint = null, lead = '', id = '' } = {}, ...kids) {
  let hintBtn = null; let hintBox = null;
  if (hint) {
    hintBox = h('div', { class: 'pl-hint-text' }, ...[].concat(hint));
    hintBox.hidden = true;
    hintBtn = h('button', { class: 'pl-hint-btn', type: 'button', 'aria-label': `Hjelp: ${title}`, 'aria-expanded': 'false', onclick: () => {
      hintBox.hidden = !hintBox.hidden;
      hintBtn.setAttribute('aria-expanded', String(!hintBox.hidden));
    } }, '?');
  }
  return h('section', { class: 'pl-card', id: id || undefined },
    h('div', { class: 'pl-card-head' },
      h('h2', {}, icon ? h('span', { class: 'pl-ico', 'aria-hidden': 'true' }, icon) : null, title),
      hintBtn),
    hintBox,
    lead ? h('p', { class: 'pl-lead' }, lead) : null,
    ...kids);
}

// Etter innlogging: nytt engangspassord må velges først. Ellers vises planleggersiden.
async function route(me) {
  // Brukerne ligger på serveren under kontoen, så de finnes uansett nettleser.
  await S.pullPlannerLinks(me.username);
  if (me.mustChange) return showChangePassword(me);
  return showHome(me);
}

function showChangePassword(me) {
  const cur = h('input', { class: 'input big', type: 'password', autocomplete: 'current-password', maxlength: '256', 'aria-label': 'Engangspassord' });
  const p1 = h('input', { class: 'input big', type: 'password', autocomplete: 'new-password', maxlength: '256', minlength: '6', 'aria-label': 'Nytt passord' });
  const p2 = h('input', { class: 'input big', type: 'password', autocomplete: 'new-password', maxlength: '256', minlength: '6', 'aria-label': 'Gjenta passord' });
  const msg = h('p', { class: 'muted', role: 'status' });
  const btn = h('button', { class: 'btn primary big', type: 'button', onclick: async () => {
    if (p1.value.length < 6) { msg.textContent = 'Passordet må ha minst 6 tegn.'; return; }
    if (p1.value !== p2.value) { msg.textContent = 'Passordene er ikke like.'; return; }
    btn.disabled = true; msg.textContent = 'Lagrer …';
    try { await api('password', { current: cur.value, password: p1.value }); toast('Passordet er byttet.'); showHome(await api('me')); }
    catch (err) { msg.textContent = err.message; btn.disabled = false; }
  } }, 'Lagre passord');
  show(head(me),
    h('section', { class: 'pl-card' },
      h('h2', {}, 'Velg ditt eget passord'),
      h('p', {}, 'Du har logget inn med engangspassordet fra e-posten. Velg et eget passord før du går videre. Det må være minst 6 tegn.'),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Engangspassord fra e-posten'), cur),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Nytt passord'), p1),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Gjenta nytt passord'), p2),
      btn, msg));
}

const ACCESS_OPTIONS = [['egenstemme', 'EgenStemme'], ['mindagsplan', 'Min Dagsplan'], ['both', 'Begge'], ['none', 'Ingen']];
// Avkrysningsbokser for tilgang: EgenStemme og Min Dagsplan. Begge av = Ingen, begge på = Begge.
// onPick(v) returnerer true når lagringen lykkes. Ved feil går boksene tilbake.
function accessBoxes(current, onPick) {
  const wrap = h('div', { class: 'access-radios', 'aria-label': 'Tilgang' });
  const state = { egenstemme: current === 'egenstemme' || current === 'both', mindagsplan: current === 'mindagsplan' || current === 'both' };
  const boxes = {};
  const valueOf = () => {
    const e = boxes.egenstemme.checked, m = boxes.mindagsplan.checked;
    return e && m ? 'both' : e ? 'egenstemme' : m ? 'mindagsplan' : 'none';
  };
  const onChange = async () => {
    const v = valueOf();
    for (const x of Object.values(boxes)) x.disabled = true;
    const ok = await onPick(v);
    if (ok) { state.egenstemme = boxes.egenstemme.checked; state.mindagsplan = boxes.mindagsplan.checked; }
    else { boxes.egenstemme.checked = state.egenstemme; boxes.mindagsplan.checked = state.mindagsplan; }
    for (const x of Object.values(boxes)) x.disabled = false;
  };
  for (const [key, label] of [['egenstemme', 'EgenStemme'], ['mindagsplan', 'Min Dagsplan']]) {
    const input = h('input', { type: 'checkbox' });
    input.checked = state[key];
    input.addEventListener('change', onChange);
    boxes[key] = input;
    wrap.append(h('label', {}, input, ` ${label}`));
  }
  return wrap;
}

// Administrasjon av planleggerkontoer. Vises bare for administratoren (remimarents).
function adminSection() {
  const box = h('div', {});
  const newName = h('input', { class: 'input', placeholder: 'Navn', maxlength: '80', 'aria-label': 'Navn på ny planlegger' });
  const newMail = h('input', { class: 'input', type: 'email', placeholder: 'E-post (brukernavn)', autocomplete: 'off', 'aria-label': 'E-post til ny planlegger' });
  let newAccess = 'egenstemme';
  const newAccessSeg = accessBoxes(newAccess, async (v) => { newAccess = v; return true; });
  const createMsg = h('p', { class: 'muted', role: 'status' });
  const paint = async () => {
    let users = [];
    try { users = (await api('admin/users')).users.filter((u) => !u.isAdmin); }
    catch (err) { box.replaceChildren(h('p', { class: 'banner warn' }, err.message)); return; }
    const rows = users.length ? users.map((u) => {
      const row = h('div', { class: 'pl-user' },
        h('span', { class: 'name' }, u.name || u.username, h('br'), h('span', { class: 'role' }, u.email || u.username)),
        accessBoxes(u.access, async (v) => {
          try { await api('admin/users/access', { id: u.id, access: v }); toast('Tilgang oppdatert.'); u.access = v; return true; }
          catch (err) { toast(err.message); return false; }
        }),
        h('button', { class: 'btn', onclick: () => editRow(u) }, 'Endre'),
        h('button', { class: 'btn', onclick: async () => {
          const win = window.open('', '_blank'); // åpnes med én gang, så nettleseren ikke blokkerer fanen
          try {
            const r = await api('admin/users/impersonate', { id: u.id });
            if (win) win.location.href = `${location.origin}/planlegger/#as=${r.token}`;
            else toast('Tillat åpning av nye faner for denne siden.');
          } catch (err) { if (win) win.close(); toast(err.message); }
        } }, 'Logg inn som'),
        h('button', { class: 'btn', onclick: async () => {
          try { await api('admin/planners/invite', { id: u.id }); toast('Ny invitasjon er sendt i kø.'); }
          catch (err) { toast(err.message); }
        } }, 'Send invitasjon på nytt'),
        h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDialog(`Slette «${u.name || u.username}»? Kontoen forsvinner.`, { ok: 'Slett', danger: true }))) return;
          try { await api('admin/users/delete', { id: u.id }); toast('Slettet.'); paint(); } catch (err) { toast(err.message); }
        } }, 'Slett'));
      return row;
    }) : [h('p', { class: 'muted' }, 'Ingen planleggere ennå.')];
    box.replaceChildren(...rows);
  };
  const editRow = (u) => {
    const name = h('input', { class: 'input', value: u.name || '', maxlength: '80', 'aria-label': 'Navn' });
    const mail = h('input', { class: 'input', type: 'email', value: u.email || '', 'aria-label': 'E-post' });
    const msg = h('p', { class: 'muted', role: 'status' });
    const save = async () => {
      try {
        await api('admin/users/update', { id: u.id, username: mail.value.trim(), name: name.value.trim(), email: mail.value.trim() });
        toast('Lagret.'); paint();
      } catch (err) { msg.textContent = err.message; }
    };
    box.replaceChildren(h('div', { class: 'pl-user' },
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Navn'), name),
      h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'E-post (brukernavn)'), mail),
      h('div', { class: 'row wrap' }, h('button', { class: 'btn primary', onclick: save }, 'Lagre'), h('button', { class: 'btn', onclick: paint }, 'Avbryt')),
      msg));
  };
  const create = h('button', { class: 'btn primary', type: 'button', onclick: async () => {
    if (!newMail.value.trim()) { createMsg.textContent = 'Skriv e-postadressen først.'; return; }
    create.disabled = true; createMsg.textContent = 'Oppretter …';
    try {
      await api('admin/planners', { email: newMail.value.trim(), name: newName.value.trim(), access: newAccess });
      newName.value = ''; newMail.value = ''; createMsg.textContent = 'Opprettet. Invitasjonen med engangspassord er sendt i kø.';
      paint();
    } catch (err) { createMsg.textContent = err.message; }
    create.disabled = false;
  } }, 'Opprett og send invitasjon');
  paint();
  return h('section', { class: 'pl-card' },
    h('h2', {}, 'Planleggere (administrasjon)'),
    h('p', { class: 'muted' }, 'Brukernavnet er e-postadressen. Startpassordet sendes i invitasjonen, og du kan aldri se det. Planleggeren må velge eget passord første gang.'),
    h('div', { class: 'pl-add' }, h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Navn'), newName), h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'E-post'), newMail), h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Tilgang til'), newAccessSeg), create, createMsg),
    box);
}

function showLogin() {
  show(
    head(null),
    h('div', { class: 'pl-body' },
      section('Logg inn', { icon: '🔐', hint: ['Samme konto som i Min Dagsplan. Har du ikke konto ennå, trykk «Opprett en konto».', h('br'), h('a', { href: 'hjelp.html#logg-inn' }, 'Les mer i manualen')] },
        loginForm((me) => route(me), { register: true }),
        h('p', {}, h('a', { href: '/konto/glemt-passord.html', class: 'pl-link' }, 'Glemt passord?'))),
      section('Er du brukeren?', { icon: '💬' },
        h('p', {}, 'Talebrettet ligger på ', h('a', { href: '../', class: 'pl-link' }, 'egenstemme.no'), '. Planleggerdelen er for voksne som hjelper brukeren. ', h('a', { href: 'hjelp.html', class: 'pl-link' }, 'Hjelp og manual')))));
}

// Ny kode for en bruker som allerede er koblet til, for eksempel etter at lenken på denne enheten er borte.
// Brukerens iPad skriver inn den nye koden (hold 2 sekunder øverst til venstre på tavla).
async function relinkUser(l, me, paintUsers, relinkBox) {
  const body = h('div', {});
  const slot = h('div', { class: 'pl-pairing' },
    h('h3', {}, `Koble «${l.name || 'brukeren'}» på nytt`),
    h('p', { class: 'pl-small' }, 'På iPaden: hold fingeren 2 sekunder øverst til venstre på tavla, skriv inn koden og trykk Koble til.'),
    body);
  relinkBox.prepend(slot);
  try { await showPairing({ me, name: l.name || 'Bruker', out: body, onDone: paintUsers }); }
  catch (err) { body.replaceChildren(h('p', { class: 'banner warn' }, err.message)); }
}

function showHome(me, { offline = false } = {}) {
  const shareOk = !!shareApiBase();
  const relinkBox = h('div', {});
  const usersBox = h('div', {});
  const paintUsers = () => {
    const now = myLinks(me);
    usersBox.replaceChildren(...(now.length ? now.map((l) => h('div', { class: 'pl-user' },
      h('div', { class: 'name' }, l.name || 'Bruker',
        h('span', { class: `pl-pill ${l.role === 'edit' ? 'ok' : 'view'}` }, l.role === 'edit' ? '✓ Kan redigere' : 'Kan se')),
      h('div', { class: 'acts' },
        h('button', { class: 'btn primary', onclick: () => openBoard(l.spaceId) }, l.role === 'edit' ? 'Åpne tavla' : 'Se tavla'),
        l.role === 'edit' ? h('button', { class: 'btn', onclick: () => openBoard(l.spaceId, '&innst=1') }, 'Innstillinger') : null,
        h('button', { class: 'btn', onclick: () => relinkUser(l, me, paintUsers, relinkBox) }, 'Koble på nytt'),
        h('button', { class: 'btn danger', onclick: async () => {
          if (!(await confirmDialog(`Fjerne «${l.name || 'brukeren'}» fra planleggeren? Koblingen slettes, også på serveren. Brukerens iPad beholder tavla. Lag en ny QR-kode for å koble til igjen.`, { ok: 'Fjern', danger: true }))) return;
          await S.removeLink(l.spaceId); await S.pushPlannerLinks(me.username); toast('Fjernet fra denne enheten.'); paintUsers();
        } }, 'Fjern')))) : [h('div', { class: 'pl-empty' }, 'Ingen brukere ennå. Legg til den første under «Legg til bruker».')]));
  };
  paintUsers();

  show(
    head(me),
    h('div', { class: 'pl-body' },
      offline ? h('p', { class: 'banner warn' }, 'Ikke på nett. Du kan åpne brukere som er lagret på denne enheten, men ikke legge til nye.') : null,
      section('Mine brukere', { icon: '👥', id: 'brukere',
        hint: ['Hver bruker er én iPad eller iPhone som viser tavla. «Åpne tavla» viser tavla med full meny. «Innstillinger» endrer stemme, berøring og nivå. «Fjern» kobler denne enheten fra brukeren.', h('br'), h('a', { href: 'hjelp.html#apne-tavla' }, 'Les mer i manualen')] },
        relinkBox, usersBox),
      me?.isAdmin ? adminSection() : null,
      me ? section('Legg til bruker', { icon: '➕', id: 'legg-til',
        hint: ['Skriv et navn, trykk «Lag QR-kode», og koble til iPaden med de 8 sifrene. Koden gjelder i 100 minutter.', h('br'), h('a', { href: 'hjelp.html#koble-til' }, 'Trinn for trinn i manualen')] },
        shareOk ? addUserForm(me, paintUsers) : h('p', { class: 'banner warn' }, 'Kobling til brukere er ikke slått på ennå på denne adressen. Deling-API-et må settes opp først (se docs/DELING.md).')) : null,
      section('Trygghet', { icon: '🔒', id: 'trygghet', hint: ['Tavla, bilder og opptak krypteres på enhetene. Serveren ser bare kryptert innhold.', h('br'), h('a', { href: 'hjelp.html#trygghet' }, 'Les mer i manualen')] },
        h('p', { class: 'pl-lead' }, 'Nøkkelen pakkes inn på brukerens iPad og lagres bare på enhetene som er koblet til. Brukerens iPad kan når som helst fjerne tilgangen.'))));
}

// Planleggeren skriver inn navnet på brukeren og viser QR-koden. Brukerens iPad skanner den. Planleggerdelen venter og kobler seg til selv.
// Hver QR-kode får sin egen rute under knappen, så du kan lage flere brukere etter hverandre uten å vente på den forrige.
function addUserForm(me, paintUsers) {
  const nameIn = h('input', { class: 'input big', placeholder: 'f.eks. Emma, Ole eller S1', autocomplete: 'off', maxlength: '40', 'aria-label': 'Navn på brukeren' });
  const out = h('div', { class: 'pl-pairings', 'aria-live': 'polite' });
  const btn = h('button', { class: 'btn primary big', type: 'button', onclick: async () => {
    const name = nameIn.value.trim();
    if (!name) { toast('Skriv inn et navn på brukeren først.'); nameIn.focus(); return; }
    // Navnet blir stående i feltet. Hver QR-kode får en overskrift med navnet, så det er tydelig hvem den gjelder.
    const body = h('div', {});
    const slot = h('div', { class: 'pl-pairing' }, h('h3', {}, `QR-kode for «${name}»`), body);
    out.prepend(slot);
    try { await showPairing({ me, name, out: body, onDone: paintUsers }); } catch (err) { body.replaceChildren(h('p', { class: 'banner warn' }, err.message)); }
  } }, '➕ Lag QR-kode');
  return h('div', { class: 'pl-add' },
    h('label', { class: 'pl-field' }, h('span', { class: 'pl-field-label' }, 'Navn på brukeren'), nameIn),
    h('div', { class: 'pl-row' }, btn),
    h('p', { class: 'pl-small' }, 'Vil du legge til flere, skriv neste navn og trykk knappen igjen. Hold siden åpen til hver iPad er koblet til.'),
    out);
}

async function showPairing({ me, name, out, onDone }) {
  const base = shareApiBase();
  const code = C.newCode();
  const url = new URL('../kode/', location.href); url.search = `?k=${code}`;
  const qr = qrcode(0, 'M');
  qr.addData(url.href); qr.make();
  const status = h('span', { role: 'status' }, 'Venter på at iPaden skal koble seg til …');
  out.replaceChildren(h('div', { class: 'share-qr' },
    // Fast størrelse (ca. 190 px), lett å scanne.
    h('div', { class: 'share-qr-img', html: qr.createSvgTag({ cellSize: 5, margin: 2, scalable: false }) }),
    h('div', { class: 'share-qr-info' },
      h('p', { class: 'pl-small' }, 'Skriv inn denne koden i appen på iPaden:'),
      h('p', { class: 'share-code' }, C.formatCode(code)),
      h('p', { class: 'pl-small' }, 'Eller scann QR-koden med kamera-appen. Se ', h('a', { href: 'hjelp.html#koble-til', class: 'pl-link' }, 'trinn for trinn'), '.'),
      h('p', { class: 'share-url' }, url.href),
      h('div', { class: 'pl-status' }, h('span', { class: 'pl-spin', 'aria-hidden': 'true' }), status))));
  const ok = await S.waitForAccept(code, base, { onTick: (s) => { if (s) status.textContent = `Venter på at iPaden kobler seg til … (${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')})`; } });
  if (!ok) { out.replaceChildren(h('p', { class: 'banner warn' }, 'Koden utløp før iPaden kobla seg til. Trykk «Lag QR-kode» for en ny.')); return; }
  status.textContent = 'Koblet. Henter tilgang …';
  const link = await S.joinWithCode(code, `Planlegger ${me.name || me.username}`, undefined);
  S.saveLink({ ...link, name, account: me.username });
  await S.pushPlannerLinks(me.username);
  toast(`«${name}» er koblet til.`);
  out.replaceChildren(h('p', { class: 'banner ok' }, `✓ «${name}» er koblet til. Finn brukeren under Mine brukere.`));
  onDone();
}

boot().catch((err) => {
  console.error(err);
  root.replaceChildren(h('p', { class: 'banner warn' }, `Planleggerdelen kunne ikke starte: ${err.message}`));
});
