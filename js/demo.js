// Demoen (egenstemme.no/demo/): begrenset, uten konto og uten deling. Besøkende kan prøve talebrettet, men ikke endre det.
import { h } from './ui.js';

const PLANNER_URL = 'https://egenstemme.no/planlegger/';

export const isDemo = () => location.pathname.replace(/\/+$/, '').endsWith('/demo');

function overlay(...kids) {
  const o = h('div', { class: 'demo-overlay', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'demo-card' }, ...kids));
  document.body.append(o);
  return o;
}

/** Forklaring når demoen starter. */
export function showDemoIntro() {
  const o = overlay(
    h('h2', { id: 'demo-title' }, 'Dette er en demo'),
    h('p', {}, 'Tavlen kan ikke endres i demoen, og stemmene kan ikke endres her.'),
    h('button', { class: 'btn primary big', type: 'button', onclick: () => o.remove() }, 'Skjønner'));
  o.querySelector('button')?.focus();
}

/** Vises når besøkende prøver å endre noe i demoen. */
export function showDemoLimit() {
  document.querySelectorAll('.demo-limit').forEach((e) => e.remove());
  const o = overlay(
    h('h2', {}, 'Dette er en begrenset demo'),
    h('p', {}, 'Her kan du prøve talebrettet, men tavlen og stemmene kan ikke endres. Fullversjonen er gratis å bruke. Opprett en planleggerkonto, så får du hele systemet.'),
    h('a', { class: 'btn primary big', href: PLANNER_URL }, 'Opprett planleggerkonto'),
    h('button', { class: 'btn big', type: 'button', onclick: () => o.remove() }, 'Lukk'));
  o.classList.add('demo-limit');
}

/** Holder man inne et felt på tavlen i demoen, vises meldingen. */
export function attachDemoGuard(target) {
  let timer = null;
  const stop = () => { clearTimeout(timer); timer = null; };
  target.addEventListener('pointerdown', () => { stop(); timer = setTimeout(() => { timer = null; showDemoLimit(); }, 800); });
  target.addEventListener('pointerup', stop);
  target.addEventListener('pointerleave', stop);
  target.addEventListener('pointercancel', stop);
}
