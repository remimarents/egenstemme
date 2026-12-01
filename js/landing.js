// Forside og «Om EgenStemme». Felles visning for første skjerm i veiviseren og for voksenmenyen.
import { h, closePanel } from './ui.js';
import { speakBest, stopAll } from './speech.js';
import { attachMinitest } from './minitest.js';
import { markEl, sloganEl, startSloganRotation } from './brand.js';

export const HEADLINE = 'Dette er brukerens stemme.';

let soundOn = false;

function speakHeadline() {
  return speakBest(HEADLINE);
}

// Små strektegnede ikoner til kortene (arver tekstfarge).
const ICONS = {
  hands: '<path d="M7 11V6a2 2 0 0 1 4 0v5M11 10V4a2 2 0 0 1 4 0v6M15 10V6a2 2 0 0 1 4 0v8a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3.4L3 14a2 2 0 0 1 3.4-2.1L7 13"/>',
  unlock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',
  spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  check: '<path d="M4 12.5 9 17.5 20 6.5"/>',
};
const icon = (name) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="lp-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
  return t.content.firstElementChild;
};

function feature(name, title, ...paras) {
  return h('article', { class: 'lp-feature' },
    h('span', { class: 'lp-feature-ico' }, icon(name)),
    h('h3', {}, title),
    ...paras.map((t) => h('p', {}, t)));
}

const fact = (value, label) => h('div', { class: 'lp-fact' }, h('strong', {}, value), h('span', {}, label));

export function landingBody() {
  startSloganRotation();
  return h('div', { class: 'lp' },
    h('header', { class: 'lp-top' },
      h('p', { class: 'landing-brand' }, markEl({ size: 40, animated: true }), 'EgenStemme'),
      h('a', { class: 'lp-toplink', href: 'rapport/egenstemme-rapport.pdf', target: '_blank', rel: 'noopener' }, 'Rapporten (PDF)')),
    h('section', { class: 'lp-hero' },
      h('div', { class: 'lp-hero-text' },
        h('p', { class: 'lp-eyebrow' }, 'Gratis talemaskin for iPad'),
        h('h1', { id: 'landing-title', class: 'landing-title-speak' }, 'Dette er', h('br'), 'brukerens stemme.'),
        h('p', { class: 'landing-lead' }, 'EgenStemme er et gratis talemaskinsystem for iPad. Det er 100 prosent brukerfokusert.'),
        h('p', { class: 'landing-lead' }, 'EgenStemme er ikke et verktøy laget for dataeksperter, eller primært ut fra læreres eller miljøterapeuters behov – og det er derfor de synes det er bedre. Dette er brukerens egen kommunikasjon.'),
        sloganEl('p', 'landing-slogan'),
        h('ul', { class: 'lp-values', 'aria-label': 'Verdier' },
          ...['Brukermedvirkning', 'Samtykke', 'Frihet', 'Uten lisens'].map((v) => h('li', {}, icon('check'), v)))),
      h('figure', { class: 'lp-device' },
        h('img', {
          src: 'img/ipad-egenstemme-1400.webp',
          srcset: 'img/ipad-egenstemme-820.webp 820w, img/ipad-egenstemme-1400.webp 1349w',
          sizes: '(max-width: 900px) 92vw, 52vw',
          width: '1349', height: '1083',
          alt: 'EgenStemme på en iPad Pro: tavla med kjerneord i farger, og setningen «jeg vil drikke» i meldingsstripen.',
          decoding: 'async',
        }))),
    h('section', { class: 'lp-facts', 'aria-label': 'Kort fortalt' },
      fact('0 kr', 'Ingen lisens, ingen abonnement'),
      fact('1 000+', 'ord i 20 kategorier'),
      fact('3 nivåer', 'fra 12 til 48 ord på Hjem'),
      fact('Uten nett', 'tavla virker offline')),
    h('section', { class: 'lp-band' },
      h('h2', { class: 'lp-band-title' }, 'Laget for den som snakker'),
      h('div', { class: 'lp-features' },
        feature('hands', 'Hjelperne blir invitert inn',
          'Foreldre, lærere, miljøterapeuter, spesialpedagoger og andre planleggere blir invitert inn i brukerens app. Der kan de være med å jobbe sammen med brukeren, for eksempel ved å lage dagsplaner.'),
        feature('unlock', 'Forbi den gamle leverandørmodellen',
          'Ingen unødvendige kurs, ingen omfattende installasjoner av proprietær programvare og ingen dyre lisenser hver eneste måned. For en brukergruppe som ofte har lite penger, skal det ikke koste å kunne snakke.'),
        feature('spark', 'Så enkelt at man lærer språket ved å bruke det',
          'Man skal ikke trenge kurs for å snakke. Ordene står på faste plasser, og språket læres naturlig, ved å bruke det selv, hver dag.'))),
    h('section', { class: 'lp-report' },
      h('div', {},
        h('p', { class: 'lp-eyebrow' }, 'Gratis rapport'),
        h('h2', {}, 'Sammenligning av de etablerte talemaskinproduktene i Norge'),
        h('p', {}, '99 kjente svakheter, med kilder, og hvordan EgenStemme løser dem: 69 var allerede løst, 10 er løst nå og 20 er godt på vei.')),
      h('a', { class: 'lp-report-btn', href: 'rapport/egenstemme-rapport.pdf', target: '_blank', rel: 'noopener' }, 'Les rapporten (PDF)')),
    h('section', { class: 'lp-promo' },
      h('img', { src: 'img/promo-mindagsplan.jpg', alt: 'Min Dagsplan: dagsplan på iPad', loading: 'lazy', class: 'lp-promo-img' }),
      h('div', {},
        h('p', { class: 'lp-eyebrow' }, 'Samme familie'),
        h('h2', {}, 'Min Dagsplan'),
        h('p', {}, 'Den visuelle dagsplanen som gir struktur i hverdagen. Lag dagsplaner med piktogrammer, maler, video og norsk tale. Skriv ut planer og remser på papir, eller vis dem på brukerens skjerm eller iPad.'),
        h('a', { class: 'lp-report-btn', href: 'https://mindagsplan.no/', rel: 'noopener' }, 'Gå til Min Dagsplan →'))),
    h('footer', { class: 'lp-footer' },
      markEl({ size: 28 }),
      sloganEl('p', 'lp-footer-slogan')),
  );
}

function bindHeadline(root) {
  const title = root.querySelector('#landing-title');
  if (!title) return;
  title.setAttribute('tabindex', '0');
  title.setAttribute('role', 'button');
  title.setAttribute('aria-label', 'Dette er brukerens stemme. Trykk for å høre igjen.');
  const replay = () => speakHeadline();
  title.addEventListener('click', replay);
  title.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); replay(); }
  });
}

function unlockScreen(onUnlock) {
  startSloganRotation();
  const root = h('div', { class: 'landing landing-unlock', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'landing-unlock-title' },
    h('div', { class: 'landing-unlock-inner' },
      h('p', { class: 'landing-brand' },
        markEl({ size: 40, animated: true }),
        'EgenStemme'),
      h('button', {
        type: 'button',
        class: 'landing-unlock-btn',
        id: 'landing-unlock-title',
        onclick: () => {
          soundOn = true;
          speakHeadline(); // må skje i samme trykk, ellers blokkerer iPad lyden
          root.remove();
          onUnlock();
        },
      },
        h('span', { class: 'landing-unlock-ico', 'aria-hidden': 'true' }, '🔊'),
        h('span', { class: 'landing-unlock-main' }, 'Slå på lyden'),
        h('span', { class: 'landing-unlock-hint' }, 'Sjekk at iPaden ikke står på lydløs, og trykk her.'),
      ),
      sloganEl('p', 'landing-unlock-slogan'),
    ),
  );
  document.body.append(root);
  return root;
}

function mountLanding({ primaryLabel, onPrimary }) {
  const done = () => { stopAll(); root.remove(); onPrimary(); };
  const root = h('div', { class: 'landing', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'landing-title' },
    h('div', { class: 'landing-scroll' }, landingBody()),
    h('div', { class: 'landing-foot' },
      h('button', { class: 'btn primary big landing-cta', type: 'button', onclick: done }, primaryLabel),
    ),
  );
  document.body.append(root);
  bindHeadline(root);
  return root;
}

function withSound(show) {
  if (soundOn) show();
  else unlockScreen(show);
}

/** Overlay som forklarer at demoen ikke kan endres. Lukkes med «Skjønner». */
export function showDemoNotice() {
  const overlay = h('div', { class: 'demo-overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'demo-title' },
    h('div', { class: 'demo-card' },
      h('h2', { id: 'demo-title' }, 'Dette er en demo'),
      h('p', {}, 'Tavlen kan ikke endres i demoen, og stemmene kan ikke endres her.'),
      h('button', { class: 'btn primary big', type: 'button', onclick: () => overlay.remove() }, 'Skjønner')));
  document.body.append(overlay);
  overlay.querySelector('button')?.focus();
}

/** Første skjerm i oppsettveiviseren. Resolves når brukeren trykker «Kom i gang». */
export function showWelcome() {
  return new Promise((resolve) => {
    withSound(() => {
      const root = mountLanding({ primaryLabel: 'Prøv talebrettet', onPrimary: () => { showDemoNotice(); resolve(); } });
      // Bare for besøkende på forsiden, før oppsettet er ferdig. Ikke på tavla eller i «Om EgenStemme».
      attachMinitest({
        landing: root,
        auto: true,
        onStart: () => root.querySelector('.landing-cta')?.click(),
      });
    });
  });
}

/** Samme forside, åpnes fra voksenmenyen. */
export function openAboutEgenStemme() {
  closePanel();
  withSound(() => mountLanding({ primaryLabel: 'Lukk', onPrimary: () => {} }));
}
