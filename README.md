# PrateBoks (pb) – v0.1 prototype

Et enkelt norsk talebrett (ASK) for iPad, laget etter `prateboks-spec/PRATEBOKS-SPEC.md` v0.2.
Ren statisk PWA: vanilla JS (ES-moduler), ingen byggesteg, ingen server-lagring. **Alt tm-oppsett ligger i IndexedDB på iPaden.**

## Prøve appen
Live på GitHub Pages: https://remimarents.github.io/prateboks/

Kjøre lokalt (fra denne mappen):
```bash
python3 -m http.server 8765 --bind 127.0.0.1
# åpne http://127.0.0.1:8765/
```
Service worker og WebCrypto krever `localhost` eller HTTPS. Alle stier er relative, så den samme mappen kan også legges ut som `ferdighet.no/pb/`.
Felles innlogging med Dagsplan er **ikke** koblet på i v1.

## Hva som er med i v1
- **Oppsettveiviser** første gang: nivå 1/2/3, visningsnavn (valgfritt, kun lokalt), stemme + test, 4-sifret voksenkode (ingen hovedkode), tips om Hjem-skjerm og Guidet tilgang.
- **Tm-modus**: kjerneord på faste plasser med Fitzgerald-farger (kant/fyll/av). Nivå 1 = 3×4, nivå 2 = 5×6, nivå 3 = 6×8. Ord på nivå 2 står på samme rad/kolonne på nivå 3.
- **Meldingsstripe** øverst: «Slett siste», «Tøm», stor «Tal». Valg: si ordet + legg i stripen / bare si / bare stripe.
- **Seks temamapper** (Mat, Drikke, Følelser, Kropp og helse, Steder og folk, Aktiviteter) med setningsstarter, og automatisk tilbake til Hjem etter valgt ord (kan slås av).
- **Hurtigfraser** (egen knapp) inkl. «Ring etter hjelp!» med valgfri varsellyd.
- **Berøringsvern**: holdetid (0–2000 ms, med fremdriftsstrek), aktiver ved slipp, pause etter valg (ignorer gjentatte trykk), ignorer flere fingre, markering (kontur/fyll/invertert/av), klikklyd, testflate. Ingen sveip/zoom/kontekstmeny.
- **Tale**: Web Speech nb-NO, stemmevalg, hastighet, uttaleordliste («sies som»). Prioritet: eget opptak → uttale → tekst.
- **Voksenmeny**: hold 2 s i det tomme feltet til venstre for Hjem-knappen + kode. 5 feil → 30 s pause.
- **Redigering**: endre tekst (hurtig-legg-til fra ordlisten gir symbol og ordklasse), uttale, ordklasse/farge, symbol (søk i Dagsplan + Mulberry, eget foto), eget lydopptak, skjul/vis (plassen beholdes), slett, flytt (bytt plass), angre/gjør om, redigere mappene.
- **Versjoner**: automatisk øyeblikksbilde etter redigering og før nivåbytte/import (20 siste), med gjenoppretting.
- **Tegn til tale (ansattmodus)**: tegnliste med ord, status Lærer/Kan/Bruker, dato og notat, filter og forslag fra ordlisten. «Åpne i Tegnordbok» kopierer ordet og åpner Statpeds Tegnordbok (bare lenke – ingenting fra Statped lagres).
- **Kryptert sikkerhetskopi** `.prateboks`: gzip + AES-GCM 256, nøkkel via PBKDF2-SHA256 600 000 iterasjoner. Import med forhåndsvisning; feil passord endrer ingenting. Voksenkoden følger ikke med filen.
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
- `data/mulberry/NorwegianSymbolNames.csv` har **samme format som Mulberrys egen finske fil** (`scripts/data/FinnishSymbolNames.csv` i mulberry-symbols-repoet): UTF-8 med BOM, CRLF, semikolon, kolonnene `symbol-id;symbol-en;symbol-nb;category`. Alle 3 436 rader er med; alle 117 kategorier er oversatt; 116 symboler har norsk navn så langt (kjerneord og mappeord).
- `data/mulberry-nb.json` er appens oppslagsfil (filnavn → `{id, nb:[ord], kategori}`), generert fra CSV-en/kurateringen av `prateboks-app-notes/tools/build_symbols.py`.
- Når en ansatt velger et Mulberry-symbol i redigering, lagres knappeteksten som lokalt norsk navn; Innstillinger → Symboler → «Eksporter NorwegianSymbolNames.csv» fletter disse inn i fila. Slik kan oversettelsen vokse og senere sendes til Mulberry-prosjektet.

## Testet (headless Chromium, 1180×820)
`node --check` på alle moduler. Ende-til-ende-skript `prateboks-app-notes/tools/e2e.py`: veiviser, ordtrykk → stripe + tale, mappe og auto-hjem, fraser, hjørne + feil/riktig kode, tegnliste, innstillinger, om symboler, eksport + import (feil og riktig passord), redigering (symbolsøk, skjul, tekst), nivå 3 og 1, reload beholder data, service worker registrert. Ingen konsollfeil. Talesyntesen er erstattet med en logg i testen (den henger nettleseren i containeren). Skjermbilder: `/workspace/prateboks-app-notes/screenshots/`.

## Gjenstår mot spesifikasjonen
- Testing på ekte iPad: Web Speech-stemmer (Nora/Henrik), Hjem-skjerm-lagring, Web Share med fil, lydopptak (MediaRecorder i Safari), berøringsvern [T].
- Felles innlogging med Dagsplan og utlegging på ferdighet.no/pb.
- «Flett» ved import (bare «Erstatt alt» nå); påminnelse om sikkerhetskopi vises bare i voksenmenyen.
- Ordlisten og plasseringene må valideres av logoped/Statped. 13 ord mangler symbol i begge kilder og vises som tekst (ja, noen, de, trenger, etterpå, igjen, med, kjeder meg, svimmel, kjøkken, «Jeg forstår ikke», «Si det igjen», «Takk») – kandidater for nye Dagsplan-symboler. Nivå 3 har bare 48 ruter (spesifikasjonens fulle nivå 3-liste er større; resten ligger i mappene).
- v2-punkter: ordformer, ordsøk med sti, vokabularfilter, modellmodus/tellere, tastatur/prediksjon, Dagsplan-kobling, «Mine tegn»-PDF, tegn-merke på knapper, egne tegn-foto/-video.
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
