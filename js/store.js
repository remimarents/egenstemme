// Lokal lagring (IndexedDB). Alt tm-data ligger kun på denne enheten.
let DB_NAME = 'egenstemme';
const DB_VERSION = 1;
let dbPromise = null;

// Hjelper-modus: hver bruker en hjelper er koblet til får sin egen, separate database
export function setDbName(name) { DB_NAME = name; dbPromise = null; }
export async function closeDb() { if (dbPromise) { (await dbPromise).close(); dbPromise = null; } }
// Varsler synk om endringer i tavle, innstillinger og bilder
const notify = (store, key) => { if (store === 'media' || (store === 'kv' && (key === 'board' || key === 'profile'))) window.dispatchEvent(new CustomEvent('pb-change', { detail: { store, key } })); };

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('media')) db.createObjectStore('media');
      if (!db.objectStoreNames.contains('symbols')) db.createObjectStore('symbols');
      if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const get = (store, key) => tx(store, 'readonly', (s) => reqP(s.get(key)));
export const put = (store, key, value) => tx(store, 'readwrite', (s) => { if (s.keyPath) s.put(value); else s.put(value, key); }).then((r) => { notify(store, key); return r; });
export const del = (store, key) => tx(store, 'readwrite', (s) => { s.delete(key); }).then((r) => { notify(store, key); return r; });
export const clear = (store) => tx(store, 'readwrite', (s) => { s.clear(); });
export const keys = (store) => tx(store, 'readonly', (s) => reqP(s.getAllKeys()));
export const all = (store) => tx(store, 'readonly', (s) => reqP(s.getAll()));

export async function entries(store) {
  const [k, v] = await Promise.all([keys(store), all(store)]);
  return k.map((key, i) => [key, v[i]]);
}

export async function wipeEverything() {
  for (const s of ['kv', 'media', 'symbols', 'snapshots']) await clear(s);
}

export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch { /* ignorer */ }
  return false;
}

// Øyeblikksbilder: maks 20
const MAX_SNAPSHOTS = 20;
export async function addSnapshot(reason, payload) {
  const snap = { id: `${Date.now()}`, createdAt: new Date().toISOString(), reason, payload: JSON.stringify(payload) };
  await put('snapshots', null, snap);
  const list = (await all('snapshots')).sort((a, b) => a.id.localeCompare(b.id));
  while (list.length > MAX_SNAPSHOTS) await del('snapshots', list.shift().id);
  return snap;
}
export async function listSnapshots() {
  return (await all('snapshots')).sort((a, b) => b.id.localeCompare(a.id));
}

export const uid = (p = 'id') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
