// Forside og «Om PrateBoks». Felles visning for første skjerm i veiviseren og for voksenmenyen.
import { h, closePanel } from './ui.js';
import { speakBest, stopAll } from './speech.js';
import { attachMinitest } from './minitest.js';

export const HEADLINE = 'Dette er brukerens stemme.';

let soundOn = false;

function speakHeadline() {
  return speakBest(HEADLINE);
}

function point(title, ...paras) {
  const isVision = title.startsWith('Det burde være gratis');
  return h('section', { class: isVision ? 'landing-point is-vision' : 'landing-point' },
    h('h2', {}, title),
    ...paras.map((t) => h('p', {}, t)));
}

export function landingBody() {
  return h('div', { class: 'landing-hero' },
    h('div', { class: 'landing-intro' },
      h('p', { class: 'landing-brand' },
        h('img', { class: 'landing-mark', src: 'icons/icon-192.png', alt: '', width: '36', height: '36' }),
        'PrateBoks'),
      h('h1', { id: 'landing-title', class: 'landing-title-speak' },
        'Dette er', h('br'), 'brukerens stemme.'),
      h('p', { class: 'landing-lead' }, 'PrateBoks er et gratis talemaskinsystem for iPad. Det er 100 prosent brukerfokusert.'),
      h('p', { class: 'landing-lead' }, 'Dette er ikke et verktøy for miljøterapeuter og lærere. Dette er brukerens egen kommunikasjon.'),
    ),
    h('div', { class: 'landing-points' },
      point('Hjelperne blir invitert inn',
        'Foreldre, lærere, miljøterapeuter, spesialpedagoger og andre planleggere blir invitert inn i brukerens app. Der kan de være med å jobbe sammen med brukeren, for eksempel ved å lage dagsplaner.'),
      point('Forbi den gamle leverandørmodellen',
        'Vi er et langt steg forbi den gammeldagse leverandørmodellen. Designet ser ut som det er flyttet 20 år frem i tid.',
        'Vi har fjernet behovet for unødvendige kurs, omfattende installasjoner av proprietær programvare, og dyre lisenser hver eneste måned. For en brukergruppe som ofte har lite penger, skal det ikke koste å kunne snakke.'),
      point('Det burde være gratis å snakke',
        'Og det burde være så enkelt at man lærer språket naturlig, ved å bruke det selv.'),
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
        'PrateBoks'),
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
      h('a', { class: 'landing-rapport', href: 'rapport/prateboks-rapport.pdf', target: '_blank', rel: 'noopener' }, 'Last ned rapporten (PDF, gratis)'),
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
      // Bare for besøkende på forsiden, før oppsettet er ferdig. Ikke på tavla eller i «Om PrateBoks».
      attachMinitest({
        landing: root,
        auto: true,
        onStart: () => root.querySelector('.landing-cta')?.click(),
      });
    });
  });
}

/** Samme forside, åpnes fra voksenmenyen. */
export function openAboutPrateboks() {
  closePanel();
  withSound(() => mountLanding({ primaryLabel: 'Lukk', onPrimary: () => {} }));
}
