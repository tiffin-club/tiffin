import { subscriptions } from './page/subscriptions.js';
import { preflight, twinCors } from './page/twin-cors.js';
import { maintainDue, maintainers } from './page/maintainer.js';
import { pipesDue } from './page/pipes.js';
import { purgeChanges } from './page/changes.js';
import { purgeTrash } from './page/trash.js';
import { goDue, goNow, isGo, type GoMsg } from './page/byitself.js';
import { checkPage, checksDue, isLook, type LookMsg } from './page/checks.js';
import { isView, keepViews, type ViewMsg } from './page/views.js';
import { THREE_DIR } from './play/three.js';
import { once } from './run/lease.js';
import { settle } from './run/retry.js';
import { shootFront } from './tongue/front.js';
import { isFront, isWords, madeIn, makeWords, readsIt, wordsDue, type FrontMsg, type WordsMsg } from './tongue/keep.js';
import { followDue } from './tongue/sent.js';
import { linkIn, loungeIn, saying } from './tongue/shown.js';
import type { EngineEnv } from './tongue/translate.js';
import { isTongue, tongueWanted, type Tongue } from './tongue/which.js';
import { metered, type MeterEnv } from './make/meter.js';
import { tracks } from './track/track.js';
import { loungeSince, pages, placeOf } from './page/bundle.js';
import { asks } from './ask/asks.js';
import { given } from './ask/says.js';
import { feed } from './page/feed.js';
import { membership } from './membership/membership.js';
import { polar, type PolarEnv } from './membership/polar.js';
import type { MembershipEnv } from './membership/tier.js';
import { stewards, type StewardEnv } from './page/steward.js';
import { saving } from './page/saved.js';
import { tiffins } from './track/align.js';
import type { RunMsg, RunsEnv } from './run/runs.js';
import { beat, isBeat, beatOf, looksAnswer, type BeatMsg } from './beat/beat.js';
import { FONT_DIR, deviceHan } from './play/fonts.js';
import { KIT_CSS_PATH, KIT_JS_PATH } from './play/microkit.js';
import { shellCsp, SHELL_PERMISSIONS } from './shell.js';
// Hearing is part of the app's own origin now, not an agent-version experiment alone: Tiffin TV at /tv speaks (web/src/tv/useVoice.ts →
// web/src/hearing.ts → this route). With no ELEVENLABS_API_KEY or HEAR_DAY_SECONDS set it answers 404 NOT_HERE (src/hear/hear.ts), so
// production, which sets neither, carries it dark; staging sets the day and hold.
import { hear } from './hear/hear.js';
import { tv, tvCors, tvPreflight } from './tv/tv.js';
import { appManifestOf, homeScreenOf, MANIFEST_PATH, mayKeep } from './page/homescreen.js';
import { PAGE, sharedShell, workOf } from './page/share.js';
import { canSee, secretMissing } from './page/link.js';
import { siblingsOf, twin, type GateEnv } from './gate.js';
import { account, personOf, type AccountEnv } from './account/auth.js';
import { carried } from './carried/carried.js';
import { openHost } from './carried/open.js';
import { visitsDue } from './carried/keeps.js';
import type { TalkEnv } from './model/talk.js';
import { forgetOld } from './model/lines.js';
import { forgetPaces, pace } from './beat/pace.js';
import { GOOGLE_DIR, googleFontFile } from './play/googlefonts.js';
import { backfillPrints, movePrints } from './page/origin.js';
import { wrote } from './page/near.js';
import { weighDue } from './page/weight.js';
import { slidesDue } from './page/slides.js';
import { coverMissing, firstMissing, widen } from './page/covers.js';
import { SHARE_TARGET } from './connector/filein.js';
import type { BellEnv } from './connector/bell.js';
import { connector } from './connector/routes.js';
import type { MoreTools } from './connector/more.js';
import { finishWith, mayStill } from './connector/mcp/send.js';
import { missesTick, noteOf, noting } from './connector/misses.js';
import { pairsTick } from './connector/pair.js';
import { runDrop } from './connector/uploads.js';
import { isDrop, type DropMsg } from './connector/drop.js';
import { youtube } from './out/youtube.js';
import { marks } from './marks/marks.js';
import { signals } from './marks/signals.js';
import type { SquirrelEnv } from './squirrel/routes.js';
import { reports } from './page/report.js';
import { legal, type LegalEnv } from './page/legal.js';
import { comments } from './marks/comments.js';
import { profile } from './account/profile.js';
import type { HearEnv } from './hear/hear.js';
import { tuned } from './admin/settings.js';

/*
 * tiffin-app on app.tiffin.club: the app page (built from web/ into dist/, served as static files), the pages it
 * plays, and what the app asks for.
 */
// The icon on a home screen: the mark on the app's own dark, small enough to sit inside a maskable icon's circle.
const ICONS = ['192', '512'].flatMap((n) => ['any', 'maskable'].map((purpose) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose })));
const MANIFEST = JSON.stringify({ name: 'tiffin', short_name: 'tiffin', description: 'A social feed you can touch', start_url: '/', display: 'standalone', background_color: '#111112', theme_color: '#111112', lang: 'en', share_target: SHARE_TARGET, icons: ICONS });
/** The manifest of the work an address names (src/page/homescreen.ts); null where it names none, or none this person may be told of. */
async function workManifest(request: Request, env: Env, url: URL): Promise<Response | null> {
  const id = url.searchParams.get('p') ?? '', k = url.searchParams.get('k'), f = url.searchParams.get('f');
  if (!env.DB || !PAGE.test(id)) return null;
  const db = env.DB, work = await workOf(db, id, placeOf(env));
  if (!work || !(await mayKeep({ ...env, DB: db }, work, k, f, async () => (await personOf(request, db))?.id ?? null))) return null;
  // Its name as its link's page says it: in their tongue where it has one, and as it was written on its owner's own.
  const to = work.lounge_at !== null || k ? tongueWanted(request.headers.get('accept-language')) : null, told = to ? (await madeIn(db, [id], to).catch(() => null))?.get(id)?.title : undefined;
  const on = await homeScreenOf(env, work, k), open = work.lounge_at !== null && !k;
  return new Response(appManifestOf(work, told ?? work.title, on, ICONS), { headers: { 'content-location': on.manifest, 'cache-control': open ? 'public, max-age=300' : 'private, no-store', vary: 'accept-language' } });
}
const MARKS = new Set(['/wordmark.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/hermes.png', '/look.js']);

/** The hardening every public tiffin worker carries. Pages are framed by the app, so they skip the framing deny. */
const HSTS = { 'strict-transport-security': 'max-age=31536000; includeSubDomains; preload' };
const PUBLIC = { ...HSTS, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()' };

/** What the queues carry. */
type Told = RunMsg | BeatMsg | DropMsg | LookMsg | GoMsg | ViewMsg | WordsMsg | FrontMsg;

/** What the worker is given. Production sets none of the staging names. */
export interface Env extends GateEnv, BellEnv, AccountEnv, TalkEnv, RunsEnv, MeterEnv, HearEnv, SquirrelEnv, LegalEnv, EngineEnv, StewardEnv, MembershipEnv, PolarEnv { /** 'on' where a request is carried with nobody signed in (src/carried/visit.ts). */ VISITS?: string; /** The host where an AI makes with nobody signed in (src/carried/open.ts). */ OPEN_HOST?: string; /** The translations queue (src/tongue/keep.ts). */ WORDS?: Queue<WordsMsg | FrontMsg>; /** The tools a place adds to the connector's own (src/connector/more.ts). */ MORE?: readonly MoreTools[]; VIEWS?: Queue<ViewMsg>; APP_ORIGIN?: string; DB?: D1Database; R2?: R2Bucket; ASSETS: Fetcher; /** The commit deployed, set by the release (.github/workflows/release.yml). */ RELEASE?: string; /** The looks queue (src/page/checks.ts). */ LOOKS?: Queue<LookMsg>; /** A twin's Lounge start, ms (loungeSince, src/page/bundle.ts). */ LOUNGE_SINCE?: string; /** A twin's day's makes, pages and uploads (wrangler.toml's env vars, #597 and the uploads); production sets none. */ MAKES_PER_DAY?: string; PAGES_PER_DAY?: string; UPLOADS_PER_DAY?: string; /** Who may open /admin (src/admin/settings.ts), set on the Worker by hand. */ ADMIN_EMAILS?: string; /** Which Worker on a shared D1 this is: 'hermes' on hermes.tiffin.club (src/page/bundle.ts placeOf). */ PLACE?: string }

/**
 * A static file of the app with the public hardening; the hashed build files are kept for a year. Most of them go out from the edge without the
 * Worker (wrangler.toml [assets]), with the same headers from web/public/_headers: tests/static-headers.test.ts holds the two together.
 */
async function asset(request: Request, env: Env, path: string, extra: Record<string, string> = {}): Promise<Response> {
  const r = await env.ASSETS.fetch(new Request(new URL(path, request.url), { method: 'GET' }));
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries({ ...PUBLIC, ...extra })) h.set(k, v);
  // The rules of web/public/_headers are on what is missing too: never kept, or a phone that asks between two releases has it as missing for a year.
  if (!r.ok) h.set('cache-control', 'no-store');
  // The page kit is not hashed: an hour, so a change to it reaches pages soon.
  if (path.startsWith('/assets/') && r.ok) h.set('cache-control', path === KIT_JS_PATH || path === KIT_CSS_PATH ? 'public, max-age=3600' : 'public, max-age=31536000, immutable');
  // The app's own sounds (tools/sound/ingest-suno.mjs) are not hashed either: an hour, so a new take reaches the app soon.
  if (path.startsWith('/sounds/') && r.ok) h.set('cache-control', 'public, max-age=3600');
  // Named by its content (vite.config.ts): a changed look.js is a new address.
  if (path === '/look.js' && r.ok && /^\?v=[0-9a-f]{10}$/.test(new URL(request.url).search)) h.set('cache-control', 'public, max-age=31536000, immutable');
  // A page plays with no origin, so it reads the typefaces it is given (src/play/fonts.ts) across origins.
  // three.js is imported as a module by a page with no origin, which asks across origins (src/play/three.ts).
  if ((path.startsWith(FONT_DIR) || path.startsWith(THREE_DIR)) && r.ok) { h.set('access-control-allow-origin', '*'); h.set('cross-origin-resource-policy', 'cross-origin'); }
  return new Response(r.body, { status: r.status, headers: h });
}

/** The Worker's three ends, as Cloudflare calls them. */
export interface AppWorker {
  fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response>;
  scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void>;
  queue(batch: MessageBatch<Told>, env: Env): Promise<void>;
}
/** What a place adds to the core; staging and production add nothing (src/core.ts), Hermes adds the experiments (src/worker.ts). */
export interface More {
  /** Tools for the connector (src/connector/more.ts). */ tools?: readonly MoreTools[];
  /** Its own addresses; null for anything else. */ routes?(request: Request, env: Env): Promise<Response | null>;
  /** What it does on the clock's tick; a place on another's data does this alone (src/page/place.ts). */ clock?(env: Env, ctx: ExecutionContext): void;
  /** Whether its clock keeps tiffins with a model, which moves their pipes too (src/keep/keeper.ts). */ keeps?(env: Env): boolean;
  /** One run off the queue, acknowledged or tried again by it. */ run?(env: Env, m: Message<RunMsg>): Promise<void>;
}

/** The app's Worker: the core, and what a place adds to it. It imports no experiment, so a place that adds none carries none (tests/core.test.ts). */
export function appOf(more: More = {}): { handle: (request: Request, env: Env) => Promise<Response>; worker: AppWorker } {
  const here = (env: Env): Env => (more.tools ? { ...env, MORE: more.tools } : env);

  async function handle(request: Request, env: Env): Promise<Response> {
    env = here(env);
    const url = new URL(request.url);
    // Always 200 with the release (the release workflows read it), and ok: whether the system beat lately and
    // its looks are answered (src/beat/beat.ts).
    // It answers anyone, so it never says how it beat, nor the C-Side day.
    if (url.pathname === '/api/health') {
      // Production without VAULT_SECRET is not ok, and says so: the release does not promote onto it (S3, release.yml).
      const beat = env.DB ? await beatOf(env.DB) : null, seen = env.DB ? await looksAnswer(env.DB) : true, missing = await secretMissing(env);
      return Response.json({ ok: !missing && seen && (beat ? beat.ok : true), ...(missing ? { code: 'SECRET_MISSING' } : {}), release: env.RELEASE ?? null }, { headers: { 'cache-control': 'no-store', ...PUBLIC } });
    }
    // The app origin keeps no /admin, /admin/app.js or /api/admin: they answer 404 to everyone, signed in or not.
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/') || url.pathname === '/api/admin') {
      return new Response('Not found', { status: 404, headers: { 'cache-control': 'no-store' } });
    }
    if (url.pathname === MANIFEST_PATH) {
      const r = (url.searchParams.has('p') ? await workManifest(request, env, url) : null) ?? new Response(MANIFEST, { headers: { 'cache-control': url.search ? 'private, no-store' : 'public, max-age=300' } });
      for (const [h, v] of Object.entries({ ...PUBLIC, 'content-type': 'application/manifest+json; charset=utf-8' })) r.headers.set(h, v);
      return r;
    }
    const plays = url.pathname.startsWith('/play/');
    const answered = (await carried(request, env)) ?? (await account(request, env)) ?? (await connector(request, env)) ?? (await tracks(request, env)) ?? (await tiffins(request, env)) ?? (await subscriptions(request, env)) ?? (await maintainers(request, env)) ?? (await marks(request, env)) ?? (await signals(request, env)) ?? (await pace(request, env)) ?? (await reports(request, env)) ?? (await legal(request, env)) ?? (await comments(request, env)) ?? (await profile(request, env)) ?? (await stewards(request, env)) ?? (await membership(request, env)) ?? (await polar(request, env)) ?? (await youtube(request))
      // What a place adds comes before the lists and saving: a place with stores answers those with the stores in them.
      ?? (await more.routes?.(request, env)) ?? (await tv(request, env)) ?? (await hear(request, env)) ?? (await asks(request, env)) ?? (await given(request, env)) ?? (await pages(request, env)) ?? (await feed(request, env)) ?? (await saving(request, env));
    if (answered) {
      for (const [k, v] of Object.entries(plays ? HSTS : PUBLIC)) answered.headers.set(k, v);
      wrote(request, answered);
      return answered;
    }
    if (plays) return new Response('Not found', { status: 404 });
    // What a program asks for and is not here is said to be missing, never answered with the app's page.
    if (url.pathname.startsWith('/api/')) return Response.json({ error: 'NOT_FOUND' }, { status: 404, headers: { 'cache-control': 'no-store', ...PUBLIC } });
    if (url.pathname.startsWith('/hermes/') || url.pathname.startsWith('/claude/')) return new Response('Not found', { status: 404, headers: PUBLIC });
    // Google Fonts tiffin keeps for pages (src/play/googlefonts.ts): from R2, not the build's files.
    if (url.pathname.startsWith(GOOGLE_DIR)) { const r = await deviceHan(url, (await googleFontFile(env.R2, url.pathname))!); for (const [k, v] of Object.entries(PUBLIC)) r.headers.set(k, v); return r; }
    if (url.pathname.startsWith(FONT_DIR)) return deviceHan(url, await asset(request, env, url.pathname));
    if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/sounds/') || MARKS.has(url.pathname)) return asset(request, env, url.pathname);
    // Tiffin TV (web/tv.html → dist/tv.html, web/src/tv/): its own lean-back shell, under the app's same policy (the sandboxed
    // pages it frames are still this origin's alone; nothing of the CSP is loosened). /tv and everything under it (/tv/pair) are
    // the shell's own routes, read by the client. Asked for as /tv, which the assets binding serves as tv.html (html_handling).
    if (url.pathname === '/tv' || url.pathname.startsWith('/tv/')) {
      const tv = await asset(request, env, '/tv', { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': shellCsp(url.origin, siblingsOf(env)), 'referrer-policy': 'no-referrer', 'permissions-policy': SHELL_PERMISSIONS });
      return tv.ok ? tv : new Response('Not found', { status: 404, headers: { ...PUBLIC, 'cache-control': 'no-store' } });
    }
    if (url.pathname !== '/') return Response.redirect(url.origin + '/', 302);
    // A place in the Lounge (/?at=, web/src/stand.ts) that names a work the Lounge does not have: that work's own address, which opens it or says why not.
    const at = url.searchParams.has('p') ? null : url.searchParams.get('at');
    if (at && env.DB && PAGE.test(at) && !(await workOf(env.DB, at, placeOf(env)))?.lounge_at) return Response.redirect(`${url.origin}/?p=${at}`, 302);
    // The page says the tongue of what plays in it, so that a viewer's browser translates it (src/tongue/shown.ts). What that takes is asked for first: nothing waits for it after another read.
    const to = env.DB ? tongueWanted(request.headers.get('accept-language')) : null, id = url.searchParams.get('p'), k = url.searchParams.get('k');
    let viewer: Promise<string | null> | null = null;
    const viewerOf = (): Promise<string | null> => viewer ??= env.DB ? personOf(request, env.DB).then((p) => p?.id ?? null) : Promise.resolve(null);
    const lounge = (): Promise<Tongue | null> => (to ? loungeIn(env.DB!, to, placeOf(env), loungeSince(env), env.WAIT) : Promise.resolve(null));
    const link = to && id && PAGE.test(id) ? linkIn(env.DB!, env.R2, id, to) : null, home = id ? null : lounge();
    if (link) viewerOf().catch(() => null);
    const shell = await asset(request, env, '/', { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': shellCsp(new URL(request.url).origin, siblingsOf(env)), 'referrer-policy': 'no-referrer', 'permissions-policy': SHELL_PERMISSIONS });
    if (!shell.ok) return shell;
    // A link to one page names that page where it is sent (src/page/share.ts); its body is no longer the file's, nor its tag.
    let named = id ? await sharedShell(await shell.clone().text(), env.DB, id, env.APP_ORIGIN ?? url.origin, env.PLACE ?? '',
      async (row) => canSee(env, row, await viewerOf(), k), k,
      async (row) => (link && readsIt(row, await viewerOf(), k) ? link(row) : null),
      (row) => homeScreenOf(env, row, k)) : null;
    if (!named) { const tongue = await (home ?? lounge()); if (tongue) named = saying(await shell.clone().text(), tongue); }
    if (!named) return shell;
    const h = new Headers(shell.headers);
    h.delete('etag'); h.delete('content-length'); h.set('vary', 'accept-language');
    return new Response(named, { status: 200, headers: h });
  }

  const worker = {
    async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
      // What goes on after the answer, such as making an approved essay's voice (src/squirrel/commands.ts).
      const wait = ctx && ((p: Promise<unknown>): void => { ctx.waitUntil(p); });
      env = metered(await tuned(env, wait));
      if (wait) env = { ...env, WAIT: wait };
      // A host of its own, with nothing of the app on it.
      const open = await openHost(request, here(env));
      if (open) { for (const [k, v] of Object.entries(PUBLIC)) open.headers.set(k, v); return open; }
      return tvCors(request, twin(twinCors(request, env, tvPreflight(request) ?? preflight(request, env) ?? await handle(request, env)), env));
    },
    /** The clock's tick (wrangler.toml triggers): what tiffin does for its pages on its own, then what the place adds. */
    async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
      env = metered(await tuned(env));
      // Pages whose data comes from an API are moved by their pipes, a day apart (src/page/pipes.ts): each place's own, so before the next line.
      if (env.DB && env.R2 && !more.keeps?.(env)) ctx.waitUntil(once(env.DB, 'pipes' + (env.PLACE ?? ''), () => pipesDue(env)).then((d) => { if (d?.length) console.log(JSON.stringify({ event: 'piped', tiffins: d.length, moved: d.reduce((n, x) => n + x.moved, 0), unread: d.filter((x) => !x.read).map((x) => x.tiffin) })); }));
      // Hermes stands on staging's data, which staging's clock keeps for both.
      if (env.PLACE) { more.clock?.(env, ctx); return; }
      // The beat (src/beat/beat.ts): one beat a tick, through the queue when there is one, so the queue is checked too.
      if (env.DB) ctx.waitUntil(env.RUNS ? (env.RUNS as unknown as Queue<BeatMsg>).send({ beat: 'weather' }) : beat(env));
      // The talk is kept 30 days (src/model/lines.ts).
      if (env.DB) ctx.waitUntil(Promise.all([forgetOld(env.DB), forgetPaces(env.DB)]));
      // Each job below takes a lease first (src/run/lease.ts): one still running from the last tick is not started beside itself.
      const db = env.DB;
      // A kept page with no picture for its card is shot as the look shoots a front (src/page/covers.ts); C-Side only.
      if (db && env.CSIDE) ctx.waitUntil(once(db, 'covers', async () => { const c = await coverMissing(env); return { covers: c, ...(!c.left && !c.down ? { wide: await widen(env), firsts: await firstMissing(env) } : {}) }; }).then((done) => {
        for (const [event, c] of Object.entries(done ?? {})) if (c.shot.length || c.failed.length || c.down) console.log(JSON.stringify({ event, shot: c.shot.length, failed: c.failed, left: c.left, ...(c.down ? { down: c.down } : {}) }));
      }));
      if (db && env.CSIDE) ctx.waitUntil(once(db, 'slides', () => slidesDue(env)).then((d) => { if (d && (d.shot.length || d.failed.length || d.down)) console.log(JSON.stringify({ event: 'slides', ...d, shot: d.shot.length })); }));
      // Pages that wait for a look are played, oldest first (src/page/checks.ts).
      if (db && env.CSIDE && env.R2) ctx.waitUntil(once(db, 'looks-due', () => checksDue(env)).then((d) => { if (d?.looked.length) console.log(JSON.stringify({ event: 'looks_due', looked: d.looked, left: d.left })); }));
      // Works whose ten minutes are over and whose message was lost go to the Lounge (src/page/byitself.ts).
      if (db && env.R2) ctx.waitUntil(once(db, 'lounge-due', () => goDue(env)).then((d) => { if (d?.length) console.log(JSON.stringify({ event: 'lounge_by_itself', pages: d.length })); }));
      // Works somebody opened whose translation is still to make (src/tongue/keep.ts).
      if (db && env.R2) ctx.waitUntil(once(db, 'words-due', () => wordsDue(env)).then((d) => { if (d?.length) console.log(JSON.stringify({ event: 'words_due', pages: d.length })); }));
      // Works whose translations a change left behind (src/tongue/sent.ts).
      if (db && env.R2) ctx.waitUntil(once(db, 'words-follow', () => followDue(env)).then((d) => { if (d?.length) console.log(JSON.stringify({ event: 'words_follow', pages: d.length })); }));
      // The lines a page's changes were told in, past their keeping (src/page/changes.ts); its versions all stay (src/page/versions.ts).
      if (db) ctx.waitUntil(once(db, 'changes', () => purgeChanges(db)));
      // A page 30 days in the Trash is erased (src/page/trash.ts).
      // Pages from before prints were kept get theirs, a few a time (src/page/origin.ts).
      if (db && env.R2) ctx.waitUntil(once(db, 'prints', () => backfillPrints({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'prints_backfilled', pages: n })); }));
      if (db && env.R2) ctx.waitUntil(once(db, 'prints-move', () => movePrints({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'prints_moved', prints: n })); }));
      // What pages weigh, where it was never read or they changed since (src/page/weight.ts).
      if (db && env.R2) ctx.waitUntil(once(db, 'weigh', () => weighDue({ DB: db, R2: env.R2! })).then(() => undefined));
      if (db && env.R2) ctx.waitUntil(once(db, 'trash', () => purgeTrash({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'trash_purged', pages: n })); }));
      // Visits nobody kept in seven days are erased, with all they made (src/carried/visit.ts).
      if (db && env.R2) ctx.waitUntil(once(db, 'visits', () => visitsDue({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'visits_erased', people: n })); }));
      // Uploads that did not go up are kept 30 days, and one never finished is kept as that (src/connector/misses.ts).
      if (db) ctx.waitUntil(once(db, 'misses', () => missesTick({ DB: db, R2: env.R2 })));
      // Why a pairing code let nobody in is kept as long (src/connector/pair.ts).
      if (db) ctx.waitUntil(once(db, 'pair-misses', () => pairsTick(db)));
      // Wakes nobody answered are closed, and pages an agent comes to on a schedule are woken (src/page/maintainer.ts).
      if (db) ctx.waitUntil(once(db, 'maintain', () => maintainDue(env)).then((m) => { if (m && (m.woken.length || m.expired)) console.log(JSON.stringify({ event: 'maintained', ...m })); }));
      more.clock?.(env, ctx);
    },
    /** The queues' consumer. A beat that fails is not retried: the next tick beats again, and health says the beat is late. */
    async queue(batch: MessageBatch<Told>, env: Env): Promise<void> {
      // Views come many at once, and are written at once (src/page/views.ts): all of them, or all again later.
      const views = batch.messages.map((m) => m.body).filter(isView);
      if (views.length && env.DB) {
        const db = env.DB, attempts = Math.max(...batch.messages.map((m) => m.attempts ?? 1));
        await settle({ body: null, attempts, ack: () => batch.ackAll(), retry: (o) => batch.retryAll(o) }, { views: views.length }, () => keepViews(db, views));
        return;
      }
      env = metered(await tuned(env));
      for (const m of batch.messages) {
        if (isBeat(m.body)) { try { await beat(env); } catch (e) { console.error(JSON.stringify({ level: 'error', event: 'beat_failed', message: e instanceof Error ? e.message.slice(0, 200) : 'unknown' })); } m.ack(); continue; }
        // A file a person put on an upload's own page: its call is made here (src/connector/drop.ts).
        if (isDrop(m.body)) { if (env.R2) { const at = here(env); await runDrop(env.R2, m.body, noting(at, finishWith(at)), Date.now(), env.DB ? mayStill(at) : undefined, noteOf(at)); } m.ack(); continue; }
        // A page that waits for its look (src/page/checks.ts): its row says when it is tried again, and the clock reads the row
        // too, so a message lost here is only later.
        if (isLook(m.body)) {
          const page = m.body.look;
          let again: number | null = null;
          await settle({ body: m.body, attempts: m.attempts, ack: () => (again === null ? m.ack() : m.retry({ delaySeconds: again })), retry: (o) => m.retry(o) }, { look: page }, async () => {
            const went = await checkPage(env, page);
            // The box did not answer: back when the row says. A wait for the next day is the clock's.
            if (went.state === 'waiting' && went.next - Date.now() < 3600_000) again = Math.max(1, Math.ceil((went.next - Date.now()) / 1000));
          });
          continue;
        }
        // A work whose ten minutes are over goes to the Lounge (src/page/byitself.ts); its row is the truth, and the clock reads it too.
        if (isGo(m.body)) { const page = m.body.go; await settle({ body: m.body, attempts: m.attempts, ack: () => m.ack(), retry: (o) => m.retry(o) }, { go: page }, async () => { await goNow(env, page); }); continue; }
        // A work's words, put into the tongue somebody opened it in; its row is the truth, and the clock reads it too.
        if (isWords(m.body)) { const { words: page, to } = m.body; await settle({ body: m.body, attempts: m.attempts, ack: () => m.ack(), retry: (o) => m.retry(o) }, { words: page }, async () => { await makeWords(env, page, isTongue(to) ? to : undefined); }); continue; }
        // A work's first screen in a tongue it has words in (src/tongue/front.ts).
        if (isFront(m.body)) { const { front: page, to } = m.body; await settle({ body: m.body, attempts: m.attempts, ack: () => m.ack(), retry: (o) => m.retry(o) }, { front: page }, async () => { const went = await shootFront(env, page, to); if (went !== 'idle') console.log(JSON.stringify({ event: 'front', page, to, went })); }); continue; }
        if (isView(m.body)) { m.ack(); continue; } // no database here
        if (more.run) { await more.run(env, m as Message<RunMsg>); continue; }
        // A run asked for where nothing makes them.
        console.error(JSON.stringify({ level: 'warn', event: 'run.no_role', run: m.body.run }));
        m.ack();
      }
    },
  } satisfies AppWorker;
  return { handle, worker };
}
