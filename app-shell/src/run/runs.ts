import type { Answer, Heard, Rail, Rails, Reply, Sent } from '../model/ask.js';
import { Stopped } from '../model/ask.js';
import { priceOf } from '../model/family.js';
import type { Gate, Verdict } from '../make/verdict.js';

/*
 * A run: one piece of model work for a person, made outside the request that asked for it (Campsite #160 → #263 →
 * #314, docs/ERD.md). The request writes the row and hands its id to the queue; a consumer (worker.ts queue) does the
 * work in its own invocation, billed for CPU while the model answers, and the row is the only truth the app reads:
 * closing the app loses nothing, and opening it again finds the run where it is.
 *
 * Every run keeps the four rules Campsite learned the hard way:
 * - one open run per lock (a person's makes, a tiffin's keeping): a second tap gets the open run (#595);
 * - a run open past STALE_MS is closed as STALE, so a run whose worker never came back blocks nothing (#546);
 * - the person can stop it: it looks every STOP_LOOK_MS and ends the model call it is in (#539);
 * - what each model call cost is written with the run (#315), and the instructions it ran under are named (#316).
 */
export interface RunsEnv { DB?: D1Database; RUNS?: Queue<RunMsg>; RELEASE?: string }
/**
 * What the queue carries: a run's id, and its kind. One queue serves every role (the maker, the keeper), and the consumer
 * routes by kind (src/worker.ts). The row is the truth of what a run is; `kind` here says it without a read, for the
 * queue's logs and for the consumer to check against, and a message queued before it was carried has none.
 */
export interface RunMsg { readonly run: string; readonly kind?: Kind }

export type Kind = 'make' | 'keep';
export type State = 'making' | 'made' | 'failed' | 'stopped';
/** A step a run told: what the model did (Heard), the tiffin it makes into, or the check after the model. */
export type Step = (Heard | { step: 'tiffin'; name: string; fresh: boolean } | { step: 'pictures'; n: number } | { step: 'check' } | { step: 'unchecked'; n: number } | { step: 'item'; title: string; url: string } | Stage | GateStep | RefusedStep) & { at?: number };
/** Where a make's page was refused (src/page/make.ts Refused) and what for, as it ended: the gates that failed where the look judged it. */
export type RefusedStep = { step: 'refused'; where: 'order' | 'look' | 'publish'; faults: string[]; gates?: Gate[] };
/** What the five gates said of the page a make kept or let go (src/make/verdict.ts), as the done card says it. */
export type GateStep = { step: 'gate'; v: Record<Gate, Verdict>; says?: string[] };
/** The stage a make is in, so the card names it while the model thinks in silence: designing, building, a look at the screen, a fix. */
/** `found`: on a fix, the faults it was sent to mend (a look's words, kept on the run's row so what the look saw can be read later). */
export type Stage = { step: 'stage'; stage: 'design' | 'build' | 'look' | 'fix'; round?: number; of?: number; found?: string[] };

export interface Row {
  id: string; person_id: string; kind: Kind; lock: string; track_id: string | null; asked: string; state: State; stop: number;
  steps: string; tiffin: string | null; page_id: string | null; code: string; rules: string; release: string | null; started_at: number; ended_at: number | null;
  /** Which Worker's it is (src/page/place.ts). */ place: string;
}

export const STALE_MS = 20 * 60_000;
export const STOP_LOOK_MS = 3_000;
const STEPS_KEPT = 12, WRITE_MS = 1_500;

const id = (): string => 'run_' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(36).padStart(2, '0')).join('');

/** The instructions a run is made under, named by the first 12 hex of their sha256. */
export async function rulesOf(text: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return Array.from(d.slice(0, 6), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Closes the run open on a lock past STALE_MS. */
const closeStale = (db: D1Database, lock: string, now: number): Promise<unknown> =>
  db.prepare("UPDATE runs SET state = 'failed', code = 'STALE', ended_at = ? WHERE lock = ? AND state = 'making' AND started_at < ?").bind(now, lock, now - STALE_MS).run();

export interface Opening { person: string; kind: Kind; lock: string; track?: string | null; asked: unknown; rules: string; release?: string | null; place: string }

/** The lock a person's make holds: one open make a person in each place, so a make on Hermes never answers for staging's. */
export const makeLock = (person: string, place: string): string => `make:${place ? place + ':' : ''}${person}`;

/**
 * Opens a run on a lock, or finds the one open there. `fresh` is false for a run that was already open: the caller
 * decides whether it is the same ask (a second tap) or another (busy).
 */
export async function openRun(db: D1Database, o: Opening, now = Date.now()): Promise<{ row: Row; fresh: boolean }> {
  await closeStale(db, o.lock, now);
  const open = (): Promise<Row | null> => db.prepare("SELECT * FROM runs WHERE lock = ? AND state = 'making'").bind(o.lock).first<Row>();
  const was = await open();
  if (was) return { row: was, fresh: false };
  const made = await db.prepare(`INSERT INTO runs (id, person_id, kind, lock, track_id, asked, rules, release, started_at, place) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT DO NOTHING RETURNING *`).bind(id(), o.person, o.kind, o.lock, o.track ?? null, JSON.stringify(o.asked ?? {}), o.rules, o.release ?? null, now, o.place).first<Row>();
  // Two taps at once: one row is made; the other finds it.
  return made ? { row: made, fresh: true } : { row: (await open())!, fresh: false };
}

/** Hands a run to the queue; a run the queue would not take fails at once, so nothing waits on it. */
export async function send(env: RunsEnv, row: Row): Promise<boolean> {
  try {
    await env.RUNS!.send({ run: row.id, kind: row.kind });
    return true;
  } catch {
    await end(env.DB!, row.id, { state: 'failed', code: 'QUEUE_DOWN' });
    return false;
  }
}

/** The run as it stands: a run open past STALE_MS reads as failed, and is closed. */
export async function runOf(db: D1Database, runId: string, now = Date.now()): Promise<Row | null> {
  const r = await db.prepare('SELECT * FROM runs WHERE id = ?').bind(runId).first<Row>();
  if (r?.state === 'making' && r.started_at < now - STALE_MS) {
    await closeStale(db, r.lock, now);
    return db.prepare('SELECT * FROM runs WHERE id = ?').bind(runId).first<Row>();
  }
  return r;
}

/** Ends a run, once: a run already ended keeps how it ended. */
export async function end(db: D1Database, runId: string, e: { state: Exclude<State, 'making'>; code?: string; page?: string | null }, now = Date.now()): Promise<void> {
  await db.prepare("UPDATE runs SET state = ?, code = ?, page_id = COALESCE(?, page_id), ended_at = ? WHERE id = ? AND state = 'making'")
    .bind(e.state, e.code ?? '', e.page ?? null, now, runId).run();
}

/** Asks a run to stop. Only its person may, in its own place; a run already ended is left as it ended. */
export async function askStop(db: D1Database, personId: string, runId: string, place: string): Promise<boolean> {
  const r = await db.prepare("UPDATE runs SET stop = 1 WHERE id = ? AND person_id = ? AND place = ? AND state = 'making' RETURNING id").bind(runId, personId, place).first();
  return Boolean(r);
}

/**
 * What a run tells as it goes, written to its row: the tiffin once known, and the last steps, at most every WRITE_MS
 * so a long write costs a handful of rows, not one per chunk. `flush` writes what is left. Each step carries `at`, and
 * `marks` says in ms from the start when each kind was first told (logged at a run's end: src/page/make.ts runMake).
 */
export function teller(db: D1Database, runId: string): { tell: (s: Step) => void; flush: () => Promise<void>; marks: () => Record<string, number> } {
  let steps: Step[] = [], tiffin: string | null = null, last = 0, pending: Promise<void> | null = null, dirty = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const began = Date.now(), first: Record<string, number> = {};
  // A step told within WRITE_MS of the last write is written when that time is up, not when the next step comes: a
  // model that thinks for minutes tells nothing meanwhile (staging 2026-12-10).
  const soon = (): void => {
    if (pending || timer || !dirty) return;
    const wait = WRITE_MS - (Date.now() - last);
    if (wait <= 0) pending = write().finally(() => { pending = null; soon(); });
    else timer = setTimeout(() => { timer = null; soon(); }, wait);
  };
  const write = async (): Promise<void> => {
    dirty = false; last = Date.now();
    await db.prepare('UPDATE runs SET steps = ?, tiffin = COALESCE(?, tiffin) WHERE id = ?').bind(JSON.stringify(steps), tiffin, runId).run().catch(() => undefined);
  };
  return {
    tell: (s) => {
      if (s.step === 'tiffin') tiffin = JSON.stringify({ name: s.name, fresh: s.fresh });
      else {
        // A write says how much is written so far: it takes the place of the write just before it, so a long build
        // does not push its stage out (staging 2026-12-11: the card lost "Building" and only counted characters).
        const all = [...(s.step === 'write' && steps.at(-1)?.step === 'write' ? steps.slice(0, -1) : steps), { ...s, at: Date.now() }];
        // The first items of a make, and how many pictures it had, stay while a long write pushes the other steps out.
        steps = [...all.filter((x) => x.step === 'item' || x.step === 'pictures'), ...all.filter((x) => x.step !== 'item' && x.step !== 'pictures').slice(-STEPS_KEPT)];
      }
      // When each kind of step was first told, in ms from the start: where a run's time goes (kept past STEPS_KEPT).
      first[s.step] ??= Date.now() - began;
      dirty = true;
      soon();
    },
    flush: async () => { if (timer) clearTimeout(timer); timer = null; await pending; if (dirty) await write(); },
    marks: () => ({ ...first }),
  };
}

/** A page the run shows while it still works on it: the person can open it now, and the run ends on it. */
export async function showing(db: D1Database, runId: string, pageId: string): Promise<void> {
  await db.prepare("UPDATE runs SET page_id = ? WHERE id = ? AND state = 'making'").bind(pageId, runId).run();
}

/** A signal that fires once the person asks the run to stop: it looks at the row every STOP_LOOK_MS. */
export function stopWatch(db: D1Database, runId: string, every = STOP_LOOK_MS): { signal: AbortSignal; done: () => void } {
  const c = new AbortController();
  const look = (): void => {
    void db.prepare('SELECT stop FROM runs WHERE id = ?').bind(runId).first<{ stop: number }>().then((r) => { if (r?.stop) { c.abort(); clearInterval(t); } }, () => undefined);
  };
  // It looks at once (a stop asked before the run began), then every so often.
  const t = setInterval(look, every);
  look();
  return { signal: c.signal, done: () => clearInterval(t) };
}

/** What one call cost tiffin, in US dollars × 1,000,000: nothing on the person's plan. */
export function costOf(rail: Answer['rail'], r: Reply): number {
  if (rail === 'plan') return 0;
  const t = r.tokens ?? { in: 0, out: 0 }, PRICE = priceOf(r.model);
  return Math.round(t.in * PRICE.in + t.out * PRICE.out + (t.cacheRead ?? 0) * PRICE.cacheRead + (t.cacheWrite ?? 0) * PRICE.cacheWrite + (r.searches ?? 0) * PRICE.search * 1_000_000);
}

/**
 * The rails a run calls the model on: the same rails, each call written to the run's cost ledger as it returns, and
 * each one ended where the person stops the run.
 */
export function metered(db: D1Database, runId: string, rails: Rails, stop?: AbortSignal): Rails {
  const wrap = (rail: Rail | undefined, name: Answer['rail']): Rail | undefined => rail && {
    async chat(q: Sent, hear?: (h: Heard) => void, own?: AbortSignal): Promise<Reply> {
      const signal = stop && own ? AbortSignal.any([stop, own]) : stop ?? own;
      if (signal?.aborted) throw new Stopped();
      const t0 = Date.now();
      const r = await rail.chat(q, hear, signal);
      // How long the call took, and how long to its first word: the speed of every model call is on the ledger.
      await db.prepare('INSERT INTO run_cost (run_id, rail, model, tokens_in, tokens_out, cache_read, cache_write, searches, cost_micros, at, ms, first_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(runId, name, r.model ?? '', r.tokens?.in ?? 0, r.tokens?.out ?? 0, r.tokens?.cacheRead ?? 0, r.tokens?.cacheWrite ?? 0, r.searches ?? 0, costOf(name, r), Date.now(), Date.now() - t0, r.firstMs ?? 0).run().catch(() => undefined);
      return r;
    },
  };
  const plan = wrap(rails.plan, 'plan'), house = wrap(rails.house, 'house');
  return { ...(plan ? { plan } : {}), ...(house ? { house } : {}) };
}

/** One change a keeping made, or that the checks refused: what the person finds when they ask what happened while away. */
export interface Act { what: 'patch' | 'add' | 'ask' | 'refused'; page?: string; code?: string }

/** Writes a keeping's acts with the run, in the order they happened. */
export async function logActs(db: D1Database, runId: string, acts: readonly Act[], now = Date.now()): Promise<void> {
  for (const [n, a] of acts.entries()) await db.prepare('INSERT INTO run_acts (run_id, n, what, page_id, code, at) VALUES (?, ?, ?, ?, ?, ?)').bind(runId, n, a.what, a.page ?? null, a.code ?? '', now).run();
}

export async function actsOf(db: D1Database, runId: string): Promise<{ what: Act['what']; page: string | null; code: string }[]> {
  return (await db.prepare('SELECT what, page_id AS page, code FROM run_acts WHERE run_id = ? ORDER BY n').bind(runId).all<{ what: Act['what']; page: string | null; code: string }>()).results;
}

/** A run as the app shows it. */
export interface RunView {
  id: string; kind: Kind; state: State; steps: Step[]; tiffin: { name: string; fresh: boolean } | null; code: string;
  startedAt: number; endedAt: number | null; page: { id: string; title: string; color: string; tiffin: string; /** The page's picture, where it has one. */ cover: string | null } | null; link: string | null;
  /** What the run cost tiffin in US dollars, from its ledger, once it has ended; null while it makes, or when it cost nothing (the person's own plan). */
  costUsd: number | null;
}

export async function viewOf(db: D1Database, r: Row, origin: string): Promise<RunView> {
  const row = r.page_id ? await db.prepare('SELECT p.id, p.title, p.color, p.cover, t.subject AS tiffin FROM pages p JOIN tracks t ON t.id = p.track_id WHERE p.id = ?').bind(r.page_id).first<{ id: string; title: string; color: string; cover: string | null; tiffin: string }>() : null;
  const page = row ? { ...row, cover: row.cover ? `${origin}/play/${row.id}/assets/${row.cover}` : null } : null;
  const micros = r.state === 'making' ? 0 : (await db.prepare('SELECT SUM(cost_micros) AS c FROM run_cost WHERE run_id = ?').bind(r.id).first<{ c: number | null }>())?.c ?? 0;
  return {
    id: r.id, kind: r.kind, state: r.state, steps: JSON.parse(r.steps) as Step[], tiffin: r.tiffin ? JSON.parse(r.tiffin) as RunView['tiffin'] : null, code: r.code,
    startedAt: r.started_at, endedAt: r.ended_at, page: page ?? null, link: page ? `${origin}/?p=${page.id}` : null,
    costUsd: micros > 0 ? micros / 1e6 : null,
  };
}

/** A person's runs in one place started within the last hour, newest first: what the app picks up again when it opens. */
export async function recentRuns(db: D1Database, personId: string, place: string, now = Date.now()): Promise<Row[]> {
  const rows = (await db.prepare("SELECT id FROM runs WHERE person_id = ? AND place = ? AND kind = 'make' AND started_at > ? ORDER BY started_at DESC LIMIT 10").bind(personId, place, now - 3_600_000).all<{ id: string }>()).results;
  return (await Promise.all(rows.map((r) => runOf(db, r.id, now)))).filter((r): r is Row => r !== null);
}
