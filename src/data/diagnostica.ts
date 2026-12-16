// Diagnostica di archiviazione: scrive, rilegge e cancella un valore di prova in IndexedDB.
const DB_NAME = 'hanzi-diagnostica';
const STORE = 'prova';

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Restituisce true se scrittura, lettura e cancellazione del valore di prova riescono. */
export async function eseguiDiagnosticaStorage(): Promise<boolean> {
  let db: IDBDatabase | undefined;
  try {
    db = await openDb();
    const valore = `prova-${Date.now()}`;
    const chiave = 'valore-di-prova';

    await promisify(
      db.transaction(STORE, 'readwrite').objectStore(STORE).put(valore, chiave),
    );
    const letto = await promisify(
      db.transaction(STORE, 'readonly').objectStore(STORE).get(chiave),
    );
    await promisify(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(chiave));
    const dopo = await promisify(
      db.transaction(STORE, 'readonly').objectStore(STORE).get(chiave),
    );

    return letto === valore && dopo === undefined;
  } catch {
    return false;
  } finally {
    db?.close();
  }
}
