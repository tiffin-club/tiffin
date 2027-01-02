import type { Gates } from '../make/verdict.js';

/*
 * A change kept apart until its look passes: the page people play stays as it was, and only its maker sees the change
 * meanwhile. Its files stand at next/{page}/{name}/ as a page's own stand at pages/{page}/ (index.html, sent.html,
 * data.json, assets/…), those it changes alone: the rest are the page's. `change.json` holds what else it says of the
 * page. Which change a page has is `page_checks.next`, and one page has one: a later change is made upon it and takes its
 * place. The name is random, so a file of it is found only by whom it was given to.
 *
 * One that waits for its owner's word (`page_checks.yours`, src/page/confirm.ts) rests: it is not played until they keep it. It is not
 * let go of when another is made upon it: the later one names those under it (`upon`, the nearest first), so it can be undone
 * to them. `look.json` holds what is known of it before that, where the same html and files were played already.
 */
const under = (page: string, name = ''): string => `next/${page}/${name ? name + '/' : ''}`;
export const nextName = (): string => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
/** A file of a change, as its base names it: /play/<page>/…~n<name>/<path>. */
export const NEXT_PATH = /^~n([a-f0-9]{20})\/(.+)$/;

export interface Next { name: string; /** How its look stands; `none` while it waits for its owner's word. */ state: string; /** It waits for its owner's word. */ yours: boolean }
/** The change a page waits for, or that did not pass and is still its maker's to fix; null where there is none. */
export async function nextOf(db: D1Database, page: string): Promise<Next | null> {
  const r = await db.prepare("SELECT next, CASE WHEN yours = 1 THEN 'none' ELSE state END AS state, yours FROM page_checks WHERE page_id = ? AND next IS NOT NULL").bind(page).first<{ next: string; state: string; yours: number }>();
  return r ? { name: r.next, state: r.state, yours: r.yours === 1 } : null;
}

/** A row of page_checks, `c`, whose change stands and waits for its owner's word. */
export const WAITS_FOR_WORD = 'c.next IS NOT NULL AND c.yours = 1';

/** What is known of a change: `looked` where it was played, `passed` once every screen has, or where none is to. */
export interface Look { looked: boolean; passed: boolean; gates: Gates | null; card?: string }
export const keepLook = (r2: R2Bucket, page: string, name: string, look: Look): Promise<unknown> => r2.put(under(page, name) + 'look.json', JSON.stringify(look), { httpMetadata: { contentType: 'application/json' } });
export const dropLook = (r2: R2Bucket, page: string, name: string): Promise<void> => r2.delete(under(page, name) + 'look.json');
export async function lookOf(r2: R2Bucket, page: string, name: string): Promise<Look | null> {
  const o = await r2.get(under(page, name) + 'look.json');
  return o && JSON.parse(await o.text()) as Look;
}
/** The changes under a change, the nearest first. */
export const uponOf = async (r2: R2Bucket, page: string, name: string): Promise<string[]> => (await changeOf<{ upon?: string[] }>(r2, page, name))?.upon ?? [];
/** Whether what is known of a change is enough for it to take the page's place: in the Lounge every screen has played it, elsewhere none has to. */
export const enough = (look: Look | null, lounge: boolean): look is Look => look !== null && (look.passed || !lounge);
/** The change its maker is shown: the page's, or where that did not pass, the one it was made upon. */
export async function shownOf(r2: R2Bucket, page: string, n: Pick<Next, 'name' | 'state'> | null, lounge: boolean): Promise<string | null> {
  if (!n || n.state !== 'failed') return n?.name ?? null;
  const [look, upon] = await Promise.all([lookOf(r2, page, n.name), uponOf(r2, page, n.name)]);
  return enough(look, lounge) ? n.name : upon[0] ?? null;
}

/** A file of the page as the change has it: its own, else the page's. The html as sent is its own or none. */
export async function nextFile(r2: R2Bucket, page: string, name: string | null, path: string): Promise<R2ObjectBody | null> {
  const own = name ? await r2.get(under(page, name) + path) : null;
  return own ?? (name && path === 'sent.html' ? null : r2.get(`pages/${page}/${path}`));
}

export interface NextFile { name: string; type: string; bytes: Uint8Array }
export interface NextBody { html: string; sent: string; data: string | null; assets: readonly NextFile[] }

/** What a change says of the page, beside its files. */
export const putChange = (r2: R2Bucket, page: string, name: string, change: unknown): Promise<unknown> => r2.put(under(page, name) + 'change.json', JSON.stringify(change), { httpMetadata: { contentType: 'application/json' } });

/** Keeps a change, its html last. */
export async function putNext(r2: R2Bucket, page: string, name: string, change: unknown, b: NextBody): Promise<void> {
  const at = under(page, name), as = (contentType: string) => ({ httpMetadata: { contentType } });
  await Promise.all([
    ...b.assets.map((a) => r2.put(`${at}assets/${a.name}`, a.bytes, as(a.type))),
    ...(b.data !== null ? [r2.put(at + 'data.json', b.data, as('application/json'))] : []),
    ...(b.sent !== b.html ? [r2.put(at + 'sent.html', b.sent, as('text/html; charset=utf-8'))] : []),
    putChange(r2, page, name, change),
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
export const nextIndex = (page: string, name: string): string => under(page, name) + 'index.html';
export const nextData = (page: string, name: string): string => under(page, name) + 'data.json';

/** Removes the change named, or every one the page has: one named, so a change kept a moment later is not taken with it. */
export async function dropNext(r2: R2Bucket, page: string, name = ''): Promise<void> {
  const gone = (await namesOf(r2, under(page, name))).map((f) => under(page, name) + f.path);
  if (gone.length) await r2.delete(gone);
}
