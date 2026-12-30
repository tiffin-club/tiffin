import { createHash } from 'node:crypto';
import { vi } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { PHONE } from '../src/make/critic.js';
import { pages, publishPage } from '../src/page/bundle.js';
import { checkPage } from '../src/page/checks.js';
import { rememberPreview } from '../src/page/previewed.js';
import { d1 } from './d1.js';

/* A place with a box and a looks queue, on a faked clock: `phone` and `rest` are how long the box takes for the phone and for the other screens. */
export const ORIGIN = 'https://staging.tiffin.club';
const T = 'a'.repeat(32), COOKIE = 'tok1tok1tok1tok1', PIC = '/9j/' + 'A'.repeat(8000);
export const html = (word = 'Front', script = ''): string => `<!doctype html><html><head><title>Banff</title></head><body><section class="face front"><h1>${word}</h1></section><section class="face back"><a href="https://example.com">s</a></section><script>window.tiffinTime=function(t,d){}${script}</script></body></html>`;
/** The hashes under way: real work the faked clock must not run past, however slow the machine is. */
let hashing = 0;
const digest = crypto.subtle.digest.bind(crypto.subtle);
crypto.subtle.digest = (...a) => { hashing++; return digest(...a).finally(() => { hashing--; }); };
/** Real time for what is not on the faked clock (hashing, the test's D1) to come to rest between two steps of it. */
const still = ((real) => async () => { do await new Promise<void>((r) => { real(r, 2); }); while (hashing); })(setTimeout);
export const fakeClock = (): void => { vi.useFakeTimers({ now: Date.UTC(2026, 11, 19, 20), toFake: ['Date', 'setTimeout', 'clearTimeout'] }); };

export interface Box { phone: number; rest: number; errors?: string[]; late?: string; /** No page is answered; `heavy`: none but an empty one. */ down?: boolean | 'heavy' }
/** The JSON of a look's request: whole, or behind its length where the page's files follow raw (src/make/box.ts). */
const head = async (b: string | ReadableStream<Uint8Array>): Promise<string> => {
  if (typeof b === 'string') return b;
  const all = await new Response(b).arrayBuffer();
  return new TextDecoder().decode(new Uint8Array(all, 4, new DataView(all).getUint32(0)));
};
export function world(b: Box, more: Record<string, unknown> = {}) {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), notes = new Map<string, Record<string, string> | undefined>(), waits: Promise<unknown>[] = [], sent: { look: string; delay?: number }[] = [], n = { calls: 0 };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_1', 'a@x.example', 'A', '', 1)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'g_1', 'c_1', ?)").run(createHash('sha256').update(T).digest('hex'), Date.now() + 90 * 86_400_000);
  raw.prepare("INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, 'g_1', ?)").run(createHash('sha256').update(COOKIE).digest('hex'), Date.now() + 90 * 86_400_000);
  const text = (k: string): string => new TextDecoder().decode(kept.get(k));
  const R2 = {
    put: async (k: string, v: unknown, o?: { customMetadata?: Record<string, string> }) => { notes.set(k, o?.customMetadata); kept.set(k, typeof v === 'string' ? new TextEncoder().encode(v) : new Uint8Array(v as ArrayBuffer)); return {}; },
    get: async (k: string) => (kept.has(k) ? { text: async () => text(k), json: async () => JSON.parse(text(k)), arrayBuffer: async () => kept.get(k)!.slice().buffer, body: new Blob([kept.get(k)!.slice()]).stream(), size: kept.get(k)!.length, httpMetadata: {} } : null),
    head: async (k: string) => (kept.has(k) ? { customMetadata: notes.get(k) } : null),
    delete: async (k: string | string[]) => { for (const one of [k].flat()) kept.delete(one); },
    list: async ({ prefix }: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key, size: kept.get(key)!.length })) }),
  } as unknown as R2Bucket;
  const CSIDE = { fetch: async (_u: string, init: { body: string | ReadableStream<Uint8Array> }) => {
    const loads = (JSON.parse(await head(init.body)) as { loads: { viewport: { width: number }; steps: unknown[] }[] }).loads, phone = loads[0]!.steps.length === PHONE.steps.length;
    // The empty page the system's health is asked with (src/page/checks.ts), which takes the box no time.
    if (!loads[0]!.steps.length) return b.down === true ? new Response('', { status: 504 }) : Response.json({ outs: [{ ok: true, outputs: [], errors: [] }] });
    n.calls++;
    await new Promise((r) => setTimeout(r, phone ? b.phone : b.rest));
    if (b.down) return new Response('', { status: 504 });
    const SAME: Record<string, unknown> = { p1: PIC, p2: PIC + 'B', p3: PIC + 'C', p4: PIC + 'D', frames: 5 };
    // The clock's picture for a card (critic.ts `frontOf`): one phone screen, shot at 1.5 s and at 6 s.
    if (!phone && loads.length === 1 && loads[0]!.viewport.width === 390) return Response.json({ outs: [{ ok: true, outputs: [true, PIC, true, PIC], errors: [] }] });
    // What only another screen shows: a blank canvas on it, which never plays.
    const blank = b.late ? [{ kind: b.late, selector: 'canvas', px: '100% blank', css: '' }] : [];
    return Response.json({ outs: loads.map(() => (phone ? { ok: true, outputs: PHONE.names.map((k) => SAME[k] ?? null), errors: b.errors ?? [] } : { ok: true, outputs: [true, blank, true, []] })) });
  } } as unknown as Fetcher;
  const env = { DB: db, R2, CSIDE, APP_ORIGIN: ORIGIN, WAIT: (p: Promise<unknown>) => { waits.push(p); }, LOOKS: { send: async (m: { look: string }, o?: { delaySeconds?: number }) => { sent.push({ look: m.look, delay: o?.delaySeconds }); } }, ...more } as never;
  /** Runs `work` on the faked clock: what it answered and after how long. */
  const timed = async <R>(work: () => Promise<R>): Promise<{ out: R; ms: number }> => {
    const t0 = Date.now(); let ms = -1;
    const p = work().then((out) => { ms = Date.now() - t0; return out; });
    for (let i = 0; i < 400 && ms < 0; i++) { await still(); await vi.advanceTimersByTimeAsync(500); }
    return { out: await p, ms };
  };
  const put = (extra: Record<string, unknown> = {}, by = 'person') => timed(() => publishPage(env, 'g_1', { subject: 'Banff', title: 'Banff', html: html(), ...extra }, fetch, by));
  const call = (name: string, args: Record<string, unknown>) => timed(async () => {
    // preview_page had played this page first (publish_page of an app's page is refused until then: src/page/previewed.ts).
    if (name === 'publish_page') await rememberPreview(db, 'g_1', { html: args.html, data: args.data, assets: args.assets });
    return ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }), env)).json()) as { result: { isError?: boolean; content: { text: string }[]; structuredContent?: Record<string, unknown> } }).result;
  });
  /** The app's own API and what a page plays: its maker's, or with `who` null someone signed out. */
  const web = async (path: string, init: { method?: string; body?: string; headers?: Record<string, string> } = {}, who: 'maker' | null = 'maker'): Promise<Response> =>
    (await pages(new Request(ORIGIN + path, { ...init, headers: { 'x-tiffin': '1', ...(init.body ? { 'content-length': String(init.body.length) } : {}), ...(who ? { cookie: 'tf_sess=' + COOKIE } : {}), ...init.headers } }), env))!;
  const row = (id: string) => raw.prepare('SELECT state, tries, paid, lounge FROM page_checks WHERE page_id = ?').get(id) as { state: string; tries: number; paid: number; lounge: number } | undefined;
  const page = (id: string) => raw.prepare('SELECT lounge_at, cover FROM pages WHERE id = ?').get(id) as { lounge_at: number | null; cover: string | null };
  const count = (t: string): number => (raw.prepare(`SELECT COUNT(*) AS n FROM ${t}`).get() as { n: number }).n;
  let taken = 0;
  /** What follows an answer: what the Worker still runs, then the looks the queue was told of before now, each when it is due. */
  const rest = () => timed(async () => {
    await Promise.all(waits.splice(0));
    const due = sent.slice(taken).filter((m) => m.look); taken = sent.length;
    for (const m of due) { if (m.delay) await new Promise((r) => setTimeout(r, m.delay! * 1000)); await checkPage(env, m.look); }
  });
  return { db, raw, env, kept, sent, n, b, put, call, web, text, row, page, count, rest, timed, looks: () => (raw.prepare("SELECT n FROM spend WHERE key = 'look:g_1'").get() as { n: number } | undefined)?.n ?? 0 };
}
