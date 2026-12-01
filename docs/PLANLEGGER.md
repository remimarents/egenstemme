# Planleggerdelen

*Det burde være gratis å snakke.*

EgenStemme er brukerens talemaskin på iPad. Planleggere (foreldre, lærere, miljøterapeuter, spesialpedagoger) har nå en **egen side**, `egenstemme.no/planlegger/`, i stedet for den skjulte inngangen `?planlegger` i talebrettet.

## Hvorfor egen side
- `?planlegger` hoppet over oppsettveiviseren og åpnet voksenmenyen **uten kode** på en ny enhet. Den er fjernet. Gamle lenker (`?planlegger`, `#planlegger`) sendes til planleggerdelen.
- Planleggere jobber ofte fra PC eller telefon, ikke fra brukerens iPad.
- Talebrettet skal bare være brukerens stemme. På iPaden er det bare voksenmenyen igjen (hold 2 sekunder i hjørnet + kode), for raske endringer på stedet.
- Samme mønster som Min Dagsplan: `planlegger.html` for planleggere og `bruker/` for brukerens enhet, koblet sammen med en engangskode.

## Slik virker det
1. Planleggeren åpner `egenstemme.no/planlegger/` og logger inn med **kontoen fra Min Dagsplan** (samme `/api/login`, `/api/me`, `/api/logout` som Konto i voksenmenyen).
2. Planleggeren trykker **Legg til bruker**, skriver inn navnet på brukeren og trykker **Lag QR-kode**. QR-koden inneholder adressen `egenstemme.no/#kode=<kode>` og den unike koden.
3. På brukerens iPad skrur man på kamera-appen og scanner QR-koden. Adressen åpnes, og EgenStemme kobler seg til av seg selv med «Kan redigere». Det er ingen andre valg på iPaden. Nivået kan endres under Voksenmeny → Planleggere.
4. Planleggeren venter på siden og kobler seg til av seg selv så snart iPaden har godtatt koden. Koden gjelder i 100 minutter og kan brukes én gang.
5. Planleggeren ser brukeren under **Mine brukere** og trykker **Åpne tavla**. Tavla åpnes i planleggermodus i hovedappen (`../?hjelper=<rom>`) med full meny: rediger tavla, egne kort, på jobb i dag, tegnliste, innstillinger.
6. iPaden henter endringene neste gang den er på nett med EgenStemme åpen. Forrige oppsett legges alltid i Versjoner først.

## Hvorfor koden er lang, og iPaden pakker nøkkelen
Planleggeren lager engangskoden og viser QR-koden, slik som i Min Dagsplan. Men oppsettet i EgenStemme er **ende-til-ende-kryptert**: nøkkelen finnes bare på brukerens iPad og enhetene den har koblet til. Derfor pakker iPaden nøkkelen inn for koden. Koden er 100 bit (20 tegn), ikke seks sifre som i Min Dagsplan. En seks-sifret kode kan knekkes ved gjetting, og da kunne den innpakkede nøkkelen lekke. Serveren ser aldri nøkkelen. Se [DELING.md](DELING.md).

## Felles innlogging og delte ressurser med Min Dagsplan
- **Hosting:** EgenStemme (egenstemme.no) og Min Dagsplan (mindagsplan.no) ligger på samme Gigahost-VPS, med hvert sitt domene.
- **Kontoer:** fordi de ligger på samme server, kan de dele **én kontodatabase og én konto-backend** direkte: samme PHP-kode og samme SQLite-fil, servert under `/api/` på begge domenene. Ingen synk eller kopi av brukere trengs. Innloggingscookien kan ikke deles mellom to ulike domener, så planleggeren logger inn én gang per domene, men med samme brukernavn og passord. Kontoserveren ligger utenfor dette repoet.
- **Ett domene i stedet?** Vil du ha én innlogging som gjelder begge, må appene ligge under samme domene (for eksempel `mindagsplan.no/egenstemme/`) eller bruke en innloggingsside med videresending (SSO). Det er ikke nødvendig nå.
- **Symboler:** Dagsplan-symbolene og symbolsøket er allerede delt (`symbols/dagsplan/`, `js/symbols.js` bruker samme normalisering som Dagsplans `symbol-search.js`).
- **Kontosider:** `/konto/admin.html` og `/konto/glemt-passord.html` brukes fra både voksenmenyen og planleggerdelen.

## Slå det på
Planleggerdelen og flisen **Planleggere** på iPaden vises først når deling-API-et har en adresse:
- `SHARE_API` i `js/config.js` er satt til `https://egenstemme.no/share-api/`. Legg `server/` ut på VPS-en på den adressen. Svarer den ikke, viser iPaden «Ikke tilgjengelig ennå» under Planleggere og lagrer alt lokalt som før.
- Oppsett av serveren: [DELING.md](DELING.md), avsnittet «Sette opp serveren».

Før det: talebrettet oppfører seg som før, og planleggerdelen viser at kobling ikke er slått på ennå. Innloggingen virker uansett.

## Filer
- `planlegger/index.html`, `planlegger/manifest.webmanifest`: egen side og egen Hjem-skjerm-app.
- `js/planner.js`, `css/planner.css`: innlogging, Mine brukere, koble til ny bruker.
- `js/share.js`: `openAccept()` (iPaden skanner koden), `parseQr()`, «Til planleggeren» i planleggerlinjen.
- `js/sync.js`: `acceptCode()` (iPaden pakker nøkkelen for koden), `waitForAccept()` (planleggeren venter).
- `server/index.php`: `ready` (planleggeren spør om iPaden har godtatt koden). Må legges ut på serveren.
- `js/app.js`, `js/adult.js`: `?planlegger`-snarveien er fjernet.

## Senere (ikke med nå)
1. **Brukere følger kontoen, ikke enheten. (Gjort.)** Koblingene (inkl. romnøkler) lagres på serveren under planleggerens konto, kryptert med en serverhemmelighet (`/var/lib/egenstemme/planner-links.key`). Nettleseren har bare en kopi. **Konsekvens:** serveren kan lese koblingene, og dermed kan den også lese tavla. Det er et valg gjort for at planleggeren kan bruke en annen nettleser uten å koble til på nytt. Endepunktet er `?a=links` i `server/index.php`. Kontoen bekreftes ved å spørre `/api/me` med innloggingscookien.
2. **Serveren sjekker kontoen.** Innloggingen styrer i dag hvem som kommer inn i planleggerdelen. Selve tilgangen til tavla er sikret med engangskoden og krypteringen, ikke av kontoen.
3. **Dagsplaner fra Min Dagsplan på tavla**, med de samme symbolene.
