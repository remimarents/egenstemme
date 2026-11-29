// Minitest: innhold, lister og resultattekster.
// Dette er den eneste filen du trenger å redigere for å endre innholdet.
//
// autoSekunder  Sekunder før boksen åpner seg av seg selv (maks én gang per dag). 0 = bare med knapp.
// Svar finnes bare i nettleseren mens boksen er åpen og slettes når den lukkes.
// Intervjuforespørselen er en mailto-lenke. Ingenting sendes fra appen.

export const MINITEST = {
  autoSekunder: 20,

  intro: {
    eyebrow: 'MINITEST · ET ØYEBLIKK',
    tittel: 'Er EgenStemme noe for deg?',
    tekst: 'Noen korte spørsmål, og så får du en anbefaling. Det tar vanligvis under ett minutt.',
    personvern: 'Vi samler ikke inn navn, e-post eller andre opplysninger. Svarene slettes når du lukker boksen.',
  },

  kjenner: {
    tekst: 'Kjenner du, eller jobber du med, noen som har vanskelig for å si det de vil med vanlig tale? Det kan være et barn, en elev, en beboer, en kollega – eller du selv.',
  },

  talemaskin: {
    tekst: 'Bruker du (eller den du hjelper) en talemaskin i dag?',
  },

  // De ti største problemene, fra gjennomgangen av etablerte systemer (28. nov 2026).
  toppTi: {
    eyebrow: 'DET SOM GÅR IGJEN',
    tittelBruker: 'Dette er de ti klagene som går igjen oftest ved etablerte talemaskiner.',
    tittelKjenner: 'Hvis dere tar i bruk et av dagens etablerte systemer, er dette typisk det brukere, pårørende og fagfolk møter.',
    sporsmal: 'Er noe av dette problematisk eller bekymringsfullt for deg?',
    punkter: [
      'Dyre engangskjøp eller løpende abonnement – i enkelte tilfeller har stemmen blitt slått av etter en oppdatering.',
      'Norsk er en reell mangel: flere av de mest anbefalte appene finnes ikke på norsk, og de som gjør det, er dyre eller på vei ut.',
      'Oppsett og redigering er for vanskelig for foreldre og personale uten spesialist, så appen blir liggende ubrukt.',
      'Opplæring og modellering mangler etter utlevering; de som skal hjelpe, lærer ikke systemet.',
      'Når personale skifter i bolig og skole, forsvinner kompetansen, og hjelpemiddelet følger ikke med i overganger.',
      'Oppsett og data går tapt ved bytte av enhet, sletting av appen eller svak sikkerhetskopi.',
      'Vokabularet er låst i proprietære formater og kan nesten ikke tas med til en annen app.',
      'Design og ordforråd er ofte laget for barn, og passer dårlig for voksne og tenåringer i bolig.',
      'Motorisk planlegging ødelegges når knapper flyttes, sider er ulike, eller personalet «fikser» oppsettet.',
      'NAV-løpet, med kartlegging, papirutprøving og lang klagevei, forsinker tilgangen til en digital stemme.',
    ],
  },

  // Øvrige hovedtema fra samme liste, utover de ti vanligste.
  resten: {
    eyebrow: 'MER SOM GÅR IGJEN',
    tittel: 'Her er mer av det de eksisterende løsningene gjør dårlig.',
    sporsmal: 'Er noe av dette kjent eller bekymringsfullt for deg?',
    punkter: [
      'Det er for lett å komme inn i redigering og ødelegge tavla.',
      'Rutenett og layout varierer fra side til side, og det kan ta mange trykk å finne et ord.',
      'Innlogging og lisensfeil kan stenge stemmen.',
      'Appen kan krasje eller fryse akkurat når personen skal snakke.',
      'Dedikerte maskiner er tunge og svært dyre. Vanlige iPader og Android-nettbrett har i årevis blitt solgt til mange ganger prisen, med lite mer enn leverandørens egen programvare lagt inn.',
      'Knappene kan være for følsomme, slik at scrolling eller et uheldig trykk sier noe man ikke mente.',
      'Stemmene oppleves ofte som robotaktige, og de ligner sjelden brukeren.',
      'Trykk og bruk kan logges i skyen, ofte uten at personvernet er vurdert.',
      'Hvis leverandøren slutter eller man bytter app, kan nesten ingenting tas med.',
      'Kundestøtte har ofte lang ventetid, og hjelpen er gjerne på engelsk.',
      'Mange må «bevise» ferdigheter eller prøve papirløsninger først, før de får en digital stemme.',
      'Hjelpemiddelet er ikke ladet, ikke med, eller brukes til film og spill når det skulle vært en stemme.',
      'Hjem, skole og bolig vedlikeholder ofte hver sin tavle, så personen må lære flere løyper.',
      'Støtte, kurs og dokumentasjon er ofte på engelsk – en reell terskel i en norsk bolig.',
    ],
  },

  sterk: {
    tittel: 'Dette bør du definitivt se på',
    tekst: 'Det du kjenner deg igjen i, er nettopp det EgenStemme er laget for å gjøre annerledes. Den er gratis, norsk og laget for iPad – uten kurs, uten installasjon og uten månedlig lisens. Dette er brukerens egen kommunikasjon, ikke et verktøy for personalet. Du kan prøve den uforpliktende, her og nå.',
    knapp: 'Start en uforpliktende, gratis prøve',
  },

  myk: {
    tittel: 'Ta gjerne en titt likevel',
    tekst: 'Det høres ikke ut som du står midt i dette akkurat nå. EgenStemme er likevel gratis å prøve, uten lisens og uten å registrere deg. Hvis du senere møter noen som trenger en stemme, vet du hvor du finner den.',
    knapp: 'Prøv EgenStemme',
  },

  intervju: {
    eyebrow: 'ET ÆRLIG SPØRSMÅL',
    tittel: 'Har du funnet noe vi har oversett?',
    tekst: 'Du kjenner listen, men opplever ikke dette som problematisk eller bekymringsfullt. Da blir vi nysgjerrige. Vi har gått gjennom tilgjengelig utviklerdokumentasjon, og det brukere, pårørende og fagfolk typisk klager på, uten å finne at de etablerte systemene faktisk løser dette. Hvis du har funnet en genial måte å bruke dem på – en måte verken vi eller leverandørene har fått fram – vil vi gjerne høre det.',
    sporsmal: 'Kan vi ta en uforpliktende prat med deg?',
    mailTekst: 'Ja, send en e-post',
    mail: 'prateboks@ferdighet.no',
    emne: 'Intervju om talemaskin – EgenStemme',
    kropp: 'Hei!\n\nJeg tok minitesten på EgenStemme og kan være åpen for en uforpliktende samtale om hvordan jeg bruker dagens talemaskiner.\n\n',
    mer: 'Uansett anbefaler vi at du tar en uforpliktende, gratis titt på EgenStemme. Det koster ingenting, og du binder deg ikke til noe.',
    knapp: 'Prøv EgenStemme uforpliktende og gratis',
  },

  reco: {
    eyebrow: 'UFORPLIKTENDE OG GRATIS',
    tittel: 'EgenStemme er gratis å prøve',
    tekst: 'Ingen lisens, ingen installasjon og ingen registrering. Du kan starte på denne iPaden med en gang.',
  },

  cta: {
    knapp: 'Ta minitesten',
  },
};
