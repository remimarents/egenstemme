# EgenStemme (pb) – v0.3 prototype

> **Det burde være gratis å snakke.**

Et enkelt norsk talebrett (ASK) for iPad, laget etter `prateboks-spec/PRATEBOKS-SPEC.md` v0.2.
Ren statisk PWA: vanilla JS (ES-moduler), ingen byggesteg. **Arbeidskopien av tm-oppsettet ligger i IndexedDB på iPaden.** Den eneste server-lagringen er den krypterte sikkerhetskopien (serveren ser bare chiffertekst, se under).

## Prøve appen
Live: https://egenstemme.no/ (kopi på GitHub Pages: https://remimarents.github.io/egenstemme/)

Kjøre lokalt (fra denne mappen):
```bash
python3 -m http.server 8765 --bind 127.0.0.1
# åpne http://127.0.0.1:8765/
```
Service worker og WebCrypto krever `localhost` eller HTTPS. Alle stier er relative, så den samme mappen kan også legges ut som `ferdighet.no/pb/`.
Planleggere har en egen side, `planlegger/`, med innlogging fra Min Dagsplan. Se [docs/PLANLEGGER.md](docs/PLANLEGGER.md).

## Hva som er med i v1
- **Oppsettveiviser** første gang: nivå 1/2/3, visningsnavn (valgfritt, kun lokalt), stemme + test, 4-sifret voksenkode (ingen hovedkode), tips om Hjem-skjerm og Guidet tilgang.
- **Tm-modus**: kjerneord på faste plasser med Fitzgerald-farger (kant/fyll/av). Nivå 1 = 4×3 (12), nivå 2 = 6×6 (36), nivå 3 = 8×6 (48). Ord på nivå 2 står på samme rad/kolonne på nivå 3 (testet automatisk).
- **Meldingsstripe** øverst: «Slett siste», «Tøm», stor «Tal». Valg: si ordet + legg i stripen / bare si / bare stripe.
- **Ordforråd v4: ca. 2 770 ord i 20 kategorier** (se «Kategoristruktur» under), med setningsstarter på hver ordside, brødsmulesti i navigasjonen og automatisk tilbake til Hjem etter valgt ord (kan slås av).
- **Mine kort**: egen hovedkategori med Familie, Venner, **Personale**, Favorittaktiviteter, Steder jeg liker og Favoritter og ting. Personalet legger inn **bilde + navn** per kort («＋ Nytt kort» i redigering). Bilder beskjæres til firkant, lagres bare i IndexedDB på iPaden og følger med i den krypterte `.egenstemme`-filen. Slettes et kort, slettes bildet også.
- **Hvem er på jobb i dag?**: personalkort kan hukes av som «på jobb i dag» (voksenmeny → «Hvem er på jobb i dag?», eller i redigering). Brukeren ser da store bilder + navn under Mine kort → Personale. Valget gjelder bare dagens dato og nullstilles av seg selv.
- **Finn ord** (redigering): søker i hele tavla og viser hvor ordet ligger (f.eks. «Hjem › Folk › Yrker og hjelpere»), og hopper dit.
- **Hurtigfraser** (egen knapp) inkl. «Ring etter hjelp!» med valgfri varsellyd, og **225 ferdige fraser i 14 situasjonsmapper** (Morgen, Måltid, Do og stell, Kropp og helse, Følelser, Hjelp og beskjeder, Prate sammen, Lek og fritid, Skole og jobb, Ute og på tur, Butikk og kafé, Kveld og natt, Folk jeg kjenner, Planer og tid).
- **Legg til** (i Rediger tavla, høyre panel): snarveier til personale, familie, venner og favoritter med bilde, «Egen frase» (Mine kort → Mine fraser) og «Eget ord på denne siden».
- **Ordformer**: «Ordform»-knappen i meldingsstripen bøyer siste ord (spise → spiser/spiste/spist, bil → bilen/biler/bilene, stor → stort/store/større/størst). Ca. 5 200 former, hentet fra Norsk ordbank og lest inn med samme stemme.
- **Berøringsvern**: holdetid (0–2000 ms, med fremdriftsstrek), aktiver ved slipp, pause etter valg (ignorer gjentatte trykk), ignorer flere fingre, markering (kontur/fyll/invertert/av), klikklyd, testflate. Ingen sveip/zoom/kontekstmeny.
- **Tale**: Web Speech nb-NO, stemmevalg, hastighet, uttaleordliste («sies som»). Prioritet: eget opptak → uttale → tekst.
- **Voksenmeny**: hold 2 s i det tomme feltet til venstre for Hjem-knappen + kode. 5 feil → 30 s pause.
- **Redigering**: endre tekst (hurtig-legg-til fra ordlisten gir symbol og ordklasse), uttale, ordklasse/farge, symbol (søk i Dagsplan + Mulberry, eget foto), eget lydopptak, skjul/vis (plassen beholdes), slett, flytt (bytt plass), angre/gjør om, redigere mappene.
- **Versjoner**: automatisk øyeblikksbilde etter redigering og før nivåbytte/import (20 siste), med gjenoppretting.
- **Tegn til tale (ansattmodus)**: tegnliste med ord, status Lærer/Kan/Bruker, dato og notat, filter og forslag fra ordlisten. «Åpne i Tegnordbok» kopierer ordet og åpner Statpeds Tegnordbok (bare lenke – ingenting fra Statped lagres).
- **Kryptert sikkerhetskopi** `.egenstemme`: gzip + AES-GCM 256, nøkkel via PBKDF2-SHA256 600 000 iterasjoner. Import med forhåndsvisning; feil passord endrer ingenting. Voksenkoden følger ikke med filen.
- **Om symboler** og **Hjelp og oppsett**.
- **Offline**: service worker cacher appskallet, alle Dagsplan-symbolene og Mulberry-symbolene som brukes i ordlisten.

## Symboler (endret etter Remis beskjed: Dagsplan + Mulberry i stedet for ARASAAC)
| Kilde | Hvor | Lisens/kreditering |
|---|---|---|
| Egne tegnsymboler VIL, FERDIG, MER, HJELP | `img/tegn/` (vises som standard på disse ordene og frasene «Jeg trenger hjelp», «Jeg er ferdig»; kan slås av) | Egne tegninger |
| Dagsplan-symbolene (211 stk) | `symbols/dagsplan/*.webp` (400 px kopi av `dagsplan-ci/symbols`), `data/dagsplan-symbols.json` | Egne illustrasjoner fra Dagsplan |
| Mulberry Symbols 3.6.1 (3 436 SVG) | `vendor/mulberry/EN/` + `LICENSE.txt` | © Steve Lee, CC BY-SA 4.0 |

Ord fra ordlisten har `symbol.src = 'auto'` med både Dagsplan- og Mulberry-valg; Innstillinger → Symboler velger «Dagsplan først» (standard) eller «Mulberry først» uten å flytte knapper.

### Norsk oversettelse av Mulberry
- `data/mulberry/NorwegianSymbolNames.csv` har **samme format som Mulberrys egen finske fil** (`scripts/data/FinnishSymbolNames.csv` i mulberry-symbols-repoet): UTF-8 med BOM, CRLF, semikolon, kolonnene `symbol-id;symbol-en;symbol-nb;category`. Alle 3 436 rader er med; alle 117 kategorier er oversatt; 621 symboler har norsk navn så langt (ordlisten v3).
- `data/mulberry-nb.json` er appens oppslagsfil (filnavn → `{id, nb:[ord], kategori}`), generert fra CSV-en/kurateringen av `prateboks-app-notes/tools/build_symbols.py`.
- Når en ansatt velger et Mulberry-symbol i redigering, lagres knappeteksten som lokalt norsk navn; Innstillinger → Symboler → «Eksporter NorwegianSymbolNames.csv» fletter disse inn i fila. Slik kan oversettelsen vokse og senere sendes til Mulberry-prosjektet.

## Ordforråd v4 (utvidelse)
- `tools/vocab/utvid.py` bygger `data/vocab-nb.json` (v4) fra `data/vocab-nb.v3.json`: nye sider og ord fra `tools/vocab/utvidelse_ord.py`, situasjonsfraser fra `tools/vocab/utvidelse_fraser.py` og ordformer fra Norsk ordbank (bokmål, Språkbanken, CC BY 4.0; lastes ned separat, se `tools/vocab/ordbank.py`). Rettinger av enkeltformer står i `FORMER_RETT` i `utvid.py`.
- Eksisterende tavler (v3) flettes ved start (`mergeV4` i `js/vocab.js`): nye sider og mapper kommer inn, nye ord legges på ledige plasser, og ingenting brukeren har laget eller flyttet, endres. Hjem-siden er uendret. Følelser, Klær, Drikke, Transport og Fest har fått undersider; den gamle siden blir første underside.
- Lyd: `tools/voice/collect.py` → `generate.py` → `finalize.py` (slår sammen delfiler). `--shard k/n` kjøres sekvensielt eller på separate maskiner. Bare én generator kan kjøre per maskin, også på tvers av arbeidskopier og brukere. MLX-budsjettet er 16 GiB og cachegrensen 2 GiB; budsjettet er ikke en hard prosessgrense. Ord og fraser lages før ordformene.

## Kategoristruktur (v3)
- **Hjem**: kolonner venstre→høyre følger Statpeds Peikeprate: spørreord | pronomen | hjelpeverb | handlingsverb | **substantiv (mapper)** | adjektiv/adverb/svar (ikke, mer, ferdig, ja, nei, hjelp) | beskrivelser (stopp, bra, dårlig, stor, liten, vondt) | tid og småord. Mapper på Hjem: Mat, Drikke, Følelser, Kropp og helse, Folk, Alle kategorier. Mine kort har egen knapp ved siden av Fraser (v4).
- **Alle kategorier** (fast 6×5-side, samme sted hver gang): Mine kort, Folk, Følelser, Kropp og helse, Samtale, Flere ord, Mat, Drikke, Klær, Ting hjemme, Steder, Transport, Skole og arbeid, Aktiviteter, Dyr, Natur og vær, Tid, Tall og farger, Fest og høytid, Beskrivelser.
- Kategorier med undersider (Mat → Middag …) viser undermapper; alle ordsider er 6×5 med **setningsstarter øverst til venstre** (f.eks. «Jeg vil ha …»). Ord står i fast, forfatterstyrt rekkefølge (kroppsdeler hode→fot, tall 0→20 osv.) og flyttes aldri av appen.
- Hvert ord finnes ett sted (ett sted å lete).
- Data: `data/vocab-nb.json` (v3). Kilde: `prateboks-app-notes/tools/vocab_tree.py` → `build_vocab3.py` (resolver Dagsplan/Mulberry, lager norsk navnefil og precache-liste). `ord-uten-symbol.json` lister ord som bare vises som tekst.
- Eksisterende tavler (v1) oppgraderes automatisk ved start; den gamle ligger i Versjoner. Egne kort bevares ved senere oppgraderinger.

## Testet (headless Chromium, 1180×820)
`prateboks-app-notes/tools/e2e2.py` (v0.2): rekkefølge på Hjem, motorplanlegging nivå 2→3 uten avvik, navigasjon Mat→Middag→pizza (tale + auto-hjem), Alle kategorier, nytt personalkort med bilde, «på jobb i dag»-liste og -visning, Finn ord, eksport → tøm → import gjenoppretter bilder og «på jobb»-status, oppgradering fra v1-tavle, nivå 3/1, ingen konsollfeil.

Eldre test (v0.1):
`node --check` på alle moduler. Ende-til-ende-skript `prateboks-app-notes/tools/e2e.py`: veiviser, ordtrykk → stripe + tale, mappe og auto-hjem, fraser, hjørne + feil/riktig kode, tegnliste, innstillinger, om symboler, eksport + import (feil og riktig passord), redigering (symbolsøk, skjul, tekst), nivå 3 og 1, reload beholder data, service worker registrert. Ingen konsollfeil. Talesyntesen er erstattet med en logg i testen (den henger nettleseren i containeren). Skjermbilder: `/workspace/prateboks-app-notes/screenshots/`.

## Gjenstår mot spesifikasjonen
- Testing på ekte iPad: Web Speech-stemmer (Nora/Henrik), Hjem-skjerm-lagring, Web Share med fil, lydopptak (MediaRecorder i Safari), berøringsvern [T].
- Brukere som følger planleggerkontoen på tvers av enheter (se docs/PLANLEGGER.md).
- «Flett» ved import (bare «Erstatt alt» nå); påminnelse om sikkerhetskopi vises bare i voksenmenyen.
- Ordlisten og plasseringene må valideres av logoped/Statped. Om lag en tredjedel av ordene (konkrete substantiv som kjøkken, telt, innsjø, men også abstrakte ord som igjen, takk) finnes verken i Dagsplan eller Mulberry 3.6.1 og vises som tekst. Se `ord-uten-symbol.json`; kandidater for nye Dagsplan-symboler, norsk Mulberry-arbeid eller eget bilde.
- v2-punkter: ordsøk med sti, vokabularfilter, modellmodus/tellere, tastatur/prediksjon, Dagsplan-kobling, «Mine tegn»-PDF, tegn-merke på knapper, egne tegn-foto/-video.
- Trykkflate-utvidelse, «koble flere trykk», egen flytteadvarsel på tvers av sider og opprydding av ubrukte foto/opptak i IndexedDB.
- ARASAAC er tatt ut av v1 (kan legges til igjen som valgfri kilde).

## Filer
```
index.html  manifest.webmanifest  sw.js  precache-symbols.js (generert)
css/app.css
js/app.js (tm-modus)  adult.js (meny, veiviser, innstillinger, backup, versjoner, om, hjelp)
js/editor.js  signs.js  board-view.js  touch-guard.js  speech.js  symbols.js
js/vocab.js  state.js  store.js (IndexedDB)  backup.js (WebCrypto)  lock.js  recorder.js  ui.js
data/vocab-nb.json  dagsplan-symbols.json  mulberry-nb.json  mulberry/NorwegianSymbolNames.csv
img/tegn/{vil,ferdig,mer,hjelp}.jpg  icons/  symbols/dagsplan/  vendor/mulberry/
```

## Deling med QR-tilgang og kryptert sikkerhetskopi
Brukerens iPad har arbeidskopien. **Kryptert sikkerhetskopi står på som standard** og er med vilje bygd slik: oppsettet krypteres på enheten (AES-GCM 256) før det sendes, serveren lagrer bare uleselig chiffertekst og en tilfeldig rom-id, og nøkkelen finnes bare på enhetene som har fått QR-koden. Hjelpere (foreldre, lærere, miljøterapeuter) kobles til fra brukerens iPad med en engangs QR-kode eller engangskode (10 minutter, én gang) og får *Kan se* eller *Kan redigere*. *Fjern tilgang* bytter nøkkel.

- Brukerveiledning, sikkerhetsdesign og oppsett av serveren: [docs/DELING.md](docs/DELING.md)
- Server (PHP 8.3 + SQLite, én fil): [server/index.php](server/index.php)
- Klient: `js/sync.js` (synk), `js/share-crypto.js` (kryptering), `js/share.js` (skjermer), `js/config.js` (API-adresse)
- Inntil serveren er satt opp, viser appen «Ikke tilgjengelig ennå» og lagrer alt på iPaden som før.
- Tredjepart: `vendor/qrcode` (qrcode-generator, MIT), `vendor/jsqr` (jsQR, Apache-2.0).

---

*Det burde være gratis å snakke.*
