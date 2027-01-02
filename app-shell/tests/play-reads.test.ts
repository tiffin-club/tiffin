import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FILES_MS } from '../src/page/playing.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * A play asks the database once for the page's html and nothing more for its files, asked a moment later. What stops a page
 * stops its html at once and its files within FILES_MS (src/page/playing.ts).
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });
type W = ReturnType<typeof world>;

/** Each time the database is asked, whole. */
function counted(w: W): { n: number } {
  const c = { n: 0 }, real = w.db.prepare.bind(w.db), batch = w.db.batch.bind(w.db);
  const wrap = (s: D1PreparedStatement): D1PreparedStatement => new Proxy(s, { get: (t, k) => {
    const f = Reflect.get(t, k) as unknown;
    if (k === 'bind') return (...a: unknown[]) => wrap((f as (...a: unknown[]) => D1PreparedStatement)(...a));
    return ['first', 'all', 'run', 'raw'].includes(String(k)) ? (...a: unknown[]) => { c.n++; return (f as (...a: unknown[]) => unknown)(...a); } : f;
  } });
  w.db.prepare = (q: string) => wrap(real(q));
  w.db.batch = ((s: D1PreparedStatement[]) => { c.n++; return batch(s); }) as typeof w.db.batch;
  return c;
}
const five = ['a.png', 'b.png', 'c.png', 'd.png', 'e.png'];
const made = async (lounge: boolean): Promise<{ w: W; id: string; base: string }> => {
  const w = world({ phone: 0, rest: 0 }, { CSIDE: undefined, VAULT_SECRET: Buffer.alloc(32, 7).toString('base64') });
  const body = html().replace('</section>', five.map((f) => `<img src="${f}" alt="">`).join('') + '</section>');
  const assets = five.map((name, n) => ({ name, base64: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, n]).toString('base64') }));
  const id = ((await w.put({ html: body, assets })).out[0] as { id: string }).id;
  if (lounge) w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
  const page = await (await w.web(`/play/${id}`)).text();
  return { w, id, base: page.match(/<base href="([^"]+)"/)![1]! };
};

describe('a page of five files, played', () => {
  it.each([['in the Lounge, by someone signed out', true, null], ['of one\'s own, signed in', false, 'maker']] as const)('%s, asks the database once', async (_, lounge, who) => {
    const { w, id, base } = await made(lounge), c = counted(w);
    // In the tongue its viewer reads, as the app asks for it.
    const r = await w.web(`/play/${id}?hl=en`, {}, who);
    expect([r.status, c.n]).toEqual([200, 1]);
    // Its files are asked for by a page with no origin, so with no cookie.
    for (const f of five) expect((await w.web(base + f, {}, null)).status).toBe(200);
    expect(c.n).toBe(1);
    // Opened again later, once more; and files alone, after a while, once for all of them.
    vi.setSystemTime(Date.now() + FILES_MS);
    for (const f of five) expect((await w.web(base + f, {}, null)).status).toBe(200);
    expect(c.n).toBe(2);
  });

  it('has its html on the way while it is asked whether it plays, and gives none of it where it does not', async () => {
    const { w, id } = await made(true), r2 = (w.env as unknown as { R2: R2Bucket }).R2, real = r2.get.bind(r2), asked: string[] = [], prepare = w.db.prepare.bind(w.db), page = `pages/${id}/index.html`;
    r2.get = (async (k: string, o?: never) => { asked.push(k); return real(k, o); }) as typeof r2.get;
    // The database answers only once the html was asked for, or after a while without.
    let before = false;
    const late = (s: D1PreparedStatement): D1PreparedStatement => new Proxy(s, { get: (t, k) => {
      const f = Reflect.get(t, k) as (...a: unknown[]) => unknown;
      return k === 'bind' ? (...a: unknown[]) => late(f(...a) as D1PreparedStatement) : k === 'first' ? async (...a: unknown[]) => { for (let i = 0; i < 20 && !asked.includes(page); i++) await new Promise((ok) => { setImmediate(ok); }); before = asked.includes(page); return f(...a); } : f;
    } });
    w.db.prepare = (q: string) => late(prepare(q));
    expect((await w.web(`/play/${id}`, {}, null)).status).toBe(200);
    expect([before, asked.filter((k) => k === page).length]).toEqual([true, 1]);
    w.raw.prepare('UPDATE pages SET disabled_at = 1 WHERE id = ?').run(id);
    const gone = await w.web(`/play/${id}`, {}, null);
    expect([gone.status, await gone.text()]).toEqual([404, 'Not found']);
  });

  it('gives a file its maker\'s browser asks by its plain name, as a cover in Mine is, and nobody else', async () => {
    const { w, id } = await made(false);
    expect((await w.web(`/play/${id}/assets/a.png`)).status).toBe(200);
    expect((await w.web(`/play/${id}/assets/a.png`, {}, null)).status).toBe(404);
  });

  it('never refuses by what it read a moment ago: a page just put in the Lounge gives its files at once', async () => {
    const { w, id } = await made(false);
    w.raw.prepare('UPDATE pages SET lounge_at = 1 WHERE id = ?').run(id);
    expect((await w.web(`/play/${id}/assets/a.png`, {}, null)).status).toBe(200);
  });

  it('keeps no file for a year whose bytes came after its stamp was read', async () => {
    const { w, id, base } = await made(true), at = Date.now(), r2 = (w.env as unknown as { R2: R2Bucket }).R2, real = r2.get.bind(r2);
    const get = (uploaded: number) => (async (k: string, o?: never) => { const f = await real(k, o); return f && Object.assign(f, { uploaded: new Date(uploaded) }); }) as typeof r2.get;
    r2.get = get(at - 1);
    await w.web(`/play/${id}`, {}, null);
    expect((await w.web(base + 'a.png', {}, null)).headers.get('cache-control')).toContain('immutable');
    r2.get = get(at + 5000);
    expect((await w.web(base + 'a.png', {}, null)).headers.get('cache-control')).toBe('public, max-age=600');
  });
});

describe('a page stopped while it plays', () => {
  const report = (w: W, id: string, by: string, reason: string) => w.raw.prepare('INSERT INTO page_reports (page_id, reporter, reason, note, at) VALUES (?, ?, ?, NULL, ?)').run(id, by, reason, Date.now());
  it.each([
    ['taken down', 404, (w: W, id: string) => w.raw.prepare('UPDATE pages SET disabled_at = 1 WHERE id = ?').run(id)],
    ['put in the Trash', 404, (w: W, id: string) => w.raw.prepare('UPDATE pages SET deleted_at = 1 WHERE id = ?').run(id)],
    ['reported as endangering a child', 451, (w: W, id: string) => report(w, id, 'g_1', 'child')],
    ['taken out of the Lounge', 404, (w: W, id: string) => w.raw.prepare('UPDATE pages SET lounge_at = NULL WHERE id = ?').run(id)],
  ])('%s: its html at once, its files within ten seconds', async (_, status, stop) => {
    const { w, id, base } = await made(true);
    expect(FILES_MS).toBe(10_000);
    expect((await w.web(base + 'a.png', {}, null)).status).toBe(200);
    stop(w, id);
    vi.setSystemTime(Date.now() + FILES_MS);
    expect((await w.web(base + 'a.png', {}, null)).status).toBe(404);
    expect((await w.web(`/play/${id}`, {}, null)).status).toBe(status);
  });
  it('its html is refused with no wait, however lately it played', async () => {
    const { w, id } = await made(true);
    w.raw.prepare('UPDATE pages SET disabled_at = 1 WHERE id = ?').run(id);
    expect((await w.web(`/play/${id}`, {}, null)).status).toBe(404);
  });
});
