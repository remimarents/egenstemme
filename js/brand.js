// Logo («Min stemme») og slagord med roterende ord.
// Logoen: en person nede til venstre som snakker gjennom en stor boble; prikkene har talebrettets farger.

const DOTS = ['#e8a838', '#7fa889', '#e2674a', '#5b8fbf'];

/** Logomerket som SVG-tekst. tile=true gir mørk, avrundet flis (som appikonet). */
export function markSVG({ size = 36, tile = true, animated = false, label = '' } = {}) {
  const fg = '#fbf6ec';
  const dots = DOTS.map((c, i) => `<circle class="es-dot" style="--i:${i}" cx="${236 + i * 54}" cy="180" r="24" fill="${c}"/>`).join('');
  return `<svg class="es-mark${animated ? ' es-animated' : ''}" viewBox="0 0 512 512" width="${size}" height="${size}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>`
    + (tile ? '<rect width="512" height="512" rx="112" fill="#16324f"/>' : '')
    + `<circle cx="132" cy="380" r="44" fill="${fg}"/>`
    + `<path d="M60 512 C60 450 92 428 132 428 C172 428 204 450 204 512 Z" fill="${fg}"/>`
    + `<rect x="150" y="56" width="320" height="248" rx="118" fill="${fg}"/>`
    + `<path d="M214 270 L300 300 Q236 334 186 352 Q206 312 214 270 Z" fill="${fg}"/>`
    + dots + '</svg>';
}

export function markEl(opts) {
  const t = document.createElement('template');
  t.innerHTML = markSVG(opts);
  return t.content.firstElementChild;
}

// «Det burde være ___ å snakke.» Første ord er alltid «gratis»; skjermlesere hører den faste setningen.
export const SLOGAN_WORDS = ['gratis', 'enkelt', 'brukervennlig', 'trygt', 'lett', 'plattformuavhengig', 'morsomt', 'mitt valg'];
export const SLOGAN_TEXT = 'Det burde være gratis å snakke.';

export function sloganHTML() {
  return `<span class="slogan"><span class="es-sr">${SLOGAN_TEXT}</span><span aria-hidden="true">Det burde være <span class="slogan-word">gratis</span> å snakke.</span></span>`;
}

export function sloganEl(tag = 'p', className = '') {
  const el = document.createElement(tag);
  if (className) el.className = className;
  el.innerHTML = sloganHTML();
  return el;
}

// Én felles klokke bytter ordet i alle synlige slagord samtidig.
let started = false;
export function startSloganRotation(ms = 2600) {
  if (started) return;
  started = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  let i = 0;
  setInterval(() => {
    const words = document.querySelectorAll('.slogan-word');
    if (!words.length || document.hidden) return;
    i = (i + 1) % SLOGAN_WORDS.length;
    for (const w of words) {
      w.classList.add('out');
      setTimeout(() => { w.textContent = SLOGAN_WORDS[i]; w.classList.remove('out'); }, 260);
    }
  }, ms);
}
