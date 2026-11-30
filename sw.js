// EgenStemme service worker: appskall + symbolfiler i cache (virker uten nett). Ingen tm-data passerer her.
importScripts('precache-symbols.js'); // self.PB_SYMBOLS: Dagsplan-symboler + Mulberry-symboler i ordlisten
const VERSION = 'es-v0.9.0';
const SHELL = `${VERSION}-shell`;
const SYMBOLS = 'pb-symbols-v1';
const ASSETS = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css', 'css/landing.css', 'css/minitest.css', 'precache-symbols.js',
  'js/app.js', 'js/config.js', 'js/share.js', 'js/share-crypto.js', 'js/sync.js', 'css/share.css', 'vendor/qrcode/qrcode.mjs', 'js/adult.js', 'js/landing.js', 'js/minitest.js', 'js/minitest-sporsmal.js', 'js/backup.js', 'js/board-view.js', 'js/cards.js', 'js/editor.js', 'js/find.js', 'js/nav-soknad.js', 'js/lock.js', 'js/recorder.js',
  'planlegger/', 'planlegger/index.html', 'planlegger/manifest.webmanifest', 'js/planner.js', 'css/planner.css',
  'js/account.js', 'js/voice.js', 'js/brand.js', 'js/signs.js', 'js/speech.js', 'js/state.js', 'js/store.js', 'js/symbols.js', 'js/touch-guard.js', 'js/ui.js', 'js/vocab.js', 'js/forms.js',
  'data/vocab-nb.json', 'data/dagsplan-symbols.json', 'data/mulberry-nb.json', 'data/mulberry/NorwegianSymbolNames.csv',
  'img/tegn/vil.jpg', 'img/tegn/ferdig.jpg', 'img/tegn/mer.jpg', 'img/tegn/hjelp.jpg',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png', 'icons/favicon.svg', 'icons/favicon-32.png', 'img/ipad-egenstemme-1400.webp', 'img/ipad-egenstemme-820.webp',
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await (await caches.open(SHELL)).addAll(ASSETS);
    const sym = await caches.open(SYMBOLS);
    // Symboler hentes enkeltvis; én feil skal ikke stoppe installasjonen
    await Promise.allSettled((self.PB_SYMBOLS || []).map(async (u) => { if (!(await sym.match(u))) await sym.add(u); }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== SYMBOLS && !k.startsWith('es-voice-')).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/api/')) return; // konto- og deling-API: aldri cache
  if (url.pathname.startsWith('/konto/')) return; // kontosider (admin, passord) hentes alltid fra serveren
  if (url.pathname.includes('/voice/') && url.pathname.endsWith('.mp3')) {
    // Innleste ord: filnavnet er innholdets hash, så cachen kan beholdes på tvers av versjoner.
    e.respondWith(caches.open('es-voice-remi-v1').then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  const isSymbol = url.pathname.includes('/vendor/mulberry/') || url.pathname.includes('/symbols/dagsplan/');
  if (isSymbol) {
    // Cache-first; Mulberry-symboler som velges i redigering legges til ved første visning
    e.respondWith(caches.open(SYMBOLS).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) caches.open(SHELL).then((c) => c.put(e.request, res.clone()));
    return res;
  }).catch(() => caches.match(url.pathname.includes('/planlegger/') ? 'planlegger/index.html' : 'index.html'))));
});
