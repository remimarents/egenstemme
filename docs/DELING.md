# Deling med QR-tilgang og kryptert sikkerhetskopi

*Det burde være gratis å snakke.*

## Kort fortalt
- Arbeidskopien av oppsettet (tavle, dagsplaner, egne kort og bilder, tegnliste, innstillinger) ligger på **brukerens egen iPad**.
- **Kryptert sikkerhetskopi står på som standard.** Oppsettet krypteres på iPaden og legges på serveren som uleselig chiffertekst.
- Personalet gir en hjelper-enhet (PC, iPad, telefon) tilgang med en **engangs QR-kode eller engangskode** fra brukerens iPad. Hjelperen kan da jobbe med oppsettet, også når brukerens iPad er av. iPaden henter endringene neste gang den er på nett med EgenStemme åpen.
- Rettigheter per hjelper-enhet: **Kan se**, **Kan redigere** (standard) og **Fjern tilgang**.

## Dette er designet slik med vilje – og det er trygt og kryptert
Løsningen er bevisst bygd slik at serveren aldri kan lese noe om brukeren:

1. **Ende-til-ende-kryptering.** Alt krypteres på enheten med AES-GCM 256 (WebCrypto) før det sendes. Serveren dekrypterer aldri.
2. **Serveren ser bare chiffertekst.** Den lagrer en tilfeldig rom-id, et versjonsnummer, et nøkkelnummer, chiffertekst, innpakkede nøkler (også kryptert) og hasher av engangskoder og tokens. Ingen navn, ingen tavle, ingen bilder, ingen kontoer.
3. **Nøkkelen finnes bare på enhetene.** Engangskoden i QR-koden (20 tegn, 100 bit) brukes til å avlede hjelperens nøkkel. Koden står i `#`-delen av lenken, som nettleseren aldri sender til serveren. Serveren får bare en hash av koden.
4. **Engangs og kortlivet.** Koden gjelder i 100 minutter og kan brukes én gang.
5. **Fjern tilgang bytter nøkkel.** Når en hjelper fjernes, lager iPaden en ny nøkkel, krypterer oppsettet på nytt og pakker nøkkelen inn bare for dem som fortsatt har tilgang. Den fjernede enheten kan ikke lese nye kopier, og serveren avviser den.
6. **Rettigheter håndheves på serveren.** Serveren nekter «Kan se»-enheter å lagre endringer. Den kjenner bare rollen, ikke innholdet.

Personalet kobler til på brukerens iPad etter muntlig beskjed fra vergen. Appen har ingen egne samtykkesteg.

## Slik bruker du det
Hjelpere kalles nå **planleggere** og har en egen side: `planlegger/`. Se [PLANLEGGER.md](PLANLEGGER.md).

**På planleggerens enhet** (`egenstemme.no/planlegger/`): logg inn med kontoen fra Min Dagsplan, trykk **Legg til bruker**, skriv inn navnet og trykk **Lag QR-kode**. Hold siden åpen til iPaden er koblet til.

**På brukerens iPad:** åpne kamera-appen og scann QR-koden. Adressen `egenstemme.no/#kode=…` åpnes i Safari. Trykk Del → «Legg til på Hjem-skjerm» og åpne EgenStemme derfra. Da kobler planleggeren seg til. Koden ligger i adressen helt til siden er lagt til på Hjem-skjermen. Safari og Hjem-skjerm-appen har separat lagring, så tavla og oppsettet må ligge i Hjem-skjerm-appen.

**Endre eller fjerne tilgang:** Voksenmeny → Planleggere → velg *Kan se* / *Kan redigere*, eller **Fjern tilgang**.

**Slå av sikkerhetskopi:** Voksenmeny → Planleggere → Kryptert sikkerhetskopi → *Av*. Kopien på serveren slettes, og hjelpere mister tilgangen.

## Sammenslåing (når flere endrer)
Oppsettet deles opp i biter: hver side på tavla, hver innstilling og hvert bilde. Endrer bare én enhet en bit, brukes den endringen. Endrer to enheter samme bit før de har synket, beholder enheten som synker sist sin egen versjon. På brukerens iPad legges forrige oppsett alltid i **Versjoner** før endringer fra hjelpere tas inn.

## Sette opp serveren på VPS-en (Remi)
EgenStemme og Min Dagsplan ligger på samme Gigahost-VPS, med hvert sitt domene. Anbefalt adresse for deling-API-et er `https://egenstemme.no/share-api/` (samme domene som appen, så ingen CORS trengs). Stegene under bruker den gamle eksempeladressen på ferdighet.no; bytt den ut med egenstemme.no.
API-et er én PHP-fil uten avhengigheter: `server/index.php` (PHP 8.3, PDO SQLite). Det rører ikke Dagsplan.

1. Kopier mappen `server/` til webserveren som `…/pb/api/`, slik at `https://ferdighet.no/pb/api/index.php` finnes.
2. Lag en mappe for databasen **utenfor webroten**, f.eks. `/var/lib/egenstemme/`, og gi PHP-brukeren skrivetilgang (`chown www-data /var/lib/egenstemme && chmod 700 /var/lib/egenstemme`).
3. Kopier `server/config.example.php` til `server/config.php` på serveren og sett:
   - `'db' => '/var/lib/egenstemme/egenstemme-share.sqlite'`
   - `'origins' => 'https://remimarents.github.io'` (nettsteder som får bruke API-et; samme domene er alltid tillatt)
4. Sørg for at PHP tillater store forespørsler (kopier med bilder): `post_max_size = 32M` og `memory_limit = 256M`. `server/.user.ini` (PHP-FPM) og `server/.htaccess` (Apache mod_php) gjør dette der det støttes. På nginx: `client_max_body_size 32m;`.
5. Sjekk: `https://ferdighet.no/pb/api/?a=health` skal svare `{"ok":true,"service":"egenstemme-share","version":1}`.
6. Fortell appen hvor API-et er:
   - Ligger appen også på `ferdighet.no/pb/`, finner den API-et automatisk (`/pb/api/`).
   - Kjøres appen fra GitHub Pages, sett `export const SHARE_API = 'https://ferdighet.no/pb/api/';` i `js/config.js`, commit og push.
7. Åpne EgenStemme på brukerens iPad → Voksenmeny → Tilgang. Statusen skal vise «Oppdatert …».

Nginx: blokker nedlasting av `config.php` og databasefiler hvis databasen likevel ligger i webroten (`location ~ \.(sqlite|db)$ { deny all; }`).

Inntil serveren er satt opp, viser appen «Ikke tilgjengelig ennå» og fortsetter å lagre alt på iPaden som før.

## Begrensninger
- iPaden får hjelperens endringer først når den er på nett med EgenStemme åpen (Safari/hjemskjerm-apper kjører ikke i bakgrunnen).
- Hvis sikkerhetskopien slås av, kan hjelpere ikke jobbe med oppsettet.
- På iPhone/iPad er Safari og en app lagt til på Hjem-skjermen to separate lagre. En hjelper som kobler til i Safari og senere legger appen til Hjem-skjermen, må koble til på nytt med ny kode.
- Mister brukerens iPad både data og nøkkel (f.eks. «Slett alt»), kan ikke serveren gjenopprette noe – det er nettopp fordi den ikke har nøkkelen. Bruk også .egenstemme-filen (Sikkerhetskopi) innimellom.

---

*Det burde være gratis å snakke.*
