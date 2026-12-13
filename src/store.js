// Local persistence in IndexedDB: the event log plus a small key/value store
// for settings and sync bookkeeping. (localStorage is avoided because it is
// small and shared by every GitHub Pages site under the same account.)

const DB_NAME = "auf-deutsch";
const DB_VERSION = 1;

const promisify = (request) =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

export async function openStore() {
  const open = indexedDB.open(DB_NAME, DB_VERSION);
  open.onupgradeneeded = () => {
    const db = open.result;
    db.createObjectStore("events", { keyPath: "id" });
    db.createObjectStore("meta");
  };
  const db = await promisify(open);

  const tx = (store, mode = "readonly") => db.transaction(store, mode).objectStore(store);

  return {
    allEvents: () => promisify(tx("events").getAll()),

    /** Insert events, ignoring ids already present. Resolves to the number added. */
    async putEvents(events) {
      const t = db.transaction("events", "readwrite");
      const store = t.objectStore("events");
      let added = 0;
      for (const e of events) {
        const existing = await promisify(store.getKey(e.id));
        if (existing === undefined) {
          store.put(e);
          added++;
        }
      }
      await new Promise((resolve, reject) => {
        t.oncomplete = resolve;
        t.onerror = () => reject(t.error);
      });
      return added;
    },

    getMeta: (key) => promisify(tx("meta").get(key)),
    setMeta: (key, value) => promisify(tx("meta", "readwrite").put(value, key)),

    async clear() {
      await promisify(tx("events", "readwrite").clear());
      await promisify(tx("meta", "readwrite").clear());
    },
  };
}
