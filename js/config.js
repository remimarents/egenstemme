// Adressen til EgenStemme sitt deling-API (kryptert sikkerhetskopi).
// Når appen ligger på ferdighet.no (f.eks. ferdighet.no/pb/ med API-et i ferdighet.no/pb/api/),
// finnes adressen automatisk. Når appen kjøres fra GitHub Pages, må adressen settes her:
//   export const SHARE_API = 'https://ferdighet.no/pb/api/';
// Tom streng = finn automatisk på ferdighet.no; ellers «ikke tilgjengelig ennå».
export const SHARE_API = 'https://egenstemme.no/share-api/';

// Slagordet vårt. Vises på forsiden, i voksenmenyen, i minitesten og i veiviseren – aldri på selve talebrettet.
export const SLOGAN = 'Det burde være gratis å snakke.';

// Planleggere og kryptert sikkerhetskopi. Slås på av seg selv når deling-API-et har en adresse
// (SHARE_API over, f.eks. 'https://egenstemme.no/share-api/'). Sett til false for å skjule det helt.
export const SHARING_ENABLED = true;

export function shareApiBase() {
  try { const o = localStorage.getItem('pb-share-api'); if (o) return o; } catch { /* */ }
  if (SHARE_API) return SHARE_API;
  if (location.hostname === 'ferdighet.no' || location.hostname.endsWith('.ferdighet.no')) return new URL('api/', new URL('./', location.href)).href;
  return '';
}

/** Planleggere og kryptert sikkerhetskopi er tilgjengelig på denne adressen. */
export const sharingAvailable = () => SHARING_ENABLED && !!shareApiBase();

/** Adressen til planleggerdelen (egen side, egen innlogging). */
export const plannerUrl = (hash = '') => { const u = new URL('../planlegger/', import.meta.url); u.hash = hash; return u.href; };
