// Recordings kept in this browser, by name: a store of their own, so the
// reader's notes and backups stay small.
let opened: Promise<IDBDatabase> | null = null;
function db(): Promise<IDBDatabase> {
  opened ??= new Promise((give, fail) => {
    const r = indexedDB.open('b4l-files', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('files');
    r.onsuccess = () => give(r.result);
    r.onerror = () => fail(r.error);
  });
  opened.catch(() => (opened = null));
  return opened;
}
async function run<T>(mode: IDBTransactionMode, ask: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const tx = (await db()).transaction('files', mode);
  const r = ask(tx.objectStore('files'));
  return new Promise((give, fail) => {
    tx.oncomplete = () => give(r.result);
    tx.onerror = tx.onabort = () => fail(tx.error);
  });
}
export const keepFile = async (name: string, file: Blob) => void (await run('readwrite', (s) => s.put(file, name)));
export const keptFile = async (name: string) => ((await run('readonly', (s) => s.get(name))) as Blob | undefined) ?? null;
export const dropFile = async (name: string) => void (await run('readwrite', (s) => s.delete(name)));
export const keptFiles = async () => (await run('readonly', (s) => s.getAllKeys())).map(String);
