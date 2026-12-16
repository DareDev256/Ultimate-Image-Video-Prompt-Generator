/**
 * Keeps made pictures across reloads. The server returns them as data URLs
 * (a megabyte or more each), which localStorage cannot hold, so they go in
 * IndexedDB by result id. Every call fails soft: a browser without
 * IndexedDB just forgets pictures on reload.
 */
const DB = 'uipg-studio';
const STORE = 'media';

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | null> {
  const db = await open();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const req = fn(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const saveMedia = (id: string, dataUrl: string) => run('readwrite', (s) => s.put(dataUrl, id));
export const loadMedia = (id: string) => run<string>('readonly', (s) => s.get(id));
export const dropMedia = (id: string) => run('readwrite', (s) => s.delete(id));
