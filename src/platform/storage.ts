// Garage storage in IndexedDB, on this device only.
import type { GarageEntry } from '../lib/types.ts';

const STORE = 'garage';

function open(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open('waink-it', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'uid' });
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => ok(req?.result as T);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  } finally {
    db.close();
  }
}

export const listEntries = async () => (await run<GarageEntry[]>('readonly', (s) => s.getAll())).sort((a, b) => b.at - a.at);
export const removeEntry = (uid: string) => run('readwrite', (s) => s.delete(uid));
export const clearEntries = () => run('readwrite', (s) => s.clear());

export async function saveEntries(entries: GarageEntry[]) {
  await run<void>('readwrite', (s) => entries.forEach((e) => s.put(e)));
  void navigator.storage?.persist?.().catch(() => undefined); // ask the browser not to evict us
}

export async function downloadBackup(entries: GarageEntry[]) {
  const name = `garage-${new Date().toISOString().slice(0, 10)}.json`;
  const file = new File([JSON.stringify({ format: 'garage-v1', entries })], name, { type: 'application/json' });
  // Downloads are unreliable in an iPhone Home Screen app; its share sheet has Save to Files.
  if ('standalone' in navigator && navigator.standalone && navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // closed the sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export async function readBackup(file: Blob): Promise<GarageEntry[]> {
  let data: { format?: string; entries?: unknown };
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error('That file is not a garage backup');
  }
  if (data.format !== 'garage-v1' || !Array.isArray(data.entries)) throw new Error('That file is not a garage backup');
  return data.entries.filter(
    (e): e is GarageEntry =>
      typeof e?.uid === 'string' && typeof e.modelId === 'string' && Number.isFinite(e.at) && typeof e.photo === 'string' && e.photo.startsWith('data:image/jpeg;base64,'),
  );
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((ok) => {
    const i = document.createElement('input');
    i.type = 'file';
    i.accept = accept;
    i.style.display = 'none';
    document.body.append(i); // iOS ignores inputs that are not in the page
    const done = (f: File | null) => {
      i.remove();
      ok(f);
    };
    i.onchange = () => done(i.files?.[0] ?? null);
    i.oncancel = () => done(null);
    i.click();
  });
}
