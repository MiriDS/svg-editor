/** IndexedDB üzərində bir cədvəlli açar-qiymət anbarı. */
let db: Promise<IDBDatabase> | null = null;

const open = () =>
  (db ??= new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('duyun', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => {
      db = null;
      reject(r.error);
    };
  }));

export async function idbGet<T>(key: string): Promise<T | undefined> {
  const store = (await open()).transaction('kv').objectStore('kv');
  return new Promise((resolve, reject) => {
    const r = store.get(key);
    r.onsuccess = () => resolve(r.result as T | undefined);
    r.onerror = () => reject(r.error);
  });
}

export async function idbSet(key: string, value: unknown): Promise<void> {
  const tx = (await open()).transaction('kv', 'readwrite');
  tx.objectStore('kv').put(value, key);
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = tx.onabort = () => reject(tx.error);
  });
}
