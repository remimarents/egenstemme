// «Finn et ord» fra voksenmenyen: viser hvor et ord står, så nye hjelpere og vikarer kan modellere uten å lete.
// Gjenbruker samme søk som «Finn ord» i redigering, men åpner bare riktig side (ingen redigering).
import { state, render } from './state.js';
import { h, openPanel, closePanel } from './ui.js';
import { findOnBoard } from './vocab.js';

export function openFindWord() {
  const out = h('div', { class: 'find-results' });
  const input = h('input', { class: 'input big', placeholder: 'Skriv et ord, f.eks. «drikke»', 'aria-label': 'Finn et ord', autocomplete: 'off' });
  input.addEventListener('input', () => {
    if (!input.value.trim()) { out.replaceChildren(); return; }
    const hits = findOnBoard(state.board, input.value);
    if (!hits.length) { out.replaceChildren(h('p', { class: 'muted' }, 'Ordet finnes ikke på tavla ennå. Legg det til under Rediger tavla.')); return; }
    out.replaceChildren(...hits.map((x) => h('button', { class: 'find-hit', onclick: () => { closePanel(); state.pageStack = x.stack; render(); } },
      h('strong', {}, x.label), h('span', { class: 'muted' }, x.path.join(' › ')))));
  });
  openPanel('Finn et ord', h('div', {}, h('p', {}, 'Se hvor et ord står, så du kan peke på det mens du snakker. Trykk på ordet for å åpne riktig side.'), input, out));
  setTimeout(() => input.focus(), 50);
}
