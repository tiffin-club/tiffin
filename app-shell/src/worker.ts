import { countryOf } from './account/age.js';
import { appOf, type Env } from './app.js';
import { claudeFiles } from './claude/serve.js';
import { hear } from './hear/hear.js';
import { gateway, hermesFiles } from './hermes/gateway.js';
import { keepDue, queueDue, runKeep } from './keep/keeper.js';
import { houseOn } from './model/rails/house.js';
import { rails } from './model/talk.js';
import { visualFrame } from './model/visual.js';
import { loungeSince } from './page/bundle.js';
import { darkMissing } from './page/dark.js';
import { loopsMissing } from './page/loop.js';
import { making, runMake } from './page/make.js';
import { withBridge } from './play/bridge.js';
import { playHeaders } from './play/serve.js';
import { once } from './run/lease.js';
import { begun, closeDead, closeRetried, settle } from './run/retry.js';
import { end, runOf, type Kind, type Row, type RunMsg } from './run/runs.js';
import { squirrel } from './squirrel/routes.js';
import { journalTools } from './squirrel/tools.js';
import { keepForks } from './store/fork.js';
import { stores } from './store/routes.js';
import { storeTools } from './store/tools.js';
import { cityOf, placeFound, placeOf, readWeather, weatherPage } from './weather/weather.js';

/*
 * The whole of tiffin: the core (src/app.ts) with the experiments, which are the agent and its talk, the journal, Hermes and
 * its plugins, tiffins made from stores, the weather, and the dark and moving covers. src/core.ts is the core alone.
 */
export type { Env } from './app.js';
/** The weather tiffin is named for what it is about, like every tiffin (subjectOf), not for tiffin. */
const HOUSE = 'Weather';
const WEATHER_COLOR = '#59677A';
/** The tools this entry adds to the connector's own (src/connector/more.ts). */
export const MORE = [journalTools, storeTools] as const;

async function routes(request: Request, env: Env): Promise<Response | null> {
  const url = new URL(request.url);
  const answered = (await rails(request, env)) ?? (await making(request, env)) ?? (await squirrel(request, env)) ?? (await gateway(request, env)) ?? (await hear(request, env))
    ?? (await stores(request, env, [{ id: 'weather', title: placeOf(countryOf(request)).name, color: WEATHER_COLOR, tiffin: HOUSE, likes: 0 }]));
  if (answered) return answered;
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
    if (!w) return new Response('', { status: 503, headers: { 'cache-control': 'no-store' } });
    const headers = playHeaders(url.origin);
    headers.set('vary', 'Sec-Fetch-Dest');
    headers.set('cache-control', 'private, no-cache');
    return new Response(withBridge(weatherPage(place, w, Date.now(), miss)), { headers });
  }
  if (url.pathname === '/play/visual') return visualFrame(request, url.origin);
  // The Hermes plugin and its installer (src/hermes/gateway.ts): curl -fsSL <origin>/hermes/install.sh | sh
  if (url.pathname.startsWith('/hermes/')) return hermesFiles(env.APP_ORIGIN ?? url.origin, url.pathname);
  // The Claude Code plugin and its installer, on hermes alone (src/claude/serve.ts): curl -fsSL <origin>/claude/install.sh | sh
  if (url.pathname.startsWith('/claude/')) return claudeFiles(env, url.pathname);
  return null;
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

/** One run a message. A run whose work throws is tried again later, at most MAX_RETRIES times (src/run/retry.ts); on its last
 *  try its row is closed as failed and the message goes to the dead-letter queue. */
async function run(env: Env, m: Message<RunMsg>): Promise<void> {
  const msg = m.body, db = env.DB;
  await settle(m, { run: msg.run }, async () => {
    // Back after a throw: a run that had begun is closed, not made a second time.
    if ((m.attempts ?? 1) > 1 && db && await begun(db, msg.run)) { await closeRetried(db, msg.run); return; }
    await consume(env, msg);
  }, async () => { if (db) await closeDead(db, msg.run); });
}

function clock(env: Env, ctx: ExecutionContext): void {
  const db = env.DB;
  if (!db) return;
  // The Lounge tiffins people made theirs are read again from their stores, a day apart (src/store/fork.ts).
  ctx.waitUntil(once(db, 'forks', () => keepForks(env)).then((kept) => { if (kept?.length) console.log(JSON.stringify({ event: 'forks_kept', kept })); }));
  // A page that follows the phone is shot once more as a dark phone shows it (src/page/dark.ts), then Lounge pages that move are
  // given their moving covers, a few a tick (src/page/loop.ts). Never beside the covers' own clock: they hold the same lease.
  if (env.CSIDE) ctx.waitUntil(once(db, 'covers', async () => { const d = await darkMissing(env); return { d, l: d.down ? null : await loopsMissing(env, loungeSince(env)) }; }).then((r) => {
    if (r && (r.d.shot.length || r.d.failed.length || r.d.down)) console.log(JSON.stringify({ event: 'dark_fronts', ...r.d }));
    if (r?.l && (r.l.made.length || r.l.still.length || r.l.failed.length || r.l.down)) console.log(JSON.stringify({ event: 'loops', ...r.l }));
  }));
  // tiffin's own agent keeps the tiffins due (src/keep/keeper.ts), where it has a model to keep them with: each as a run where
  // there is a queue, here and now without.
  if (!houseOn(env)) return;
  if (env.RUNS) ctx.waitUntil(once(db, 'keep', () => queueDue(env)).then((sent) => { if (sent?.length) console.log(JSON.stringify({ event: 'keep_queued', runs: sent })); }));
  else ctx.waitUntil(once(db, 'keep', () => keepDue(env)).then((kept) => { if (kept?.length) console.log(JSON.stringify({ event: 'kept', kept })); }));
}

const app = appOf({ tools: MORE, routes, clock, run });
export const handle = app.handle;
export default app.worker;
