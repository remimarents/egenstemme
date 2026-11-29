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
2. På brukerens iPad: Voksenmeny → **Planleggere** → **Koble til planlegger** → velg *Kan redigere* eller *Kan se* → **Lag engangskode**.
3. Planleggeren skanner QR-koden. Den inneholder engangskoden, så ingen trenger å taste den: planleggerdelen åpnes, ber om innlogging hvis nødvendig og kobler til av seg selv. På PC uten kamera kan koden skrives inn. Koden gjelder i 10 minutter og kan brukes én gang.
4. Planleggeren ser brukeren under **Mine brukere** og trykker **Åpne tavla**. Tavla åpnes i planleggermodus i hovedappen (`../?hjelper=<rom>`) med full meny: rediger tavla, egne kort, på jobb i dag, tegnliste, innstillinger.
5. iPaden henter endringene neste gang den er på nett med EgenStemme åpen. Forrige oppsett legges alltid i Versjoner først.

## Hvorfor iPaden lager koden (og ikke planleggeren, som i Min Dagsplan)
I Min Dagsplan lager planleggeren koden, og brukerens enhet skriver den inn. Der eier serveren innholdet. I EgenStemme er oppsettet **ende-til-ende-kryptert**: nøkkelen finnes bare på brukerens iPad og enhetene den har koblet til. Derfor må iPaden lage koden, slik at nøkkelen kan pakkes inn for planleggeren uten å passere serveren. Se [DELING.md](DELING.md).

## Felles innlogging og delte ressurser med Min Dagsplan
- **Kontoer:** én felles kontodatabase. egenstemme.no og ferdighet.no er ulike nettsteder, så cookien kan ikke deles. Hvert domene har sitt eget konto-API mot samme database (`/api/` på egenstemme.no). Kontoserveren ligger utenfor dette repoet.
- **Symboler:** Dagsplan-symbolene og symbolsøket er allerede delt (`symbols/dagsplan/`, `js/symbols.js` bruker samme normalisering som Dagsplans `symbol-search.js`).
- **Kontosider:** `/konto/admin.html` og `/konto/glemt-passord.html` brukes fra både voksenmenyen og planleggerdelen.

## Slå det på
Planleggerdelen og flisen **Planleggere** på iPaden vises først når deling-API-et har en adresse:
- Sett `SHARE_API` i `js/config.js` (f.eks. `'https://egenstemme.no/share-api/'`), eller legg appen på ferdighet.no, der adressen finnes automatisk.
- Oppsett av serveren: [DELING.md](DELING.md), avsnittet «Sette opp serveren».

Før det: talebrettet oppfører seg som før, og planleggerdelen viser at kobling ikke er slått på ennå. Innloggingen virker uansett.

## Filer
- `planlegger/index.html`, `planlegger/manifest.webmanifest`: egen side og egen Hjem-skjerm-app.
- `js/planner.js`, `css/planner.css`: innlogging, Mine brukere, koble til ny bruker.
- `js/share.js`: `joinForm()` (gjenbrukt kodeskjema), «Til planleggeren» i planleggerlinjen, gamle `#pb=`-lenker sendes til planleggerdelen.
- `js/sync.js`: QR-koden peker til `planlegger/#pb=…`.
- `js/app.js`, `js/adult.js`: `?planlegger`-snarveien er fjernet.

## Senere (ikke med nå)
1. **Brukere følger kontoen, ikke enheten.** I dag lagres koblingen (med nøkkelen) bare på enheten der planleggeren koblet til. For å få den på flere enheter må nøkkelen pakkes inn med en nøkkel avledet fra planleggerens passord og lagres på serveren. Det krever endring i kontoserveren.
2. **Serveren sjekker kontoen.** Innloggingen styrer i dag hvem som kommer inn i planleggerdelen. Selve tilgangen til tavla er sikret med engangskoden og krypteringen, ikke av kontoen.
3. **Dagsplaner fra Min Dagsplan på tavla**, med de samme symbolene.
