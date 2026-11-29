// Egne kort (Mine kort): nytt kort med foto + navn, og «Hvem er på jobb i dag?».
// Alt lagres lokalt (IndexedDB) og følger med i den krypterte sikkerhetskopien. Ingenting sendes til noen server.
import { state, saveBoard, render } from './state.js';
import { h, openPanel, closePanel, toast } from './ui.js';
import { downscaleSquare, symbolUrl } from './symbols.js';
import { dutyPeople, todayISO, CARD_NOUN } from './vocab.js';

// Dialog: navn + foto. Returnerer { name, blob|null } eller null (avbrutt). Ingenting lagres før «Lagre».
export function openCardDialog(pageId, { title = 'Nytt kort', preset = {} } = {}) {
  return new Promise((resolve) => {
    let blob = null; let done = false;
    const noun = CARD_NOUN[pageId] || 'kort';
    const preview = h('div', { class: 'card-preview' }, h('span', { class: 'muted' }, 'Ingen bilde ennå'));
    const nameIn = h('input', { class: 'input', placeholder: `Navn på ${noun}`, value: preset.name || '', 'aria-label': 'Navn', autocomplete: 'off', autocapitalize: 'words' });
    const save = h('button', { class: 'btn primary', disabled: true }, 'Lagre kort');
    const fileIn = h('input', { type: 'file', accept: 'image/*', class: 'hidden-file', onchange: async (e) => {
      const f = e.target.files?.[0]; if (!f) return;
      try {
        blob = await downscaleSquare(f);
        preview.replaceChildren(h('img', { src: URL.createObjectURL(blob), alt: '' }));
      } catch { toast('Kunne ikke lese bildet. Prøv et annet.'); }
    } });
    const check = () => { save.disabled = !nameIn.value.trim(); };
    nameIn.addEventListener('input', check); check();
    const finish = (v) => { if (done) return; done = true; closePanel(); resolve(v); };
    save.addEventListener('click', () => finish({ name: nameIn.value.trim(), blob }));
    const body = h('div', { class: 'card-form' },
      preview,
      h('div', { class: 'col' },
        h('label', { class: 'field' }, h('span', { class: 'field-label' }, 'Navn'), nameIn),
        h('div', { class: 'row wrap' }, h('button', { class: 'btn', onclick: () => fileIn.click() }, '📷 Ta bilde / velg bilde'), fileIn),
        h('small', { class: 'muted' }, 'Bildet beskjæres til en firkant og lagres bare på denne iPaden (og i den krypterte sikkerhetskopien). Be om lov før du tar bilde av en person.'),
        h('div', { class: 'row end' }, h('button', { class: 'btn ghost', onclick: () => finish(null) }, 'Avbryt'), save)));
    openPanel(title, body, { onClose: () => { if (!done) { done = true; resolve(null); } } });
    setTimeout(() => nameIn.focus(), 50);
  });
}

// Voksenvisning: huk av hvem som er på jobb i dag (gjelder bare i dag; nullstilles av seg selv ved midnatt).
export function openDutyList() {
  const draw = () => {
    const people = dutyPeople(state.board);
    const today = todayISO();
    const rows = people.map((c) => {
      const on = c.onDutyDate === today;
      const img = h('img', { alt: '' });
      symbolUrl(c, state.profile).then((u) => { if (u) img.src = u; else img.replaceWith(h('span', { class: 'duty-noimg' }, '👤')); });
      return h('button', { class: `duty-row${on ? ' on' : ''}`, type: 'button', 'aria-pressed': String(on), onclick: async () => {
        if (on) delete c.onDutyDate; else c.onDutyDate = today;
        await saveBoard(); draw();
      } }, img, h('strong', {}, c.label), h('span', { class: 'duty-state' }, on ? '✓ På jobb i dag' : 'Ikke på jobb'));
    });
    const nOn = people.filter((c) => c.onDutyDate === today).length;
    const body = h('div', { class: 'duty' },
      h('p', { class: 'muted' }, 'Trykk på navnet for å legge til eller fjerne. Valget gjelder bare i dag. Brukeren ser bildene under Mine kort → Personale → «Hvem er på jobb i dag?».'),
      people.length ? h('div', { class: 'duty-list' }, ...rows)
        : h('div', { class: 'empty-note' }, 'Ingen personale-kort ennå. Gå til «Rediger tavla» → Mine kort → Personale og trykk «＋ Nytt kort» for å legge inn bilde og navn.'),
      h('div', { class: 'row wrap' },
        h('button', { class: 'btn primary', disabled: !people.length, onclick: () => { closePanel(); state.mode = 'tm'; state.pageStack = ['home', 'minekort', 'mk-personale', 'pajobb']; render(); } }, `Vis for bruker (${nOn})`),
        h('button', { class: 'btn ghost', disabled: !nOn, onclick: async () => { people.forEach((c) => delete c.onDutyDate); await saveBoard(); draw(); } }, 'Fjern alle')));
    openPanel('Hvem er på jobb i dag?', body);
  };
  draw();
}
