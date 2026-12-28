/** Images and fonts the user added. They stay in this browser and are shared by all projects. */
const DB_NAME = 'reimaage-library';

export interface StoredAsset { id: string; file: File; favorite: boolean }
export interface StoredFont { name: string; file: File }
interface Stores { assets: StoredAsset; fonts: StoredFont }

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore('assets', { keyPath: 'id' });
      req.result.createObjectStore('fonts', { keyPath: 'name' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(store: keyof Stores, mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = action(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error ?? req.error);
    });
  } finally {
    db.close();
  }
}

export const readAll = <K extends keyof Stores>(store: K) => run<Stores[K][]>(store, 'readonly', s => s.getAll());
export const put = async <K extends keyof Stores>(store: K, value: Stores[K]) => { await run(store, 'readwrite', s => s.put(value)); };
export const removeAsset = async (id: string) => { await run('assets', 'readwrite', s => s.delete(id)); };
