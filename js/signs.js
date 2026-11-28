// Ansattmodus: tegnliste per tm (lokal). Kun lenke ut til Statpeds Tegnordbok – ingen Statped-innhold lagres.
import { state, saveProfile } from './state.js';
import { h, openPanel, toast, confirmDialog, fmtDate } from './ui.js';
import { getVocab, SIGN_SYMBOLS } from './vocab.js';
import { uid } from './store.js';

// tegnordbok.no videresender hit. Dybdelenke per ord er ikke dokumentert (se spesifikasjon 5.19).
export const TEGNORDBOK_URL = 'https://www.minetegn.no/Tegnordbok-2016/tegnordbok.php';

export const STATUS = {
  laerer: { name: 'Lærer', desc: 'Øver nå' },
  kan: { name: 'Kan', desc: 'Tm forstår tegnet' },
  bruker: { name: 'Bruker', desc: 'Tm bruker tegnet selv' },
};

export async function openTegnordbok(word) {
  try { await navigator.clipboard?.writeText(word); toast(`«${word}» er kopiert. Lim inn i søkefeltet i Tegnordbok.`, 4000); } catch { toast(`Søk etter «${word}» i Tegnordbok.`, 4000); }
  window.open(TEGNORDBOK_URL, '_blank', 'noopener');
}

const slug = (s) => s.toLowerCase().replace(/[^a-zæøå0-9]+/g, '-');

export function openSignList() {
  let filter = 'alle';
  let query = '';
  const body = h('div', { class: 'signs' });

  const paint = () => {
    const list = state.profile.signList;
    const vocabWords = Object.values(getVocab().words).map((w) => w.label);
    const q = query.trim().toLowerCase();
    const shown = list
      .filter((s) => filter === 'alle' || s.status === filter)
      .filter((s) => !q || s.word.toLowerCase().includes(q))
      .sort((a, b) => a.word.localeCompare(b.word, 'nb'));
    const exists = q && list.some((s) => s.word.toLowerCase() === q);
    const suggestions = q ? vocabWords.filter((w) => w.toLowerCase().startsWith(q) && !list.some((s) => s.word.toLowerCase() === w.toLowerCase())).slice(0, 8) : [];

    const searchIn = h('input', { class: 'input big', placeholder: 'Søk eller legg til et tegn (f.eks. «drikke»)', value: query, oninput: (e) => { query = e.target.value; paint(); focusSearch(); } });
    const add = (word) => {
      const w = word.trim(); if (!w) return;
      if (list.some((s) => s.word.toLowerCase() === w.toLowerCase())) return toast('Ordet står allerede i listen.');
      const vid = Object.values(getVocab().words).find((x) => x.label.toLowerCase() === w.toLowerCase())?.id;
      list.push({ id: uid('tegn'), word: w, vocabId: vid, status: 'laerer', since: new Date().toISOString(), note: '' });
      saveProfile(); query = ''; paint(); toast(`«${w}» lagt til som Lærer.`);
    };

    const counts = Object.fromEntries(Object.keys(STATUS).map((k) => [k, list.filter((s) => s.status === k).length]));
    body.replaceChildren(...[
      h('p', { class: 'muted' }, 'Tegnene tm lærer, kan eller bruker. Listen ligger bare på denne iPaden og følger med i den krypterte sikkerhetskopien. «Åpne i Tegnordbok» åpner Statpeds side i Safari – ingenting fra Statped lagres i appen.'),
      h('div', { class: 'row' }, searchIn,
        q && !exists ? h('button', { class: 'btn primary', onclick: () => add(query) }, `+ Legg til «${query.trim()}»`) : null,
        q ? h('button', { class: 'btn', onclick: () => openTegnordbok(query.trim()) }, 'Åpne i Tegnordbok') : null),
      suggestions.length ? h('div', { class: 'row wrap' }, h('span', { class: 'muted' }, 'Fra ordlisten:'), ...suggestions.map((w) => h('button', { class: 'chip-btn', onclick: () => add(w) }, `+ ${w}`))) : null,
      h('div', { class: 'seg' }, ...[['alle', `Alle (${list.length})`], ...Object.entries(STATUS).map(([k, v]) => [k, `${v.name} (${counts[k]})`])].map(([k, label]) =>
        h('button', { class: `seg-btn${filter === k ? ' on' : ''}`, onclick: () => { filter = k; paint(); } }, label))),
      shown.length ? h('ul', { class: 'sign-list' }, ...shown.map((s) => signRow(s, paint))) : h('p', { class: 'empty-note' }, list.length ? 'Ingen tegn med dette filteret.' : 'Ingen tegn ennå. Skriv et ord over for å legge til.'),
    ].filter(Boolean));
  };
  const focusSearch = () => { const i = body.querySelector('input.big'); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } };
  paint();
  openPanel('Tegn til tale – tegnliste', body);
}

function signRow(s, repaint) {
  const own = SIGN_SYMBOLS[s.vocabId] || SIGN_SYMBOLS[slug(s.word)];
  const note = h('input', { class: 'input', value: s.note || '', placeholder: 'Notat (f.eks. «gjør tegnet med én hånd»)', onchange: (e) => { s.note = e.target.value; saveProfile(); } });
  return h('li', { class: `sign-item st-${s.status}` },
    own ? h('img', { class: 'sign-thumb', src: own, alt: `Tegnsymbol ${s.word}` }) : h('div', { class: 'sign-thumb none' }, s.word.slice(0, 1).toUpperCase()),
    h('div', { class: 'sign-main' },
      h('div', { class: 'sign-word' }, s.word.toUpperCase(), h('small', { class: 'muted' }, ` siden ${fmtDate(s.since).split(',')[0]}`)),
      note),
    h('div', { class: 'seg small' }, ...Object.entries(STATUS).map(([k, v]) =>
      h('button', { class: `seg-btn${s.status === k ? ' on' : ''}`, title: v.desc, onclick: () => { s.status = k; s.since = new Date().toISOString(); saveProfile(); repaint(); } }, v.name))),
    h('div', { class: 'col' },
      h('button', { class: 'btn', onclick: () => openTegnordbok(s.word) }, 'Åpne i Tegnordbok'),
      h('button', { class: 'btn ghost small', onclick: async () => {
        if (!(await confirmDialog(`Fjerne «${s.word}» fra tegnlisten?`, { ok: 'Fjern', danger: true }))) return;
        state.profile.signList = state.profile.signList.filter((x) => x !== s); saveProfile(); repaint();
      } }, 'Fjern')));
}
