// «Lag NAV-søknad»: ferdig utkast til søknadstekst om digitalt kommunikasjonshjelpemiddel.
// Teksten lages her på iPaden fra tavla og lagres ikke noe sted. Fagpersonen fyller ut feltene i [klammer].
import { state } from './state.js';
import { h, openPanel, toast } from './ui.js';
import { LEVELS } from './vocab.js';

function facts() {
  const pages = Object.values(state.board.pages || {});
  const words = new Set();
  let ownCards = 0;
  for (const p of pages) for (const c of p.cells || []) {
    if (!c || c.hidden || c.action?.type === 'folder') continue;
    if (c.label) words.add(String(c.label).toLowerCase());
    if (p.kind === 'cards') ownCards++;
  }
  const cats = pages.filter((p) => p.kind === 'category' || p.kind === 'words').length;
  const signs = (state.profile.signList || []).length;
  return { words: words.size, cats, ownCards, signs, level: LEVELS[state.board.level]?.name || `nivå ${state.board.level}` };
}

export function buildText() {
  const f = facts();
  const navn = state.profile.displayName || '[navn]';
  return [
    'Søknad om digitalt kommunikasjonshjelpemiddel (talemaskin)',
    '',
    `Gjelder: ${navn}, fødselsnummer [fødselsnummer]`,
    'Søker / fagperson: [navn, stilling, kommune, telefon]',
    '',
    '1. Behov',
    `${navn} har varige språk- og kommunikasjonsvansker som varer over to år, og har behov for alternativ og supplerende kommunikasjon (ASK) for å kunne uttrykke seg i hverdagen. [Kort beskrivelse av funksjon og hvorfor tale ikke dekker behovet. Legg ved sakkyndig vurdering, logopednotat eller epikrise.]`,
    '',
    '2. Hva er prøvd',
    `${navn} bruker i dag EgenStemme, en gratis talemaskin-app på iPad, med oppsettet «${f.level}». Tavla har ${f.words} ord fordelt på ${f.cats} kategorier/temasider${f.ownCards ? `, og ${f.ownCards} egne kort med bilder av familie, personale og steder` : ''}${f.signs ? `. Tegnlisten har ${f.signs} tegn til tale` : ''}.`,
    '[Beskriv hvordan og hvor ofte appen brukes, hva som fungerer, og hva som ikke dekker behovet – for eksempel behov for egen, robust enhet, større skjerm, bedre høyttaler eller annen betjening. Nevn også papirbaserte løsninger som er prøvd.]',
    '',
    '3. Kompetanse i støttemiljøet',
    '[Beskriv pedagogisk, digital og teknisk kompetanse hos personale og nærpersoner. EgenStemme brukes allerede av støttemiljøet, som legger inn egne kort og modellerer ord i hverdagen.]',
    '',
    '4. Ansvar for opplæring og oppfølging',
    '[Navn og rolle på den som har tatt på seg ansvaret for opplæring og oppfølging.]',
    '',
    'Vedlegg: [sakkyndig vurdering / logopednotat / epikrise, eventuelt IOP]',
    '',
    'Søknaden sendes Nav hjelpemiddelsentral, gjerne via kommunens hjelpemiddelformidler. Se nav.no/digitale-kommunikasjonshjelpemidler.',
  ].join('\n');
}

export function openNavSoknad() {
  const ta = h('textarea', { class: 'input nav-text', rows: 22, spellcheck: 'true' });
  ta.value = buildText();
  const copy = async () => {
    try { await navigator.clipboard.writeText(ta.value); toast('Teksten er kopiert. Lim den inn i søknadsskjemaet.'); }
    catch { ta.select(); toast('Marker teksten og kopier den.'); }
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) { toast('Kunne ikke åpne utskrift. Bruk «Kopier».'); return; }
    w.document.title = 'Søknad om talemaskin';
    const pre = w.document.createElement('pre');
    pre.style.cssText = 'white-space:pre-wrap;font:15px/1.5 -apple-system,Helvetica,Arial,sans-serif;margin:2cm';
    pre.textContent = ta.value;
    w.document.body.append(pre);
    w.print();
  };
  openPanel('Lag NAV-søknad', h('div', {},
    h('p', {}, 'Et ferdig utkast laget fra tavla. Fyll ut det som står i [klammer], og kopier eller skriv ut. Teksten lagres ikke og sendes ingen steder.'),
    ta,
    h('div', { class: 'row' },
      h('button', { class: 'btn primary', onclick: copy }, 'Kopier'),
      h('button', { class: 'btn', onclick: print }, 'Skriv ut'))));
}
