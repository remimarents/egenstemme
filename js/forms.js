// Ordformer: bøy siste ord i meldingsstripen (bil → biler, spiser → spiste) uten egne knapper på tavla.
// Formene står i data/vocab-nb.json (word.forms) og er lest inn med samme stemme som ordene.
import { h } from './ui.js';
import { getVocab } from './vocab.js';

/** Alle former for ordet i en strip-celle (grunnformen først), eller null. */
export function formsFor(cell) {
  const w = getVocab()?.words?.[cell?.vocabId];
  if (!w?.forms?.length) return null;
  return [w.label, ...w.forms];
}

export function closeForms() { document.getElementById('forms-pop')?.remove(); }

/** Viser formene som store knapper. onPick(tekst) kalles med valgt form. */
export function openForms(cell, onPick) {
  closeForms();
  const forms = formsFor(cell);
  if (!forms) return;
  const current = cell.spoken || cell.label;
  const wrap = h('div', { class: 'forms-backdrop', id: 'forms-pop', onclick: (e) => { if (e.target === wrap) closeForms(); } },
    h('div', { class: 'forms-pop', role: 'dialog', 'aria-label': 'Velg ordform' },
      h('p', { class: 'forms-title' }, 'Velg ordform'),
      h('div', { class: 'forms-row' }, ...forms.map((f) => h('button', {
        type: 'button', class: `forms-btn${f === current ? ' current' : ''}`,
        onclick: () => { closeForms(); onPick(f); },
      }, f)))));
  document.body.append(wrap);
}
