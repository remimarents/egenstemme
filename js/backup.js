// Bygger innholdet som synkes til serveren (tavle, profil og bilder). Ingen egen sikkerhetskopifil lenger.
import { entries, get } from './store.js';

const blobToB64 = (blob) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.readAsDataURL(blob); });

export async function buildPayload(appVersion) {
  const profile = await get('kv', 'profile');
  const board = await get('kv', 'board');
  const media = [];
  for (const [id, rec] of await entries('media')) {
    media.push({ id, kind: rec.kind, type: rec.blob?.type || '', createdAt: rec.createdAt, data: await blobToB64(rec.blob) });
  }
  return { format: 1, appVersion, createdAt: new Date().toISOString(), profile: { ...profile }, board, media };
}
