import { KEPT_MS } from './draft.js';

/*
 * The pictures and files given with words that are not sent yet (draft.ts), on this device alone and by the work: they are there again
 * where the words are, and go with them through the sign-in. In IndexedDB, as localStorage holds only words; as bytes, which every
 * browser keeps there. In one that keeps nothing they are there while the app is open.
 */
/** Of how many works: they are up to 25 MB each. */
const WORKS = 4;
interface Bytes { name: string; type: string; data: ArrayBuffer }
type Key = [page: string, at: number];
const of = <T>(r: IDBRequest<T>): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });

let last: Promise<unknown> = Promise.resolve();
/** One after another, so that what was put away is not laid back by a slower write before it. `none` where the browser keeps nothing. */
function next<T>(none: T, act: (s: IDBObjectStore, keys: Key[]) => Promise<T>, first: Promise<unknown> = Promise.resolve()): Promise<T> {
  const run = Promise.all([last, first]).then(async () => {
    const r = indexedDB.open('tiffin', 1); r.onupgradeneeded = () => { r.result.createObjectStore('given'); };
    const db = await of(r);
    try { const s = db.transaction('given', 'readwrite').objectStore('given'); return await act(s, (await of(s.getAllKeys()) as unknown as Key[]).sort((a, b) => b[1] - a[1])); } finally { db.close(); }
  }).catch(() => none);
  last = run; return run;
}

export const givenOf = (page: string, now = Date.now()): Promise<File[]> => next<File[]>([], async (s, keys) => {
  const k = keys.find(([p, at]) => p === page && now - at < KEPT_MS);
  return k ? (await of(s.get(k) as IDBRequest<Bytes[]>)).map((f) => new File([f.data], f.name, { type: f.type })) : [];
});
/** All that is given with the words now; none, once they went or were taken out. */
export function keepGiven(page: string, files: readonly File[], now = Date.now()): Promise<void> {
  let bytes: Bytes[] = [];
  const read = Promise.all(files.map(async (f) => ({ name: f.name, type: f.type, data: await f.arrayBuffer() }))).then((b) => { bytes = b; });
  return next(undefined, async (s, keys) => {
    const others = keys.filter(([p]) => p !== page);
    for (const k of keys) if (k[0] === page || now - k[1] >= KEPT_MS || (bytes.length && others.indexOf(k) >= WORKS - 1)) await of(s.delete(k));
    if (bytes.length) await of(s.put(bytes, [page, now]));
  }, read);
}
/** Signed out, or their data deleted. */
export const forgetGiven = (): Promise<void> => next(undefined, async (s) => { await of(s.clear()); });
