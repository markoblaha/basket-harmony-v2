/**
 * Veľké údaje v zariadení (IndexedDB – localStorage má len ~5 MB). Používa ho kniha receptov: pri štarte sa
 * ukáže uložená kniha a zo servera sa stiahne nanovo, len keď sa v nej niečo zmenilo. Každá chyba (súkromné okno,
 * plná pamäť, starý prehliadač) = ako bez pamäte, appka si údaje stiahne zo servera.
 */
const DB = "bh-big";
const STORE = "kv";

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") return resolve(null);
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise<T | undefined>((resolve) => {
        if (!db) return resolve(undefined);
        try {
          const tx = db.transaction(STORE, mode);
          const req = fn(tx.objectStore(STORE));
          tx.oncomplete = () => {
            db.close();
            resolve(req ? (req.result as T) : undefined);
          };
          tx.onerror = tx.onabort = () => {
            db.close();
            resolve(undefined);
          };
        } catch {
          db.close();
          resolve(undefined);
        }
      }),
  );
}

export const bigGet = <T>(key: string) => run<T>("readonly", (s) => s.get(key));
export const bigSet = (key: string, value: unknown) => run<void>("readwrite", (s) => void s.put(value, key));
/** Pri odhlásení: nič z predchádzajúceho účtu nezostane v zariadení. */
export const bigClear = () => run<void>("readwrite", (s) => void s.clear());
