export interface Saved {
  name: string;
  at: number;
  look: string;
  file: string;
  pictures: Record<string, { type: string; data: ArrayBuffer }>;
}

const STORE = "designs";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const ask = indexedDB.open("foilpack-playground", 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore(STORE, { keyPath: "name" });
    ask.onsuccess = () => resolve(ask.result);
    ask.onerror = () => reject(ask.error);
  });
}

async function run<T>(mode: IDBTransactionMode, act: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const work = db.transaction(STORE, mode);
      const ask = act(work.objectStore(STORE));
      work.oncomplete = () => resolve(ask.result);
      work.onabort = work.onerror = () => reject(work.error);
    });
  } finally {
    db.close();
  }
}

export const allSaved = async () => (await run<Saved[]>("readonly", (s) => s.getAll())).sort((a, b) => b.at - a.at);
export const save = (design: Saved) => run("readwrite", (s) => s.put(design));
export const forget = (name: string) => run("readwrite", (s) => s.delete(name));

export async function readPictures(upload: Record<string, string>, keys: string[]): Promise<Saved["pictures"]> {
  const read = async (k: string) => {
    const blob = await (await fetch(upload[k])).blob();
    return [k, { type: blob.type, data: await blob.arrayBuffer() }] as const;
  };
  return Object.fromEntries(await Promise.all(keys.filter((k) => upload[k]).map(read)));
}

export const pictureAddresses = (pictures: Saved["pictures"]) =>
  Object.fromEntries(Object.entries(pictures).map(([k, p]) => [k, k === "logo" ? `data:application/json,${encodeURIComponent(new TextDecoder().decode(p.data))}` : URL.createObjectURL(new Blob([p.data], { type: p.type }))]));
