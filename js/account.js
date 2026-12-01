// Konto i voksenmenyen. Samme kontoer som Min Dagsplan; API-et ligger på /api/ på egenstemme.no.
// Tavla og alt brukeren har laget lagres fortsatt bare på iPaden. Kontoen brukes til innlogging og administrasjon.
import { h, openPanel, toast } from './ui.js';

// «Logg inn som» åpner en egen fane med sin egen token. Den lagres bare i denne fanen (sessionStorage).
const AS_KEY = 'es-as-token';
export function asToken() { try { return sessionStorage.getItem(AS_KEY) || ''; } catch { return ''; } }
export function setAsToken(t) { try { if (t) sessionStorage.setItem(AS_KEY, t); else sessionStorage.removeItem(AS_KEY); } catch { /* */ } }

export async function api(path, data) {
  let res;
  const extra = asToken() ? { 'X-Dagsplan-Token': asToken() } : {};
  try {
    res = await fetch('/api/' + path, {
      method: data === undefined ? 'GET' : 'POST',
      headers: { ...(data === undefined ? {} : { 'Content-Type': 'application/json', 'X-Dagsplan': '1' }), ...extra },
      body: data === undefined ? undefined : JSON.stringify(data),
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    throw Object.assign(new Error('Ingen forbindelse. Prøv igjen når iPaden er på nett.'), { status: 0 });
  }
  let body = {};
  try { body = await res.json(); } catch { /* tomt svar */ }
  if (!res.ok) throw Object.assign(new Error(body.error || 'Kunne ikke fullføre.'), { status: res.status });
  return body;
}

/** Innlogget konto, eller null. Kaster ikke ved manglende nett. */
export async function currentAccount() {
  try { return await api('me'); } catch { return null; }
}

export async function openAccount() {
  const body = h('div', { class: 'account' }, h('p', { class: 'muted' }, 'Henter konto …'));
  openPanel('Konto', body);
  let me = null;
  try { me = await api('me'); } catch (err) {
    if (err.status !== 401) { body.replaceChildren(h('p', { class: 'banner warn' }, err.message)); return; }
  }
  if (me) showSignedIn(body, me); else showLogin(body);
}

function showSignedIn(body, me) {
  body.replaceChildren(
    h('p', {}, 'Innlogget som ', h('strong', {}, me.name || me.username), ` (${me.username}).`),
    me.email ? h('p', { class: 'muted' }, `E-post for glemt passord: ${me.email}`) : h('p', { class: 'muted' }, 'Kontoen har ingen e-postadresse. Legg den inn under Min konto i Min Dagsplan, eller be administratoren gjøre det.'),
    h('div', { class: 'row wrap' },
      me.isAdmin ? h('a', { class: 'btn primary', href: '/konto/admin.html' }, 'Admin: kontoer') : null,
      h('button', { class: 'btn', onclick: async () => {
        try { await api('logout', {}); toast('Logget ut.'); showLogin(body); } catch (err) { toast(err.message); }
      } }, 'Logg ut')),
    h('p', { class: 'muted' }, 'Tavla, egne kort, bilder og opptak lagres fortsatt bare på denne iPaden.'));
}

/**
 * Innlogging og (valgfritt) opprettelse av konto. Samme endepunkter og regler som Min Dagsplan:
 * /api/login og /api/register. onSignedIn(me) kalles etter vellykket innlogging eller registrering.
 */
export function loginForm(onSignedIn, { register = false } = {}) {
  let registering = false;
  const user = h('input', { class: 'input', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: '64', 'aria-label': 'Brukernavn' });
  const pass = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', maxlength: '256', 'aria-label': 'Passord' });
  const name = h('input', { class: 'input', autocomplete: 'name', maxlength: '80', 'aria-label': 'Navn' });
  const nameField = h('label', {}, 'Navn', name);
  nameField.hidden = true;
  // Nettstedet du registrerer på er alltid med. Du kan krysse av for det andre samtidig.
  const here = location.hostname.includes('egenstemme') ? 'egenstemme' : 'mindagsplan';
  const otherName = here === 'egenstemme' ? 'Min Dagsplan' : 'EgenStemme';
  const otherBox = h('input', { type: 'checkbox', 'aria-label': `Opprett også konto i ${otherName}` });
  const siteField = h('div', { class: 'site-choice' },
    h('p', { class: 'muted' }, `Konto på ${here === 'egenstemme' ? 'EgenStemme' : 'Min Dagsplan'} opprettes alltid. Samme brukernavn og passord virker i begge.`),
    h('label', { class: 'row' }, otherBox, ` Opprett også konto i ${otherName}`));
  siteField.hidden = true;
  const status = h('p', { class: 'muted', role: 'status' });
  const submit = h('button', { class: 'btn primary', type: 'submit' }, 'Logg inn');
  const toggle = h('button', { class: 'btn ghost', type: 'button', onclick: () => {
    registering = !registering;
    submit.textContent = registering ? 'Opprett konto' : 'Logg inn';
    toggle.textContent = registering ? 'Har du konto? Logg inn' : 'Opprett en konto';
    nameField.hidden = !registering;
    siteField.hidden = !registering;
    pass.autocomplete = registering ? 'new-password' : 'current-password';
    pass.minLength = registering ? 6 : 1;
    status.textContent = '';
  } }, 'Opprett en konto');
  return h('form', { class: 'account-form', onsubmit: async (e) => {
    e.preventDefault();
    submit.disabled = true; status.textContent = '';
    try {
      const access = otherBox.checked ? 'both' : here;
      await api(registering ? 'register' : 'login', { username: user.value, password: pass.value, name: name.value, access });
      pass.value = '';
      onSignedIn(await api('me'));
    } catch (err) {
      status.textContent = err.message;
    } finally { submit.disabled = false; }
  } },
    h('label', {}, 'Brukernavn', user),
    h('label', {}, 'Passord', pass),
    nameField,
    siteField,
    submit,
    register ? toggle : null,
    status);
}

function showLogin(body) {
  body.replaceChildren(
    h('p', {}, 'Logg inn med kontoen fra Min Dagsplan.'),
    loginForm((me) => showSignedIn(body, me)),
    h('p', {}, h('a', { href: '/konto/glemt-passord.html' }, 'Glemt passord?')));
}
