/*
 * A change kept apart until its look passes: the page people play stays as it was, and only its maker sees the change
 * meanwhile. Its files stand at next/{page}/{name}/ as a page's own stand at pages/{page}/ (index.html, sent.html,
 * data.json, assets/…), those it changes alone: the rest are the page's. `change.json` holds what else it says of the
 * page. Which change a page has is `page_checks.next`, and one page has one: a later change is made upon it and takes its
 * place. The name is random, so a file of it is found only by whom it was given to.
 */
export interface Held<C> { name: string; change: C }
const under = (page: string, name = ''): string => `next/${page}/${name ? name + '/' : ''}`;
export const nextName = (): string => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
/** A file of a change, as its base names it: /play/<page>/…~n<name>/<path>. */
export const NEXT_PATH = /^~n([a-f0-9]{20})\/(.+)$/;

/** The change a page waits for, or that did not pass and is still its maker's to fix; null where there is none. */
export async function nextOf(db: D1Database, page: string): Promise<{ name: string; state: string } | null> {
  const r = await db.prepare('SELECT next, state FROM page_checks WHERE page_id = ? AND next IS NOT NULL').bind(page).first<{ next: string; state: string }>();
  return r ? { name: r.next, state: r.state } : null;
}

/** A file of the page as the change has it: its own, else the page's. The html as sent is its own or none. */
export async function nextFile(r2: R2Bucket, page: string, name: string | null, path: string): Promise<R2ObjectBody | null> {
  const own = name ? await r2.get(under(page, name) + path) : null;
  return own ?? (name && path === 'sent.html' ? null : r2.get(`pages/${page}/${path}`));
}

export interface NextFile { name: string; type: string; bytes: Uint8Array }
export interface NextBody { html: string; sent: string; data: string | null; assets: readonly NextFile[] }

/** Keeps a change, its html last. */
export async function putNext(r2: R2Bucket, page: string, name: string, change: unknown, b: NextBody): Promise<void> {
  const at = under(page, name), as = (contentType: string) => ({ httpMetadata: { contentType } });
  await Promise.all([
    ...b.assets.map((a) => r2.put(`${at}assets/${a.name}`, a.bytes, as(a.type))),
    ...(b.data !== null ? [r2.put(at + 'data.json', b.data, as('application/json'))] : []),
    ...(b.sent !== b.html ? [r2.put(at + 'sent.html', b.sent, as('text/html; charset=utf-8'))] : []),
    r2.put(at + 'change.json', JSON.stringify(change), as('application/json')),
  ]);
  await r2.put(at + 'index.html', b.html, as('text/html; charset=utf-8'));
}

/** What a change says of the page, without its files; null where it is gone. */
export async function changeOf<C>(r2: R2Bucket, page: string, name: string): Promise<C | null> {
  const o = await r2.get(under(page, name) + 'change.json');
  return o && JSON.parse(await o.text()) as C;
}
/** The change read back whole; null where it is gone. */
export async function readNext<C>(r2: R2Bucket, page: string, name: string): Promise<(NextBody & { change: C }) | null> {
  const at = under(page, name), text = async (p: string): Promise<string | null> => (await (await r2.get(at + p))?.text()) ?? null;
  const [html, sent, data, change] = await Promise.all([text('index.html'), text('sent.html'), text('data.json'), text('change.json')]);
  if (html === null || change === null) return null;
  const assets = await Promise.all((await namesOf(r2, at + 'assets/')).map(async (f): Promise<NextFile | null> => {
    const o = await r2.get(`${at}assets/${f.path}`);
    return o && { name: f.path, type: o.httpMetadata?.contentType ?? 'application/octet-stream', bytes: new Uint8Array(await o.arrayBuffer()) };
  }));
  return { html, sent: sent ?? html, data, change: JSON.parse(change) as C, assets: assets.filter((a) => a !== null) };
}

/** Every file under `at`, by its path from there. */
export async function namesOf(r2: R2Bucket, at: string): Promise<{ path: string; bytes: number }[]> {
  const out: { path: string; bytes: number }[] = [];
  for (let cursor: string | undefined, more = true; more;) {
    const l = await r2.list({ prefix: at, ...(cursor ? { cursor } : {}) });
    out.push(...l.objects.map((o) => ({ path: o.key.slice(at.length), bytes: o.size })));
    more = l.truncated; cursor = l.truncated ? l.cursor : undefined;
  }
  return out;
}
/** The files of the page as the change has them: its own over the page's. */
export async function nextFiles(r2: R2Bucket, page: string, name: string | null): Promise<{ path: string; bytes: number }[]> {
  const all = new Map((await namesOf(r2, `pages/${page}/assets/`)).map((f) => [f.path, f]));
  if (name) for (const f of await namesOf(r2, under(page, name) + 'assets/')) all.set(f.path, f);
  return [...all.values()];
}
export const nextAsset = (page: string, name: string, path: string): string => `${under(page, name)}assets/${path}`;
/** The change's own html, null where the change is gone. */
export const nextHtml = async (r2: R2Bucket, page: string, name: string): Promise<string | null> => (await (await r2.get(under(page, name) + 'index.html'))?.text()) ?? null;
export const nextData = (page: string, name: string): string => under(page, name) + 'data.json';

/** Removes the change named, or every one the page has: one named, so a change kept a moment later is not taken with it. */
export async function dropNext(r2: R2Bucket, page: string, name = ''): Promise<void> {
  const gone = (await namesOf(r2, under(page, name))).map((f) => under(page, name) + f.path);
  if (gone.length) await r2.delete(gone);
}
