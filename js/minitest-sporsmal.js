// Minitest: spørsmål, poeng og resultattekster.
// Dette er den eneste filen du trenger å redigere for å endre innholdet.
//
// autoSekunder  Sekunder før boksen åpner seg av seg selv (maks én gang per dag). 0 = bare med knapp.
// Svar og resultater finnes bare i nettleseren mens boksen er åpen og slettes når den lukkes.

export const MINITEST = {
  autoSekunder: 20,

  intro: {
    eyebrow: 'MINITEST · CA. 30 SEKUNDER',
    tittel: 'Er PrateBoks noe for deg?',
    tekst: 'Seks enkle spørsmål. Etterpå får du en anbefaling. Det tar omtrent et halvt minutt.',
    personvern: 'Vi samler ikke inn navn, e-post eller andre opplysninger. Svarene slettes når du lukker boksen.',
  },

  sporsmal: [
    {
      id: 'kjenner',
      tekst: 'Kjenner du et barn, en elev eller en beboer som har vanskelig for å si det de vil med vanlig tale?',
      svar: ['Ja', 'Nei'],
      poeng: [1, 0],
    },
    {
      id: 'behov',
      tekst: 'Har dere behov for et talebrett eller en annen måte å peke og si ord på?',
      svar: ['Ja', 'Nei'],
      poeng: [1, 0],
    },
    {
      id: 'kronglete',
      tekst: 'Opplever du at de systemene dere kjenner til, er dyre, krever kurs, eller er kronglete å komme i gang med?',
      svar: ['Ja', 'Nei'],
      poeng: [1, 0],
    },
    {
      id: 'eier',
      tekst: 'Er det viktig for deg at det er brukerens egen kommunikasjon – ikke et verktøy for personalet?',
      svar: ['Ja', 'Nei'],
      poeng: [1, 0],
    },
    {
      id: 'sammen',
      tekst: 'Skal flere kunne hjelpe til – foreldre, lærere, miljøterapeuter eller spesialpedagoger – uten at det blir et system bare for personalet?',
      svar: ['Ja', 'Nei'],
      poeng: [1, 0],
    },
    {
      id: 'prove',
      tekst: 'Har du lyst til å prøve et gratis, norsk talebrett på iPad – uten lisens og uten installasjon?',
      svar: ['Ja', 'Nei'],
      poeng: [1, 0],
    },
  ],

  resultater: [
    {
      fra: 0,
      til: 1,
      tittel: 'Ta gjerne en titt likevel',
      tekst: 'Ut fra svarene dine er det ikke sikkert at PrateBoks er det dere trenger akkurat nå. Den er likevel gratis, og du kan prøve den på et øyeblikk – uten lisens og uten å registrere deg.',
      knapp: 'Prøv PrateBoks',
    },
    {
      fra: 2,
      til: 3,
      tittel: 'PrateBoks kan være noe for dere',
      tekst: 'Svarene dine tyder på at et enkelt, gratis talebrett kan være til hjelp. PrateBoks er brukerens egen kommunikasjon. Hjelpere blir invitert inn, og brukerens navn og helsedata ligger ikke åpent på en server.',
      knapp: 'Prøv PrateBoks',
    },
    {
      fra: 4,
      til: 6,
      tittel: 'Ja, dette bør du faktisk se på',
      tekst: 'Svarene dine peker tydelig mot at PrateBoks kan passe. Den er gratis, laget for iPad, og et langt steg forbi den gamle leverandørmodellen – uten kurs, uten installasjon og uten månedlig lisens. Det burde være gratis å snakke.',
      knapp: 'Kom i gang med PrateBoks',
    },
  ],

  cta: {
    knapp: 'Ta minitesten',
  },
};
