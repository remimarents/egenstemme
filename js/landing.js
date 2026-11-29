// Forside og «Om EgenStemme». Felles visning for første skjerm i veiviseren og for voksenmenyen.
import { h, closePanel } from './ui.js';
import { speakBest, stopAll } from './speech.js';
import { attachMinitest } from './minitest.js';
import { SLOGAN } from './config.js';

export const HEADLINE = 'Dette er brukerens stemme.';

let soundOn = false;

function speakHeadline() {
  return speakBest(HEADLINE);
}

function point(title, ...paras) {
  return h('section', { class: 'landing-point' },
    h('h2', {}, title),
    ...paras.map((t) => h('p', {}, t)));
}

export function landingBody() {
  return h('div', { class: 'landing-hero' },
    h('div', { class: 'landing-intro' },
      h('p', { class: 'landing-brand' },
        h('img', { class: 'landing-mark', src: 'icons/icon-192.png', alt: '', width: '36', height: '36' }),
        'EgenStemme'),
      h('h1', { id: 'landing-title', class: 'landing-title-speak' },
        'Dette er', h('br'), 'brukerens stemme.'),
      h('p', { class: 'landing-lead' }, 'EgenStemme er et gratis talemaskinsystem for iPad. Det er 100 prosent brukerfokusert.'),
      h('p', { class: 'landing-lead' }, 'Dette er ikke et verktøy for miljøterapeuter og lærere. Dette er brukerens egen kommunikasjon.'),
      h('p', { class: 'landing-slogan' }, SLOGAN),
    ),
    h('div', { class: 'landing-points' },
      point('Hjelperne blir invitert inn',
        'Foreldre, lærere, miljøterapeuter, spesialpedagoger og andre planleggere blir invitert inn i brukerens app. Der kan de være med å jobbe sammen med brukeren, for eksempel ved å lage dagsplaner.'),
      point('Forbi den gamle leverandørmodellen',
        'Vi er et langt steg forbi den gammeldagse leverandørmodellen. Designet ser ut som det er flyttet 20 år frem i tid.',
        'Vi har fjernet behovet for unødvendige kurs, omfattende installasjoner av proprietær programvare, og dyre lisenser hver eneste måned. For en brukergruppe som ofte har lite penger, skal det ikke koste å kunne snakke.'),
      point('Så enkelt at man lærer språket ved å bruke det',
        'Man skal ikke trenge kurs for å snakke. Språket læres naturlig, ved å bruke det selv, hver dag.'),
    ),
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
  const root = h('div', { class: 'landing landing-unlock', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'landing-unlock-title' },
    h('div', { class: 'landing-unlock-inner' },
      h('p', { class: 'landing-brand' },
        h('img', { class: 'landing-mark', src: 'icons/icon-192.png', alt: '', width: '36', height: '36' }),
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
      h('p', { class: 'landing-unlock-slogan' }, SLOGAN),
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
      h('a', { class: 'landing-rapport', href: 'rapport/egenstemme-rapport.pdf', target: '_blank', rel: 'noopener' }, 'Last ned rapporten (PDF, gratis)'),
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

/** Første skjerm i oppsettveiviseren. Resolves når brukeren trykker «Kom i gang». */
export function showWelcome() {
  return new Promise((resolve) => {
    withSound(() => {
      const root = mountLanding({ primaryLabel: 'Kom i gang', onPrimary: resolve });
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
