// Minitest i popup på forsiden. Innholdet ligger i minitest-sporsmal.js.
// Svar og resultat finnes bare i minnet mens boksen er åpen og slettes når den lukkes.
// Eneste som lagres i nettleseren, er datoen boksen sist ble lukket (så den ikke åpner seg igjen samme dag).
// Intervjuforespørselen er en mailto-lenke. Ingenting sendes fra appen.
import { MINITEST as C } from './minitest-sporsmal.js';
import { sloganHTML } from './brand.js';

const DAY_KEY = 'pb.minitest.lukket.v1';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

const jaNei = (valg, onChange) => {
  const checked = (v) => (valg === v ? 'checked' : '');
  return `<div class="mini-options">`
    + `<label class="mini-option"><input type="radio" name="answer" value="ja" ${checked(true)}><span>Ja</span></label>`
    + `<label class="mini-option"><input type="radio" name="answer" value="nei" ${checked(false)}><span>Nei</span></label>`
    + `</div>`;
};

const listHtml = (punkter) => '<ol class="mini-list">' + punkter.map((t) => `<li>${esc(t)}</li>`).join('') + '</ol>';

const recoBox = (knapp) => `<div class="mini-reco"><p class="eyebrow">${esc(C.reco.eyebrow)}</p><h3>${esc(C.reco.tittel)}</h3>`
  + `<p>${esc(C.reco.tekst)}</p>`
  + `<div class="mini-actions"><button class="btn primary" type="button" id="mini-start">${esc(knapp)} <span aria-hidden="true">→</span></button></div></div>`;

const slogan = `<p class="mini-slogan">${sloganHTML()}</p>`;
const privacy = `<p class="mini-privacy"><span class="mini-lock" aria-hidden="true"></span>Svarene dine er bare i denne boksen og slettes når du lukker den.</p>`;

/**
 * Knytt minitesten til forsiden for besøkende (før oppsettet er ferdig).
 * Skal ikke kalles fra tavla eller fra «Om EgenStemme» hos en bruker som allerede er i gang.
 */
export function attachMinitest({ landing, auto = false, onStart } = {}) {
  if (!C || !window.HTMLDialogElement || !landing) return;

  let S;
  const reset = () => {
    S = { view: 'intro', kjenner: null, talemaskin: null, bekymret10: null, bekymretRest: null, advancing: false };
  };
  reset();

  let opener = null;
  let timer;
  let autoTimer;

  const dialog = document.createElement('dialog');
  dialog.className = 'mini-dialog';
  dialog.setAttribute('aria-labelledby', 'mini-title');
  dialog.innerHTML = '<button type="button" class="mini-close" aria-label="Lukk minitesten">×</button><div class="mini-content"></div><span class="mini-sr" aria-live="polite" id="mini-status"></span>';
  document.body.append(dialog);
  const content = dialog.querySelector('.mini-content');
  const status = dialog.querySelector('#mini-status');
  const say = (t) => { status.textContent = ''; setTimeout(() => { status.textContent = t; }, 30); };
  const focusTitle = () => content.querySelector('#mini-title')?.focus({ preventScroll: true });

  const lockScroll = (on) => {
    if (on) {
      const sb = window.innerWidth - document.documentElement.clientWidth;
      document.body.style.paddingRight = sb ? `${sb}px` : '';
      document.body.classList.add('mini-open');
    } else {
      document.body.classList.remove('mini-open');
      document.body.style.paddingRight = '';
    }
  };

  function dismiss() {
    write(DAY_KEY, today());
    clearTimeout(timer);
    reset();
    content.replaceChildren();
    if (dialog.open) dialog.close();
    lockScroll(false);
    if (opener && opener.isConnected) opener.focus({ preventScroll: true });
  }

  function startApp() {
    write(DAY_KEY, today());
    clearTimeout(timer);
    clearTimeout(autoTimer);
    reset();
    content.replaceChildren();
    if (dialog.open) dialog.close();
    lockScroll(false);
    onStart?.();
  }

  function bindRadios(onPick) {
    content.querySelectorAll('input[name="answer"]').forEach((input) => {
      input.addEventListener('change', () => {
        if (S.advancing) return;
        onPick(input.value === 'ja');
      });
    });
  }

  function intro() {
    S.view = 'intro';
    content.innerHTML = `<p class="eyebrow">${esc(C.intro.eyebrow)}</p><h2 id="mini-title" tabindex="-1">${esc(C.intro.tittel)}</h2><p>${esc(C.intro.tekst)}</p>`
      + `<div class="mini-actions"><button class="btn primary" type="button" id="mini-yes">Ja, ta minitesten <span aria-hidden="true">→</span></button><button class="mini-secondary" type="button" id="mini-no">Nei takk</button></div>`
      + `<p class="mini-privacy"><span class="mini-lock" aria-hidden="true"></span>${esc(C.intro.personvern)}</p>`;
    content.querySelector('#mini-yes').onclick = () => askKjenner();
    content.querySelector('#mini-no').onclick = dismiss;
    focusTitle();
  }

  function askKjenner() {
    S.view = 'kjenner';
    S.advancing = false;
    content.innerHTML = `<p class="eyebrow mini-progress">SPØRSMÅL 1 AV 2</p><div class="mini-bar" aria-hidden="true"><span style="width:0%"></span></div>`
      + `<form><fieldset><legend id="mini-title" tabindex="-1">${esc(C.kjenner.tekst)}</legend>`
      + jaNei(S.kjenner)
      + `</fieldset><div class="mini-actions"><span></span>`
      + (S.kjenner !== null ? '<button class="mini-secondary" type="button" id="mini-next">Neste →</button>' : '')
      + `</div></form>`;
    say('Spørsmål 1 av 2. Når du velger et svar, vises neste spørsmål.');
    const go = (v) => { S.kjenner = v; S.advancing = true; timer = setTimeout(() => askTalemaskin(), 180); };
    bindRadios(go);
    const next = content.querySelector('#mini-next');
    if (next) next.onclick = () => { if (!S.advancing && S.kjenner !== null) askTalemaskin(); };
    content.querySelector('form').onsubmit = (e) => e.preventDefault();
    focusTitle();
  }

  function askTalemaskin() {
    S.view = 'talemaskin';
    S.advancing = false;
    content.innerHTML = `<p class="eyebrow mini-progress">SPØRSMÅL 2 AV 2</p><div class="mini-bar" aria-hidden="true"><span style="width:50%"></span></div>`
      + `<form><fieldset><legend id="mini-title" tabindex="-1">${esc(C.talemaskin.tekst)}</legend>`
      + jaNei(S.talemaskin)
      + `</fieldset><div class="mini-actions"><button class="mini-secondary" type="button" id="mini-back">← Forrige</button>`
      + (S.talemaskin !== null ? '<button class="mini-secondary" type="button" id="mini-next">Neste →</button>' : '')
      + `</div></form>`;
    say('Spørsmål 2 av 2.');
    const go = (v) => { S.talemaskin = v; S.advancing = true; timer = setTimeout(() => afterTalemaskin(), 180); };
    bindRadios(go);
    content.querySelector('#mini-back').onclick = () => { if (!S.advancing) askKjenner(); };
    const next = content.querySelector('#mini-next');
    if (next) next.onclick = () => { if (!S.advancing && S.talemaskin !== null) afterTalemaskin(); };
    content.querySelector('form').onsubmit = (e) => e.preventDefault();
    focusTitle();
  }

  function afterTalemaskin() {
    if (S.talemaskin || S.kjenner) showList('topp');
    else showResult('myk');
  }

  function showList(kind) {
    S.view = kind === 'topp' ? 'liste10' : 'listeRest';
    S.advancing = false;
    const L = kind === 'topp' ? C.toppTi : C.resten;
    const chosen = kind === 'topp' ? S.bekymret10 : S.bekymretRest;
    const lead = kind === 'topp' ? (S.talemaskin ? L.tittelBruker : L.tittelKjenner) : L.tittel;
    const nextLabel = kind === 'topp' ? 'Neste' : 'Se anbefalingen';
    content.innerHTML = `<p class="eyebrow">${esc(L.eyebrow)}</p><h2 id="mini-title" tabindex="-1">${esc(lead)}</h2>`
      + listHtml(L.punkter)
      + `<form><fieldset><legend class="mini-q">${esc(L.sporsmal)}</legend>`
      + jaNei(chosen)
      + `</fieldset><div class="mini-actions"><button class="mini-secondary" type="button" id="mini-back">← Forrige</button>`
      + `<button class="btn primary" type="submit" id="mini-submit" ${chosen === null ? 'disabled' : ''}>${esc(nextLabel)} <span aria-hidden="true">→</span></button>`
      + `</div></form>`;
    say(`${L.eyebrow}. ${L.sporsmal}`);
    bindRadios((v) => {
      if (kind === 'topp') S.bekymret10 = v;
      else S.bekymretRest = v;
      const btn = content.querySelector('#mini-submit');
      if (btn) btn.disabled = false;
    });
    content.querySelector('#mini-back').onclick = () => {
      if (kind === 'topp') askTalemaskin();
      else showList('topp');
    };
    content.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const v = kind === 'topp' ? S.bekymret10 : S.bekymretRest;
      if (v === null) return;
      write(DAY_KEY, today());
      if (v) showResult('sterk');
      else if (kind === 'topp') showList('rest');
      else showInterview();
    };
    focusTitle();
  }

  function showResult(kind) {
    S.view = kind === 'sterk' ? 'anbefaling' : 'myk';
    write(DAY_KEY, today());
    const R = kind === 'sterk' ? C.sterk : C.myk;
    content.innerHTML = `<p class="eyebrow">DIN ANBEFALING</p><h2 id="mini-title" tabindex="-1">${esc(R.tittel)}</h2>`
      + `<p>${esc(R.tekst)}</p>`
      + recoBox(R.knapp)
      + slogan
      + privacy;
    content.querySelector('#mini-start').onclick = startApp;
    say(R.tittel);
    focusTitle();
  }

  function showInterview() {
    S.view = 'intervju';
    write(DAY_KEY, today());
    const I = C.intervju;
    const href = `mailto:${I.mail}?subject=${encodeURIComponent(I.emne)}&body=${encodeURIComponent(I.kropp)}`;
    content.innerHTML = `<p class="eyebrow">${esc(I.eyebrow)}</p><h2 id="mini-title" tabindex="-1">${esc(I.tittel)}</h2>`
      + `<p>${esc(I.tekst)}</p>`
      + `<p class="mini-q-stand">${esc(I.sporsmal)}</p>`
      + `<div class="mini-actions"><a class="btn primary mini-mail" id="mini-mail" href="${esc(href)}">${esc(I.mailTekst)} <span aria-hidden="true">↗</span></a></div>`
      + `<p>${esc(I.mer)}</p>`
      + recoBox(I.knapp)
      + slogan
      + privacy;
    content.querySelector('#mini-start').onclick = startApp;
    say(I.tittel);
    focusTitle();
  }

  function open(manual) {
    if (dialog.open) return;
    if (!landing.isConnected) return;
    if (!manual && read(DAY_KEY) === today()) return;
    opener = document.activeElement;
    reset();
    dialog.showModal();
    lockScroll(true);
    intro();
  }

  function destroy() {
    clearTimeout(timer);
    clearTimeout(autoTimer);
    if (dialog.open) dialog.close();
    lockScroll(false);
    dialog.remove();
    mo.disconnect();
  }

  const mo = new MutationObserver(() => {
    if (!landing.isConnected) destroy();
  });
  mo.observe(document.body, { childList: true });

  const foot = landing.querySelector('.landing-foot');
  if (foot && !foot.querySelector('[data-minitest]')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mini-cta-link';
    btn.setAttribute('data-minitest', '');
    btn.textContent = C.cta.knapp;
    btn.addEventListener('click', () => open(true));
    foot.prepend(btn);
  }

  dialog.querySelector('.mini-close').addEventListener('click', dismiss);
  dialog.addEventListener('cancel', (e) => { e.preventDefault(); dismiss(); });
  let downOnBackdrop = false;
  dialog.addEventListener('pointerdown', (e) => { downOnBackdrop = e.target === dialog; });
  dialog.addEventListener('click', (e) => {
    if (downOnBackdrop && e.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dismiss();
    }
    downOnBackdrop = false;
  });

  window.pbMinitest = { open: () => open(true) };

  if (/[?&]minitest=apne(&|$)/.test(location.search)) open(true);
  else if (auto && C.autoSekunder > 0) {
    autoTimer = setTimeout(() => open(false), C.autoSekunder * 1000);
  }
}
