/* Petit magasin clé-valeur sur IndexedDB.
   Il peut garder des objets CryptoKey non exportables, ce que localStorage ne sait pas faire. */

const DB_NAME = 'mon-budget'; // nom interne d'origine : ne pas changer (données existantes)
const STORE = 'kv';
let dbPromise = null;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => {
        const db = req.result;
        // Android peut couper la connexion quand l'application dort : la suivante en rouvre une.
        db.onclose = () => (dbPromise = null);
        db.onversionchange = () => { db.close(); dbPromise = null; };
        resolve(db);
      };
      req.onerror = () => {
        dbPromise = null; // une ouverture ratée ne doit pas bloquer les suivantes
        reject(req.error);
      };
    });
  }
  return dbPromise;
}

async function run(mode, action) {
  try {
    return await attempt(mode, action);
  } catch (e) {
    // Connexion coupée sans prévenir : on rouvre et on réessaie une seule fois.
    if (!['InvalidStateError', 'UnknownError', 'AbortError'].includes(e?.name)) throw e;
    dbPromise = null;
    return attempt(mode, action);
  }
}

async function attempt(mode, action) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = action(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export const get = (key) => run('readonly', (s) => s.get(key));
export const set = (key, value) => run('readwrite', (s) => s.put(value, key));
export const del = (key) => run('readwrite', (s) => s.delete(key));
export const clear = () => run('readwrite', (s) => s.clear());
