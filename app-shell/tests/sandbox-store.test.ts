import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { storeModule } from '../scripts/build-bridge.mjs';
import { forLook } from '../src/make/critic.js';
import { withBridge } from '../src/play/bridge.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { STORE_CLIENT } from '../src/play/store.gen.js';

/*
 * A page plays with no origin (sandbox without allow-same-origin), where localStorage, document.cookie and
 * indexedDB.open throw SecurityError. Measured on hermes 12-21 (release 91d471b) and in Chromium with the libraries from
 * jsdelivr: idb-keyval, Dexie and idb stopped on their first call; localforage fell back to the localStorage the bridge
 * kept; an IndexedDB that fails later, in onerror, left every one of them failing all the same. So a page that keeps
 * things gets a store for the visit (src/play/store.client.js), the way it gets localStorage; where the browser allows
 * these, nothing is touched. The calls below are the ones those libraries make.
 */
type W = Record<string, any>;
const denied = (): never => { throw new DOMException('The document is sandboxed', 'SecurityError'); };
function sandboxed(): { window: W; document: W } {
  const window: W = { origin: 'null' }, document: W = {};
  for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { configurable: true, get: denied });
  Object.defineProperty(document, 'cookie', { configurable: true, get: denied, set: denied });
  window.indexedDB = { open: denied };
  new Function('window', 'self', 'document', STORE_CLIENT)(window, window, document);
  return { window, document };
}
const done = <T>(r: W): Promise<T> => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const all = (r: W): Promise<[unknown, unknown][]> => new Promise((ok, no) => {
  const out: [unknown, unknown][] = [];
  r.onsuccess = () => { const c = r.result; if (!c) return ok(out); out.push([c.key, c.primaryKey]); c.continue(); };
  r.onerror = () => no(r.error);
});
async function opened(w: W, name = 'd'): Promise<W> {
  const r = w.indexedDB.open(name, 10);
  r.onupgradeneeded = (e: W) => {
    expect([e.oldVersion, e.newVersion, e.target.transaction.mode]).toEqual([0, 10, 'versionchange']);
    const s = e.target.result.createObjectStore('f', { keyPath: 'id', autoIncrement: true });
    s.createIndex('age', 'age');
    s.createIndex('email', 'email', { unique: true });
    s.createIndex('tags', 'tags', { multiEntry: true });
  };
  return done<W>(r);
}

describe('the store a sandboxed page keeps for its visit', () => {
  it('is built from its source', () => {
    expect(readFileSync(new URL('../src/play/store.gen.ts', import.meta.url), 'utf8')).toBe(storeModule());
  });
  it('goes into every page before the bridge and the page, and into the page the look plays', () => {
    const page = withBridge('<!doctype html><html><head><script>localStorage.x=1</script></head><body></body></html>');
    expect(page.indexOf(STORE_CLIENT)).toBeGreaterThan(page.indexOf('<head>'));
    expect(page.indexOf(STORE_CLIENT)).toBeLessThan(page.indexOf(BRIDGE_CLIENT));
    expect(page.indexOf(BRIDGE_CLIENT)).toBeLessThan(page.indexOf('localStorage.x'));
    expect(forLook('<!doctype html><html><head></head><body></body></html>')).toContain(STORE_CLIENT);
    expect(BRIDGE_CLIENT).not.toContain('sessionStorage');
  });

  it('leaves alone a page whose browser lets it keep things', () => {
    const ls = { length: 0 }, idb = { open: () => ({}) }, document: W = { cookie: 'a=1' }, window: W = { origin: 'https://example.com', localStorage: ls, sessionStorage: ls, indexedDB: idb, IDBRequest: 1 };
    new Function('window', 'self', 'document', STORE_CLIENT)(window, window, document);
    expect([window.localStorage, window.indexedDB, window.IDBRequest, Object.getOwnPropertyDescriptor(document, 'cookie')?.value]).toEqual([ls, idb, 1, 'a=1']);
  });

  it('keeps cookies by name, and drops one set to expire', () => {
    const { document } = sandboxed();
    document.cookie = 'a=1; path=/; max-age=3600';
    document.cookie = 'theme=dark; SameSite=Lax';
    document.cookie = 'a=2';
    expect(document.cookie).toBe('a=2; theme=dark');
    document.cookie = 'a=; max-age=0';
    document.cookie = 'theme=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
    expect(document.cookie).toBe('');
  });

  it('keeps Web Storage', () => {
    const { window } = sandboxed();
    window.localStorage.setItem('k', 1);
    expect([window.localStorage.getItem('k'), window.localStorage.length, window.sessionStorage.getItem('k')]).toEqual(['1', 1, null]);
    // Kept and read by its name too, as a browser's own is.
    window.localStorage.wins = 3; delete window.localStorage.k;
    expect([window.localStorage.wins, window.localStorage.getItem('wins'), window.localStorage.none, Object.keys(window.localStorage), 'wins' in window.localStorage, 'k' in window.localStorage]).toEqual(['3', '3', undefined, ['wins'], true, false]);
  });

  /** A work in the app's frame: `name` is the frame's, and `told` what the app hears. */
  function framed(name: string) {
    const told: W[] = [], on: Record<string, () => void> = {}, raw = { name }, window: W = { origin: 'null', parent: { postMessage: (m: W) => told.push(m) }, setTimeout: (f: () => void, ms: number) => setTimeout(f, ms), addEventListener: (k: string, f: () => void) => { on[k] = f; } }, document: W = {};
    Object.defineProperty(window, 'name', { configurable: true, get: () => raw.name, set: (v: string) => { raw.name = v; } });
    for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { configurable: true, get: denied });
    window.indexedDB = { open: denied };
    new Function('window', 'self', 'document', STORE_CLIENT)(window, window, document);
    return { w: window, told, raw, leaves: () => on.pagehide!() };
  }
  it('has in the app what it kept before, from its first line, and tells the app each change: what changed since, a few times a second', async () => {
    vi.useFakeTimers();
    try {
      const f = framed('tiffin-app\n[["wins","[1]"],["old","x"]]');
      expect([f.w.localStorage.getItem('wins'), f.w.localStorage.length, f.w.sessionStorage.length, f.w.name]).toEqual(['[1]', 2, 0, 'tiffin-app']);
      f.w.localStorage.setItem('wins', '[1,2]'); f.w.localStorage.removeItem('old'); f.w.localStorage.getItem('wins'); f.w.sessionStorage.setItem('s', '1');
      vi.advanceTimersByTime(0);
      expect(f.told).toEqual([{ tiffin: 'kept', keys: { wins: '[1,2]', old: null } }]);
      for (let i = 0; i < 100; i++) { f.w.localStorage.setItem('at', i); vi.advanceTimersByTime(4); }
      expect(f.told.length).toBeLessThan(5);
      f.w.localStorage.clear(); f.leaves();
      expect(f.told.at(-1)).toEqual({ tiffin: 'kept', keys: { wins: null, at: null } });
      // Loaded again in its frame, it has what it had.
      f.w.localStorage.setItem('wins', '[3]'); f.leaves();
      expect(framed(f.raw.name).w.localStorage.getItem('wins')).toBe('[3]');
      expect(framed('tiffin-app').w.localStorage.length).toBe(0);
      expect(framed('tiffin-app\nnot json').w.localStorage.length).toBe(0);
    } finally { vi.useRealTimers(); }
  });
  it('keeps for the visit alone, telling nobody, wherever it is not in the app', () => {
    for (const name of ['', 'tiffin-quiet', 'tiffin-apps']) { const f = framed(name); f.w.localStorage.setItem('k', '1'); expect([f.w.name, f.told, f.leaves]).toEqual([name, [], f.leaves]); expect(f.w.localStorage.getItem('k')).toBe('1'); }
  });

  it('opens a database, upgrades it, and keeps rows with their keys and indexes (Dexie, idb)', async () => {
    const { window: w } = sandboxed();
    const db = await opened(w);
    expect([db.version, [...db.objectStoreNames], db.objectStoreNames.contains('f')]).toEqual([10, ['f'], true]);
    const tx = db.transaction('f', 'readwrite'), s = tx.objectStore('f');
    expect([s.keyPath, s.autoIncrement, [...s.indexNames]]).toEqual(['id', true, ['age', 'email', 'tags']]);
    // idb chains each request on the last one's promise: the transaction stays open between them.
    const id1 = await done(s.add({ name: 'a', age: 30, email: 'a@x', tags: ['t1', 't2'] }));
    const id2 = await done(s.add({ name: 'b', age: 18, email: 'b@x', tags: ['t2'] }));
    await done(s.put({ id: 7, name: 'c', age: 40, email: 'c@x', tags: [] }));
    await new Promise((ok) => { tx.oncomplete = ok; });
    expect([id1, id2]).toEqual([1, 2]);

    const r = db.transaction(['f']).objectStore('f');
    const v = await done<W>(r.get(1));
    v.name = 'changed';
    expect(await done(r.get(1))).toMatchObject({ name: 'a' });
    expect(await done(r.count())).toBe(3);
    expect(await done(r.getAllKeys(w.IDBKeyRange.lowerBound(2)))).toEqual([2, 7]);
    expect((await done<W[]>(r.index('age').getAll(w.IDBKeyRange.lowerBound(20, true)))).map((x) => x.name)).toEqual(['a', 'c']);
    expect(await done(r.index('tags').getAllKeys('t2'))).toEqual([1, 2]);
    expect(await done(r.index('email').getKey('c@x'))).toBe(7);
    expect(await done(r.index('age').count(w.IDBKeyRange.bound(10, 35)))).toBe(2);
    expect(await done(r.add.call(db.transaction('f', 'readwrite').objectStore('f'), { name: 'd' }))).toBe(8);
  });

  it('walks cursors either way, skips to a key, and updates through them', async () => {
    const { window: w } = sandboxed();
    const db = await opened(w);
    const s = db.transaction('f', 'readwrite').objectStore('f');
    for (const [age, tags] of [[30, ['x']], [18, ['x', 'y']], [30, ['z']], [50, []]] as const) s.add({ age, tags, email: 'e' + age + tags.join('') });
    const r = () => db.transaction('f').objectStore('f');
    expect(await all(r().index('age').openCursor())).toEqual([[18, 2], [30, 1], [30, 3], [50, 4]]);
    expect(await all(r().index('age').openKeyCursor(null, 'prev'))).toEqual([[50, 4], [30, 3], [30, 1], [18, 2]]);
    expect(await all(r().index('age').openCursor(null, 'nextunique'))).toEqual([[18, 2], [30, 1], [50, 4]]);
    expect(await all(r().index('tags').openCursor(w.IDBKeyRange.only('x')))).toEqual([['x', 1], ['x', 2]]);
    const skipped = await new Promise((ok) => {
      const seen: unknown[] = [], q = r().openCursor();
      q.onsuccess = () => { const c = q.result; if (!c) return ok(seen); seen.push(c.key); if (c.key === 1) c.continue(3); else c.continue(); };
    });
    expect(skipped).toEqual([1, 3, 4]);
    const t = db.transaction('f', 'readwrite'), q = t.objectStore('f').openCursor();
    q.onsuccess = () => { const c = q.result; if (!c) return; if (c.value.age === 30) c.update({ ...c.value, age: 31 }); else if (c.value.age === 50) c.delete(); c.continue(); };
    await new Promise((ok) => { t.oncomplete = ok; });
    expect(await done(r().index('age').getAllKeys())).toEqual([2, 1, 3]);
    expect((await done<W[]>(r().index('age').getAll(31))).length).toBe(2);
  });

  it('refuses what IndexedDB refuses, and an error not handled undoes the transaction', async () => {
    const { window: w } = sandboxed();
    const db = await opened(w);
    await done(db.transaction('f', 'readwrite').objectStore('f').add({ id: 1, email: 'a@x' }));
    const t = db.transaction('f', 'readwrite'), s = t.objectStore('f');
    s.put({ id: 2, email: 'b@x' });
    const dup = s.add({ id: 1 });
    const why = await new Promise<W>((ok) => { t.onabort = () => ok({ req: dup.error.name, tx: t.error.name }); });
    expect(why).toEqual({ req: 'ConstraintError', tx: 'ConstraintError' });
    expect(await done(db.transaction('f').objectStore('f').getAllKeys())).toEqual([1]);
    // Handled (preventDefault), the transaction goes on.
    const t2 = db.transaction('f', 'readwrite'), s2 = t2.objectStore('f');
    s2.add({ id: 3, email: 'a@x' }).onerror = (e: W) => e.preventDefault();
    s2.add({ id: 4, email: 'd@x' });
    await new Promise((ok) => { t2.oncomplete = ok; });
    expect(await done(db.transaction('f').objectStore('f').getAllKeys())).toEqual([1, 4]);
    expect(() => db.transaction('f').objectStore('f').put({ id: 5 })).toThrow(/read-only/);
    expect(() => t2.objectStore('f').get(1)).toThrow(/finished/);
    expect(() => db.transaction('nope')).toThrow(/no object store/);
    expect(() => w.IDBKeyRange.bound(3, 1)).toThrow();
    expect(w.indexedDB.cmp([1, 'a'], [1, 'b'])).toBe(-1);
    expect([w.indexedDB.cmp(5, '5'), w.indexedDB.cmp(new Date(0), 1), w.indexedDB.cmp('b', 'a')]).toEqual([-1, 1, 1]);
  });

  it('opens again at the version it has, refuses a lower one, and deletes', async () => {
    const { window: w } = sandboxed();
    (await opened(w)).close();
    const again = await done<W>(w.indexedDB.open('d'));
    expect([again.version, [...again.objectStoreNames]]).toEqual([10, ['f']]);
    await expect(done(w.indexedDB.open('d', 5))).rejects.toMatchObject({ name: 'VersionError' });
    expect(await w.indexedDB.databases()).toEqual([{ name: 'd', version: 10 }]);
    await done(w.indexedDB.deleteDatabase('d'));
    expect(await w.indexedDB.databases()).toEqual([]);
  });

  it('is what the libraries check it is', async () => {
    const { window: w } = sandboxed();
    const req = w.indexedDB.open('i');
    expect(req instanceof w.IDBOpenDBRequest && req instanceof w.IDBRequest).toBe(true);
    req.onupgradeneeded = () => req.result.createObjectStore('s').createIndex('n', 'n');
    const db = await done<W>(req), tx = db.transaction('s', 'readwrite'), st = tx.objectStore('s');
    st.put({ n: 1 }, 'k');
    const c = await done<W>(st.index('n').openCursor());
    expect([db instanceof w.IDBDatabase, tx instanceof w.IDBTransaction, st instanceof w.IDBObjectStore, st.index('n') instanceof w.IDBIndex, c instanceof w.IDBCursorWithValue, w.IDBKeyRange.only(1) instanceof w.IDBKeyRange]).toEqual([true, true, true, true, true, true]);
    expect([c.key, c.primaryKey, c.value]).toEqual([1, 'k', { n: 1 }]);
  });
});
