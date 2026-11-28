// Minitest i popup på forsiden. Innholdet ligger i minitest-sporsmal.js.
// Svar og resultat finnes bare i minnet mens boksen er åpen og slettes når den lukkes.
// Eneste som lagres i nettleseren, er datoen boksen sist ble lukket (så den ikke åpner seg igjen samme dag).
import { MINITEST as C } from './minitest-sporsmal.js';

const DAY_KEY = 'pb.minitest.lukket.v1';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

/**
 * Knytt minitesten til forsiden for besøkende (før oppsettet er ferdig).
 * Skal ikke kalles fra tavla eller fra «Om PrateBoks» hos en bruker som allerede er i gang.
 */
export function attachMinitest({ landing, auto = false, onStart } = {}) {
  if (!C || !window.HTMLDialogElement || !landing) return;
  const Q = C.sporsmal;
  const N = Q.length;

  let S;
  const reset = () => { S = { answers: Array(N).fill(null), step: 0, view: 'intro', advancing: false }; };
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

  function intro() {
    S.view = 'intro';
    content.innerHTML = `<p class="eyebrow">${esc(C.intro.eyebrow)}</p><h2 id="mini-title" tabindex="-1">${esc(C.intro.tittel)}</h2><p>${esc(C.intro.tekst)}</p>`
      + `<div class="mini-actions"><button class="btn primary" type="button" id="mini-yes">Ja, ta minitesten <span aria-hidden="true">→</span></button><button class="mini-secondary" type="button" id="mini-no">Nei takk</button></div>`
      + `<p class="mini-privacy"><span class="mini-lock" aria-hidden="true"></span>${esc(C.intro.personvern)}</p>`;
    content.querySelector('#mini-yes').onclick = () => question();
    content.querySelector('#mini-no').onclick = dismiss;
    focusTitle();
  }

  function question() {
    S.view = 'question';
    S.advancing = false;
    const q = Q[S.step];
    const last = S.step === N - 1;
    content.innerHTML = `<p class="eyebrow mini-progress">SPØRSMÅL ${S.step + 1} AV ${N}</p><div class="mini-bar" aria-hidden="true"><span style="width:${Math.round((S.step / N) * 100)}%"></span></div>`
      + `<form><fieldset><legend id="mini-title" tabindex="-1">${esc(q.tekst)}</legend>`
      + `<div class="mini-options">`
      + q.svar.map((t, i) => `<label class="mini-option"><input type="radio" name="answer" value="${i}" ${S.answers[S.step] === i ? 'checked' : ''}><span>${esc(t)}</span></label>`).join('')
      + `</div></fieldset><div class="mini-actions">`
      + (S.step > 0 ? '<button class="mini-secondary" type="button" id="mini-back">← Forrige</button>' : '<span></span>')
      + (last
        ? `<button class="btn primary" id="mini-submit" type="submit" ${S.answers[S.step] === null ? 'disabled' : ''}>Se resultatet <span aria-hidden="true">→</span></button>`
        : (S.answers[S.step] !== null ? '<button class="mini-secondary" type="button" id="mini-next">Neste →</button>' : ''))
      + '</div></form>';
    say(`Spørsmål ${S.step + 1} av ${N}. ${last ? 'Velg et svar og trykk Se resultatet.' : 'Når du velger et svar, vises neste spørsmål.'}`);
    content.querySelectorAll('input').forEach((input) => input.addEventListener('change', () => {
      if (S.advancing) return;
      S.answers[S.step] = Number(input.value);
      if (!last) {
        S.advancing = true;
        timer = setTimeout(() => { S.step += 1; question(); }, 180);
      } else {
        content.querySelector('#mini-submit').disabled = false;
      }
    }));
    const back = content.querySelector('#mini-back');
    if (back) back.onclick = () => { if (!S.advancing) { S.step -= 1; question(); } };
    const next = content.querySelector('#mini-next');
    if (next) next.onclick = () => { if (!S.advancing) { S.step += 1; question(); } };
    content.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      if (last && S.answers.every(Number.isInteger)) {
        write(DAY_KEY, today());
        result();
      }
    };
    focusTitle();
  }

  function result() {
    S.view = 'result';
    const score = Q.reduce((s, q, i) => s + (q.poeng[S.answers[i]] || 0), 0);
    const band = C.resultater.find((r) => score >= r.fra && score <= r.til) || C.resultater[C.resultater.length - 1];
    content.innerHTML = `<p class="eyebrow">DIN ANBEFALING</p><h2 id="mini-title" tabindex="-1">${esc(band.tittel)}</h2>`
      + `<p class="mini-score"><strong>${score}</strong> av ${N} treff</p>`
      + `<p>${esc(band.tekst)}</p>`
      + `<div class="mini-reco"><p class="eyebrow">NESTE STEG</p><h3>PrateBoks er gratis å prøve</h3>`
      + `<p>Ingen lisens, ingen installasjon og ingen registrering. Du kan starte på denne iPaden med en gang.</p>`
      + `<div class="mini-actions"><button class="btn primary" type="button" id="mini-start">${esc(band.knapp)} <span aria-hidden="true">→</span></button></div></div>`
      + `<p class="mini-privacy"><span class="mini-lock" aria-hidden="true"></span>Svarene dine er bare i denne boksen og slettes når du lukker den.</p>`;
    content.querySelector('#mini-start').onclick = startApp;
    say(band.tittel);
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

  // Knapp på forsiden, så testen også kan åpnes igjen samme dag.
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
