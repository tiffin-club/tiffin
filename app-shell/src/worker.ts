import { subscriptions } from './page/subscriptions.js';
import { preflight, twinCors } from './page/twin-cors.js';
import { maintainDue, maintainers } from './page/maintainer.js';
import { purgeVersions } from './page/versions.js';
import { purgeTrash } from './page/trash.js';
import { checkPage, checksDue, isLook, type LookMsg } from './page/checks.js';
import { isView, keepViews, type ViewMsg } from './page/views.js';
import { THREE_DIR } from './play/three.js';
import { once } from './run/lease.js';
import { begun, closeDead, closeRetried, settle } from './run/retry.js';
import { metered, type MeterEnv } from './make/meter.js';
import { tracks } from './track/track.js';
import { loungeSince, pages } from './page/bundle.js';
import { tiffins } from './track/align.js';
import { keepDue, queueDue, runKeep } from './keep/keeper.js';
import { making, runMake } from './page/make.js';
import { end, runOf, type Kind, type Row, type RunMsg, type RunsEnv } from './run/runs.js';
import { beat, isBeat, beatOf, looksAnswer, type BeatMsg } from './beat/beat.js';
import { withBridge } from './play/bridge.js';
import { FONT_DIR } from './play/fonts.js';
import { KIT_CSS_PATH, KIT_JS_PATH } from './play/microkit.js';
import { playHeaders } from './play/serve.js';
import { visualFrame } from './model/visual.js';
import { shellCsp, SHELL_PERMISSIONS } from './shell.js';
import { sharedShell } from './page/share.js';
import { canSee, secretMissing } from './page/link.js';
import { siblingsOf, twin, type GateEnv } from './gate.js';
import { account, personOf, type AccountEnv } from './account/auth.js';
import { rails, type TalkEnv } from './model/talk.js';
import { forgetOld } from './model/lines.js';
import { stores } from './store/routes.js';
import { GOOGLE_DIR, googleFontFile } from './play/googlefonts.js';
import { keepForks } from './store/fork.js';
import { backfillPrints, movePrints } from './page/origin.js';
import { weighDue } from './page/weight.js';
import { coverMissing, firstMissing } from './page/covers.js';
import { darkMissing } from './page/dark.js';
import { loopsMissing } from './page/loop.js';
import { SHARE_TARGET } from './connector/filein.js';
import { connector } from './connector/routes.js';
import { finishWith, mayStill } from './connector/mcp.js';
import { missesTick, noteOf, noting } from './connector/misses.js';
import { runDrop } from './connector/uploads.js';
import { isDrop, type DropMsg } from './connector/drop.js';
import { youtube } from './out/youtube.js';
import { marks } from './marks/marks.js';
import { signals } from './marks/signals.js';
import { squirrel, type SquirrelEnv } from './squirrel/routes.js';
import { reports } from './page/report.js';
import { comments } from './marks/comments.js';
import { profile } from './account/profile.js';
import { countryOf } from './account/age.js';
import { cityOf, placeFound, placeOf, readWeather, weatherPage } from './weather/weather.js';
import { gateway, hermesFiles } from './hermes/gateway.js';
import { claudeFiles } from './claude/serve.js';
import { hear, type HearEnv } from './hear/hear.js';
import { tuned } from './admin/settings.js';

/*
 * tiffin-app on app.tiffin.club: the app page (built from web/ into dist/, served as static files), the pages it
 * plays, and what the app asks for. Before a person has tiffins of their own, the one page tiffin itself plays is
 * today's weather (src/weather/weather.ts): real, read when it is asked for, never a made-up page.
 */
/** The weather tiffin is named for what it is about, like every tiffin (subjectOf), not for tiffin. */
const HOUSE = 'Weather';
const WEATHER_COLOR = '#59677A';

const MANIFEST = JSON.stringify({ name: 'tiffin', short_name: 'tiffin', description: 'The concierge curator', start_url: '/', display: 'standalone', background_color: '#0f0f10', theme_color: '#0f0f10', lang: 'en', share_target: SHARE_TARGET,
  // The icon on a home screen: the mark on the app's own dark, small enough to sit inside a maskable icon's circle.
  icons: ['192', '512'].flatMap((n) => ['any', 'maskable'].map((purpose) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png', purpose }))) });
const MARKS = new Set(['/wordmark.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', '/hermes.png', '/look.js']);

/** The hardening every public tiffin worker carries. Pages are framed by the app, so they skip the framing deny. */
const HSTS = { 'strict-transport-security': 'max-age=31536000; includeSubDomains; preload' };
const PUBLIC = { ...HSTS, 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()' };

/** A plugin's file as it goes out, with the public hardening; not found where there is none. */
function hardened(r: Response | null): Response {
  const out = r ?? new Response('Not found', { status: 404 });
  for (const [k, v] of Object.entries(PUBLIC)) out.headers.set(k, v);
  return out;
}

/** What the worker is given. Production sets none of the staging names. */
export interface Env extends GateEnv, AccountEnv, TalkEnv, RunsEnv, MeterEnv, HearEnv, SquirrelEnv { VIEWS?: Queue<ViewMsg>; APP_ORIGIN?: string; DB?: D1Database; R2?: R2Bucket; ASSETS: Fetcher; /** The commit deployed, set by the release (.github/workflows/release.yml). */ RELEASE?: string; /** The looks queue (src/page/checks.ts). */ LOOKS?: Queue<LookMsg>; /** A twin's Lounge start, ms (loungeSince, src/page/bundle.ts). */ LOUNGE_SINCE?: string; /** A twin's day's makes, pages and uploads (wrangler.toml's env vars, #597 and the uploads); production sets none. */ MAKES_PER_DAY?: string; PAGES_PER_DAY?: string; UPLOADS_PER_DAY?: string; /** Who may open /admin (src/admin/settings.ts), set on the Worker by hand. */ ADMIN_EMAILS?: string; /** Which Worker on a shared D1 this is: 'hermes' on hermes.tiffin.club (src/page/bundle.ts placeOf). */ PLACE?: string }

/** A static file of the app with the public hardening; the hashed build files are kept for a year. */
async function asset(request: Request, env: Env, path: string, extra: Record<string, string> = {}): Promise<Response> {
  const r = await env.ASSETS.fetch(new Request(new URL(path, request.url), { method: 'GET' }));
  const h = new Headers(r.headers);
  for (const [k, v] of Object.entries({ ...PUBLIC, ...extra })) h.set(k, v);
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

export async function handle(request: Request, env: Env): Promise<Response> {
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
  if (url.pathname === '/manifest.webmanifest') return new Response(MANIFEST, { headers: { 'content-type': 'application/manifest+json; charset=utf-8', 'cache-control': 'public, max-age=300', ...PUBLIC } });
  const answered = (await account(request, env)) ?? (await rails(request, env)) ?? (await connector(request, env)) ?? (await tracks(request, env)) ?? (await tiffins(request, env)) ?? (await subscriptions(request, env)) ?? (await maintainers(request, env)) ?? (await making(request, env)) ?? (await marks(request, env)) ?? (await signals(request, env)) ?? (await squirrel(request, env)) ?? (await reports(request, env)) ?? (await comments(request, env)) ?? (await profile(request, env)) ?? (await gateway(request, env)) ?? (await hear(request, env)) ?? (await youtube(request));
  if (answered) {
    for (const [k, v] of Object.entries(PUBLIC)) answered.headers.set(k, v);
    return answered;
  }
  const house = [{ id: 'weather', title: placeOf(countryOf(request)).name, color: WEATHER_COLOR, tiffin: HOUSE, likes: 0 }];
  const made = (await pages(request, env)) ?? (await stores(request, env, house));
  if (made) {
    for (const [k, v] of Object.entries(url.pathname.startsWith('/play/') ? HSTS : PUBLIC)) made.headers.set(k, v);
    return made;
  }
  if (url.pathname === '/play/weather') {
    // A page plays inside the app only: opened by itself, it is sent to the app.
    // The answer depends on how it was asked for, so a copy cached for the frame is never reused for a tab.
    if (request.headers.get('sec-fetch-dest') === 'document') return new Response(null, { status: 302, headers: { location: url.origin + '/', vary: 'Sec-Fetch-Dest' } });
    // A place asked for by name (the page's search); when none is found, the weather it had, and the page says so by turning to its back.
    const asked = url.searchParams.get('q');
    const found = asked ? await placeFound(asked) : null;
    const miss = !!asked && !found;
    const at = found ?? placeOf(countryOf(request), miss ? null : url.searchParams.get('at'));
    const [w, city] = await Promise.all([readWeather(at), cityOf(at)]);
    const place = city ? { ...at, name: city } : at;
    if (!w) return new Response('', { status: 503, headers: { 'cache-control': 'no-store', ...HSTS } });
    const headers = playHeaders(url.origin);
    headers.set('vary', 'Sec-Fetch-Dest');
    headers.set('cache-control', 'private, no-cache');
    headers.set('strict-transport-security', HSTS['strict-transport-security']);
    return new Response(withBridge(weatherPage(place, w, Date.now(), miss)), { headers });
  }
  if (url.pathname === '/play/visual') {
    const r = visualFrame(request, url.origin);
    r.headers.set('strict-transport-security', HSTS['strict-transport-security']);
    return r;
  }
  if (url.pathname.startsWith('/play/')) return new Response('Not found', { status: 404 });
  // The Hermes plugin and its installer (src/hermes/gateway.ts): curl -fsSL <origin>/hermes/install.sh | sh
  if (url.pathname.startsWith('/hermes/')) return hardened(hermesFiles(env.APP_ORIGIN ?? url.origin, url.pathname));
  // The Claude Code plugin and its installer, on hermes alone (src/claude/serve.ts): curl -fsSL <origin>/claude/install.sh | sh
  if (url.pathname.startsWith('/claude/')) return hardened(claudeFiles(env, url.pathname));
  // Google Fonts tiffin keeps for pages (src/play/googlefonts.ts): from R2, not the build's files.
  if (url.pathname.startsWith(GOOGLE_DIR)) { const r = (await googleFontFile(env.R2, url.pathname))!; for (const [k, v] of Object.entries(PUBLIC)) r.headers.set(k, v); return r; }
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/sounds/') || MARKS.has(url.pathname)) return asset(request, env, url.pathname);
  if (url.pathname !== '/') return Response.redirect(url.origin + '/', 302);
  const shell = await asset(request, env, '/', { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'content-security-policy': shellCsp(new URL(request.url).origin, siblingsOf(env)), 'referrer-policy': 'no-referrer', 'permissions-policy': SHELL_PERMISSIONS });
  // A link to one page names that page where it is sent (src/page/share.ts); its body is no longer the file's, nor its tag.
  if (!url.searchParams.has('p') || !shell.ok) return shell;
  const named = await sharedShell(await shell.clone().text(), env.DB, url.searchParams.get('p'), env.APP_ORIGIN ?? url.origin, env.PLACE ?? '',
    async (row) => canSee(env, row, env.DB ? (await personOf(request, env.DB))?.id ?? null : null, url.searchParams.get('k')), url.searchParams.get('k'));
  if (!named) return shell;
  const h = new Headers(shell.headers);
  h.delete('etag'); h.delete('content-length');
  return new Response(named, { status: 200, headers: h });
}

/** What does each kind of run: the one queue's consumer sends a run to its role by the row's kind. */
export const HANDLERS: Readonly<Record<Kind, (env: Env, run: Row) => Promise<unknown>>> = { make: runMake, keep: runKeep };

/** One run off the queue (src/run/runs.ts): made in this invocation, which has its own fifteen minutes. */
export async function consume(env: Env, msg: RunMsg): Promise<void> {
  const run = env.DB ? await runOf(env.DB, msg.run) : null;
  if (!run || run.state !== 'making') return;
  // The row is the truth; a message that says another kind is logged and the run goes where its row says.
  if (msg.kind && msg.kind !== run.kind) console.error(JSON.stringify({ level: 'warn', event: 'run.kind_mismatch', run: run.id, message: msg.kind, row: run.kind }));
  const handle = Object.hasOwn(HANDLERS, run.kind) ? HANDLERS[run.kind] : undefined;
  // A kind with no role is closed at once, so it holds its lock for no twenty minutes.
  if (!handle) { await end(env.DB!, run.id, { state: 'failed', code: 'NO_ROLE' }); return; }
  await handle(env, run);
}

export default {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    env = metered(await tuned(env));
    // What goes on after the answer, such as making an approved essay's voice (src/squirrel/commands.ts).
    if (ctx) env = { ...env, WAIT: (p: Promise<unknown>) => ctx.waitUntil(p) };
    return twin(twinCors(request, env, preflight(request, env) ?? await handle(request, env)), env);
  },
  /**
   * The keeper's tick (wrangler.toml triggers): tiffin's own agent keeps the tiffins due (src/keep/keeper.ts). With
   * the runs queue each keeping is handed on as a run; without it, the tick keeps them itself.
   */
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    env = metered(await tuned(env));
    // The beat (src/beat/beat.ts): one beat a tick, through the queue when there is one, so the queue is checked too.
    if (env.DB) ctx.waitUntil(env.RUNS ? (env.RUNS as unknown as Queue<BeatMsg>).send({ beat: 'weather' }) : beat(env));
    // The talk is kept 30 days (src/model/lines.ts).
    if (env.DB) ctx.waitUntil(forgetOld(env.DB));
    // Each job below takes a lease first (src/run/lease.ts): one still running from the last tick is not started beside itself.
    const db = env.DB;
    // The Lounge tiffins people made theirs are read again from their stores, a day apart (src/store/fork.ts).
    if (db) ctx.waitUntil(once(db, 'forks', () => keepForks(env)).then((kept) => { if (kept?.length) console.log(JSON.stringify({ event: 'forks_kept', kept })); }));
    // A kept page with no picture for its card is shot as the look shoots a front (src/page/covers.ts); C-Side only.
    // A page that follows the phone is shot once more as a dark phone shows it (src/page/dark.ts).
    // Then, once no cover is waiting, Lounge pages that move are given their moving covers, a few a tick (src/page/loop.ts).
    if (db && env.CSIDE) ctx.waitUntil(once(db, 'covers', async () => { const c = await coverMissing(env); const d = c.down ? null : await darkMissing(env); const l = c.left || c.down || d?.down ? null : await loopsMissing(env, loungeSince(env)); if (!c.left && !c.down && !d?.down && !l?.down) await firstMissing(env); return { c, d, l }; }).then((r) => {
      if (r && (r.c.shot.length || r.c.failed.length || r.c.down)) console.log(JSON.stringify({ event: 'covers', shot: r.c.shot.length, failed: r.c.failed, left: r.c.left, ...(r.c.down ? { down: r.c.down } : {}) }));
      if (r?.d && (r.d.shot.length || r.d.failed.length || r.d.down)) console.log(JSON.stringify({ event: 'dark_fronts', ...r.d }));
      if (r?.l && (r.l.made.length || r.l.still.length || r.l.failed.length || r.l.down)) console.log(JSON.stringify({ event: 'loops', ...r.l }));
    }));
    // Pages that wait for a look are played, oldest first (src/page/checks.ts).
    if (db && env.CSIDE && env.R2) ctx.waitUntil(once(db, 'looks-due', () => checksDue(env)).then((d) => { if (d?.looked.length) console.log(JSON.stringify({ event: 'looks_due', looked: d.looked, left: d.left })); }));
    // A page's versions past ten, or older than 30 days, and the bytes no version names any more (src/page/versions.ts).
    if (db && env.R2) ctx.waitUntil(once(db, 'versions', () => purgeVersions({ DB: db, R2: env.R2! })).then((v) => { if (v?.length) console.log(JSON.stringify({ event: 'versions_purged', pages: v.length, dropped: v.reduce((n, x) => n + x.dropped, 0) })); }));
    // A page 30 days in the Trash is erased (src/page/trash.ts).
    // Pages from before prints were kept get theirs, a few a time (src/page/origin.ts).
    if (db && env.R2) ctx.waitUntil(once(db, 'prints', () => backfillPrints({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'prints_backfilled', pages: n })); }));
    if (db && env.R2) ctx.waitUntil(once(db, 'prints-move', () => movePrints({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'prints_moved', prints: n })); }));
    // What pages weigh, where it was never read or they changed since (src/page/weight.ts).
    if (db && env.R2) ctx.waitUntil(once(db, 'weigh', () => weighDue({ DB: db, R2: env.R2! })).then(() => undefined));
    if (db && env.R2) ctx.waitUntil(once(db, 'trash', () => purgeTrash({ DB: db, R2: env.R2! })).then((n) => { if (n) console.log(JSON.stringify({ event: 'trash_purged', pages: n })); }));
    // Uploads that did not go up are kept 30 days, and one never finished is kept as that (src/connector/misses.ts).
    if (db) ctx.waitUntil(once(db, 'misses', () => missesTick({ DB: db, R2: env.R2 })));
    // Wakes nobody answered are closed, and pages an agent comes to on a schedule are woken (src/page/maintainer.ts).
    if (db) ctx.waitUntil(once(db, 'maintain', () => maintainDue(env)).then((m) => { if (m && (m.woken.length || m.expired)) console.log(JSON.stringify({ event: 'maintained', ...m })); }));
    if (db && env.RUNS) ctx.waitUntil(once(db, 'keep', () => queueDue(env)).then((sent) => { if (sent?.length) console.log(JSON.stringify({ event: 'keep_queued', runs: sent })); }));
    else if (db) ctx.waitUntil(once(db, 'keep', () => keepDue(env)).then((kept) => { if (kept?.length) console.log(JSON.stringify({ event: 'kept', kept })); }));
  },
  /**
   * The runs queue's consumer: one run a message. A run whose work throws is tried again later, at most MAX_RETRIES
   * times (src/run/retry.ts); on its last try its row is closed as failed and the message goes to the dead-letter queue.
   * A beat that fails is not retried: the next tick beats again, and health says the beat is late.
   */
  async queue(batch: MessageBatch<RunMsg | BeatMsg | DropMsg | LookMsg | ViewMsg>, env: Env): Promise<void> {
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
      if (isDrop(m.body)) { if (env.R2) await runDrop(env.R2, m.body, noting(env, finishWith(env)), Date.now(), env.DB ? mayStill(env) : undefined, noteOf(env)); m.ack(); continue; }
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
      if (isView(m.body)) { m.ack(); continue; } // no database here
      const msg = m.body, db = env.DB;
      await settle(m as Message<RunMsg>, { run: msg.run }, async () => {
        // Back after a throw: a run that had begun is closed, not made a second time.
        if ((m.attempts ?? 1) > 1 && db && await begun(db, msg.run)) { await closeRetried(db, msg.run); return; }
        await consume(env, msg);
      }, async () => { if (db) await closeDead(db, msg.run); });
    }
  },
} satisfies ExportedHandler<Env, RunMsg | BeatMsg | DropMsg | LookMsg | ViewMsg>;
