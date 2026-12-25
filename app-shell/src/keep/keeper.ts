import { expertPart, stanceOf } from '../track/stance.js';
import { ask, type Rails } from '../model/ask.js';
import { houseRail, type HouseEnv } from '../model/rails/house.js';
import { planRailOf, type PlanEnv } from '../model/chatgpt.js';
import { pagesIn, patchData, placeOfTrack, publishPage, type PageEnv } from '../page/bundle.js';
import { sourceChanged, stillOf } from '../page/maintainer.js';
import { ANY_PLACE } from '../page/place.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { noNewSites, quoted, withoutUnread, type Part } from '../safety/outside.js';
import { pipeInto, readSource, storedSeen, type Fetch, type Read, type Seen } from '../track/sources.js';
import type { Fault } from '../track/character.js';
import { align, alignmentOf, tiffinFor } from '../track/align.js';
import { CONTRACTS, FRESH } from '../track/character.js';
import { kept } from '../track/upkeep.js';
import { end, logActs, metered, openRun, rulesOf, send, stopWatch, type Act, type Row, type RunsEnv } from '../run/runs.js';

/*
 * The keeper: tiffin's own agent keeps every tiffin on the upkeep agreed with its person, whoever made it
 * (src/track/upkeep.ts). A scheduled run (worker.ts scheduled) finds the tiffins due and keeps each: it reads the
 * sources the person agreed to and nothing else, reads the tiffin's alignment and its pages as they stand, and the
 * model judges what to do: update a page's data, add a page where the tiffin grows, ask the person, or nothing.
 *
 * This is the one place a model's answer changes something without the person's tap (src/safety/outside.ts rule 1).
 * It is held to the person's own tiffin and to what they agreed: it can change only pages of this tiffin, add a page
 * only where the upkeep lets it grow, name no site but its sources and the libraries every page may use, and it has
 * no way to buy, share or delete anything. Its question waits for the person in the app.
 */
export interface KeepEnv extends PageEnv, PlanEnv, HouseEnv { DB?: D1Database; R2?: R2Bucket }
/** quiet: nothing it reads changed and nobody spoke, so no model was asked. faults: what the checks still refused. */
export interface Kept { tiffin: string; outcome: 'kept' | 'busy' | 'failed'; changed: number; /** Pages a pipe moved, with no model asked (sources.ts pipeInto). */ piped?: number; added?: string; error?: string; quiet?: true; faults?: number; acts?: Act[] }

/** Who the keeper is and what it may decide: a constant; what it reads goes fenced. */
export const KEEP = [
  'You are tiffin\'s keeper: the concierge curator keeping one of a person\'s tiffins up to date while they are away.',
  'A tiffin is a board of playable one-screen pages on one subject. The material holds the upkeep the person agreed ("upkeep": how it grows, what to watch, a note), the alignment between you and them ("alignment", oldest first; their lines are their words about what they want), the pages as they stand with their data ("pages"), and what the agreed sources say now ("source 1", "source 2"…).',
  'A source is read only for what is new since the last keeping: "unchanged" names the ones that said nothing new. When "faults" is in the material, your last answer was refused for them: answer again with them fixed.',
  'Decide what this keeping needs, from the sources only. Update a page\'s data when what it shows has moved: give the page\'s id and its whole new data, in the same shape as before. Add one page only when the upkeep lets the tiffin grow (catalog or both) and something new deserves its own page: a complete html document for a phone screen (height 100dvh, no scrolling), its data in window.__INITIAL_DATA__, no pictures from the web, scripts only from cdn.jsdelivr.net, unpkg.com, cdnjs.cloudflare.com or esm.sh. Ask the person one short question only when you cannot keep the tiffin as agreed without them. Doing nothing is right when nothing moved.',
  'When the material has "expert", you keep this tiffin as that expert: what it would check first decides what you change, and what it would leave out stays out.',
  'Never make up facts, figures, names or results: what is not in the sources is not known. When the upkeep names a character, page data keeps that character\'s shape ("character").',
  'Answer with JSON only: {"pages":[{"id":"pg_…","data":{…}}],"add":null or {"title":"…","subtitle":"…","html":"<!doctype html>…","data":{…}},"ask":null or "…"}.',
].join('\n');

const HOLD_MS = 20 * 60_000, WAIT_MS = 3 * 3600_000, PER_TICK = 5;
/** The breaker: this many keepings in a row failed, and the tiffin is left alone for REST_MS from the last one. */
export const TRIPS = 3, REST_MS = 24 * 3600_000;

/** The tiffins due, of the one place where it is named: an upkeep agreed, a cadence past the last time anyone kept them (as nextKeep says), and the breaker not tripped. */
export async function dueTiffins(db: D1Database, now: number, place: string | null = null, limit = PER_TICK): Promise<{ id: string; person: string; place: string }[]> {
  return (await db.prepare(`SELECT id, person_id AS person, place FROM tracks WHERE upkeep IS NOT NULL AND place = COALESCE(?, place)
      AND (kept_at IS NULL OR kept_at + (CASE cadence WHEN 'weekly' THEN 604800000 ELSE 86400000 END) <= ?)
      AND NOT ((SELECT COUNT(*) FROM (SELECT state FROM runs WHERE track_id = tracks.id AND kind = 'keep' ORDER BY started_at DESC LIMIT ${TRIPS}) WHERE state = 'failed') = ${TRIPS}
        AND (SELECT MAX(COALESCE(ended_at, started_at)) FROM runs WHERE track_id = tracks.id AND kind = 'keep') > ?)
    ORDER BY COALESCE(kept_at, 0), rowid LIMIT ?`).bind(place, now, now - REST_MS, limit).all<{ id: string; person: string; place: string }>()).results;
}

/** Takes the keeping of a tiffin until `until`, or false when another run holds it. */
async function claim(db: D1Database, id: string, now: number, until: number): Promise<boolean> {
  await db.prepare('DELETE FROM held WHERE key = ? AND expires_at < ?').bind('keep:' + id, now).run();
  return Boolean(await db.prepare("INSERT INTO held (key, value, expires_at) VALUES (?, '1', ?) ON CONFLICT(key) DO NOTHING RETURNING key").bind('keep:' + id, until).first());
}
const hold = (db: D1Database, id: string, until: number): Promise<unknown> => db.prepare('UPDATE held SET expires_at = ? WHERE key = ?').bind(until, 'keep:' + id).run();
const release = (db: D1Database, id: string): Promise<unknown> => db.prepare('DELETE FROM held WHERE key = ?').bind('keep:' + id).run();

/** Every string in a page's data, without an address on a site the keeper did not read. */
function scrub(v: unknown, read: readonly string[]): unknown {
  if (typeof v === 'string') return withoutUnread(v, read);
  if (Array.isArray(v)) return v.map((x) => scrub(x, read));
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, scrub(x, read)]));
  return v;
}

type Decision = { pages?: { id?: unknown; data?: unknown }[]; add?: { title?: unknown; subtitle?: unknown; html?: unknown; data?: unknown } | null; ask?: unknown };

/** Reads a tiffin's sources by their rules, cheapest kind first (src/track/sources.ts), against what it saw last time. */
export async function readSources(db: D1Database, t: { id: string; upkeep: { sources: Read['source'][] } }, get: Fetch, now: number): Promise<{ read: Read[]; seen: Seen }> {
  const seen = storedSeen((await db.prepare('SELECT seen FROM tracks WHERE id = ?').bind(t.id).first<{ seen: string | null }>())?.seen ?? null);
  // All at once: one slow source holds up only itself (each read has its own limit, READ_MS).
  const read = await Promise.all(t.upkeep.sources.map((s) => readSource(s, seen[s.url], get, now)));
  return { read, seen: Object.fromEntries(read.map((r) => [r.source.url, r.mark])) };
}

/** Keeps one tiffin of any place (staging's clock keeps Hermes's too, and each page keeps its own place), held so no other run keeps it at the same time; a failure waits WAIT_MS before the next try. */
export async function keepTiffin(env: Required<Pick<KeepEnv, 'DB' | 'R2'>> & KeepEnv, due: { id: string; person: string }, rails: Rails, get: Fetch, now = Date.now()): Promise<Kept> {
  const db = env.DB;
  if (!(await claim(db, due.id, now, now + HOLD_MS))) return { tiffin: due.id, outcome: 'busy', changed: 0 };
  const failed = async (error: string): Promise<Kept> => { await hold(db, due.id, now + WAIT_MS); return { tiffin: due.id, outcome: 'failed', changed: 0, error }; };
  try {
    const t = await tiffinFor(db, due.person, { id: due.id }, ANY_PLACE);
    if ('error' in t || !t.upkeep) { await release(db, due.id); return { tiffin: due.id, outcome: 'kept', changed: 0 }; }
    const upkeep = t.upkeep;
    const { read, seen } = await readSources(db, { id: t.id, upkeep }, get, now);
    const lines = await alignmentOf(db, due.person, t.id);
    const done = async (k: Omit<Kept, 'tiffin' | 'outcome'>): Promise<Kept> => {
      await db.prepare('UPDATE tracks SET seen = ? WHERE id = ?').bind(JSON.stringify(seen), t.id).run();
      await kept(db, t.id, 'tiffin', Math.max(now, Date.now()));
      await release(db, due.id);
      return { tiffin: due.id, outcome: 'kept', ...k };
    };
    // A pipe moves its page's data itself, with no model (sources.ts pipeInto): only what still has to be read is left for one.
    let piped = 0;
    const still = await stillOf(db, read.flatMap((r) => (r.source.into && r.source.page ? [r.source.page] : [])));
    for (const r of read) {
      const pipe = r.source.into && r.source.page ? { into: r.source.into, page: r.source.page } : null;
      if (!pipe || r.same || !r.text) continue;
      // The page's own agent is woken on this same read, where its policy says so; a page whose pipe stands still is not moved.
      await sourceChanged(db, pipe.page, r.source, now);
      if (still.has(pipe.page)) continue;
      const was = JSON.parse((await (await env.R2.get(`pages/${pipe.page}/data.json`))?.text()) ?? 'null') as unknown;
      const next = pipeInto(was, r.text, pipe.into);
      if (next === null) continue;
      const [out] = await patchData(env, due.person, pipe.page, next, 'pipe', null, Object.keys(pipe.into));
      if (!('error' in out)) piped++;
    }
    const left = read.filter((r) => !(r.source.into && r.source.page));
    // Cost follows change (sources rule 4): when every source said nothing new and nobody spoke, no model is asked.
    const spoke = lines.some((l) => l.who === 'person' && l.at > (t.keptAt ?? 0));
    if (read.length && left.every((r) => r.same) && !spoke) return done({ changed: piped, quiet: true, ...(piped ? { piped } : {}) });

    const origin = env.APP_ORIGIN ?? '';
    const pages = await pagesIn(db, due.person, t.id, ANY_PLACE, origin);
    const datas = await Promise.all(pages.map(async (p) => ({ id: p.id, title: p.title, subtitle: p.subtitle, data: JSON.parse((await (await env.R2.get(`pages/${p.id}/data.json`))?.text()) ?? 'null') as unknown })));
    const fresh = read.map((r, i) => ({ r, i })).filter((x) => x.r.text && !(x.r.source.into && x.r.source.page));
    const unchanged = read.map((r, i) => ({ r, i })).filter((x) => x.r.same).map((x) => `source ${x.i + 1}`);
    const parts: Part[] = [
      ...expertPart(await stanceOf(db, t.id)),
      { name: 'upkeep', text: JSON.stringify({ subject: t.subject, cadence: t.cadence, grows: upkeep.grows, watch: upkeep.watch, note: upkeep.note, ...(upkeep.character ? { character: upkeep.character } : {}) }) },
      ...(upkeep.character ? [{ name: 'character', text: `${CONTRACTS[upkeep.character].is}\nPage data: ${CONTRACTS[upkeep.character].data}\n${FRESH}` }] : []),
      { name: 'alignment', text: lines.slice(-20).map((l) => `${l.who}${l.page ? ` on ${l.page}` : ''}: ${quoted(l.text, 1000)}`).join('\n') || '(nothing said yet)' },
      { name: 'pages', text: JSON.stringify(datas).slice(0, 40_000) },
      ...(unchanged.length ? [{ name: 'unchanged', text: unchanged.join(', ') }] : []),
      ...fresh.map((x) => ({ name: `source ${x.i + 1}`, text: `${x.r.source.kind} ${x.r.source.url} (gives ${x.r.source.gives.join(', ')})\n${x.r.text}` })),
    ];

    // What it may touch: this tiffin's pages, its sources' sites and the libraries every page may load.
    const ours = new Set(pages.map((p) => p.id)), sites = [...upkeep.sources.map((s) => s.url), ...SCRIPT_HOSTS.map((h) => 'https://' + h + '/')];
    let changed = 0, added: string | undefined, faults: Fault[] = [];
    // What it did, for the run's audit; a refusal stands only while the page is still refused when the rounds end.
    const acts: Act[] = [], refused = new Map<string, Act>();
    // One answer, and one more when the checks refused part of it (src/track/character.ts): told what to fix.
    for (let round = 0; round < 2; round++) {
      let d: Decision;
      try {
        const a = await ask(rails, { tier: 'top', system: KEEP, user: faults.length ? [...parts, { name: 'faults', text: JSON.stringify(faults) }] : parts, own: ['alignment'], maxTokens: 24_000, json: true });
        d = JSON.parse(a.text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as Decision;
        if (!d || typeof d !== 'object') return await failed('BAD_ANSWER');
      } catch (e) {
        if (round > 0) break;
        return await failed(e instanceof Error ? e.message : 'MODEL_FAILED');
      }
      faults = [];
      for (const p of Array.isArray(d.pages) ? d.pages.slice(0, 20) : []) {
        if (typeof p?.id !== 'string' || !ours.has(p.id) || p.data === undefined) continue;
        const [out] = await patchData(env, due.person, p.id, scrub(p.data, sites), 'tiffin');
        if (!('error' in out)) { changed++; ours.delete(p.id); refused.delete(p.id); acts.push({ what: 'patch', page: p.id }); } else {
          refused.set(p.id, { what: 'refused', page: p.id, code: out.error });
          if (out.faults) faults.push(...out.faults.map((f) => ({ ...f, at: `${p.id} ${f.at}` })));
        }
      }
      if (!added && d.add && upkeep.grows !== 'one' && typeof d.add.html === 'string') {
        const [out] = await publishPage({ ...env, PLACE: await placeOfTrack(env.DB, t.id) }, due.person, { tiffin: t.id, title: d.add.title, subtitle: d.add.subtitle ?? null, html: noNewSites(d.add.html, '', sites), data: scrub(d.add.data ?? null, sites) }, get, 'tiffin');
        if (!('error' in out)) { added = out.id; refused.delete('add'); acts.push({ what: 'add', page: out.id }); } else {
          refused.set('add', { what: 'refused', code: out.error });
          if (out.faults) faults.push(...out.faults.map((f) => ({ ...f, at: `add ${f.at}` })));
        }
      }
      // Never a second question while one waits for the person (NOISY).
      const waiting = lines[lines.length - 1]?.who === 'curator';
      if (round === 0 && !waiting && typeof d.ask === 'string' && d.ask.trim()) {
        await align(db, due.person, { tiffin: t.id, ask: withoutUnread(d.ask, sites).slice(0, 1000) }, ANY_PLACE);
        acts.push({ what: 'ask' });
      }
      if (!faults.length) break;
    }
    return done({ changed: changed + piped, ...(piped ? { piped } : {}), ...(added ? { added } : {}), ...(faults.length ? { faults: faults.length } : {}), acts: [...acts, ...refused.values()] });
  } catch (e) {
    return failed(e instanceof Error ? e.message : 'KEEP_FAILED');
  }
}

/** A person's rails, as the talk uses them: their ChatGPT plan first, tiffin's key second, each with its limits. */
export async function railsOf(env: KeepEnv, person: string): Promise<Rails> {
  const plan = await planRailOf(env, person), house = houseRail(env, person);
  return { ...(plan ? { plan } : {}), ...(house ? { house } : {}) };
}

/** One scheduled tick: keeps the tiffins due, one after another, at most PER_TICK. */
export async function keepDue(env: KeepEnv, now = Date.now(), deps: { rails?: (person: string) => Rails | Promise<Rails>; get?: Fetch } = {}): Promise<Kept[]> {
  if (!env.DB || !env.R2) return [];
  const store = { ...env, DB: env.DB, R2: env.R2 };
  const out: Kept[] = [];
  for (const due of await dueTiffins(env.DB, now, env.PLACE ?? null)) {
    out.push(await keepTiffin(store, due, await (deps.rails ?? ((p) => railsOf(env, p)))(due.person), deps.get ?? fetch, now));
  }
  return out;
}

/*
 * With a queue (wrangler.toml), a tick only hands the tiffins due to it, each as a keep run (src/run/runs.ts): every
 * keeping gets its own invocation and its own fifteen minutes, its cost is written with it, and a tiffin still in its
 * wait after a failure (held) is not handed on again. Without one (local, tests), the tick keeps them itself (keepDue).
 */
export async function queueDue(env: KeepEnv & RunsEnv, now = Date.now()): Promise<string[]> {
  if (!env.DB || !env.RUNS) return [];
  const rules = await rulesOf(KEEP), sent: string[] = [];
  for (const due of await dueTiffins(env.DB, now, env.PLACE ?? null)) {
    if (await env.DB.prepare('SELECT 1 FROM held WHERE key = ? AND expires_at >= ?').bind('keep:' + due.id, now).first()) continue;
    const { row, fresh } = await openRun(env.DB, { person: due.person, kind: 'keep', lock: 'keep:' + due.id, track: due.id, asked: {}, rules, release: env.RELEASE ?? null, place: due.place }, now);
    if (fresh && (await send(env, row))) sent.push(row.id);
  }
  return sent;
}

/** The queue's consumer for a keep run: keeps its tiffin on metered rails, and ends the run as the keeping ended. */
export async function runKeep(env: KeepEnv, run: Row, get: Fetch = fetch): Promise<Kept | null> {
  if (!env.DB || !env.R2 || !run.track_id) { if (env.DB) await end(env.DB, run.id, { state: 'failed', code: 'NOT_HERE' }); return null; }
  const db = env.DB, watch = stopWatch(db, run.id);
  try {
    const k = await keepTiffin({ ...env, DB: db, R2: env.R2 }, { id: run.track_id, person: run.person_id }, metered(db, run.id, await railsOf(env, run.person_id), watch.signal), get);
    await end(db, run.id, k.outcome === 'kept' ? { state: 'made', page: k.added ?? null } : { state: k.error === 'STOPPED' ? 'stopped' : 'failed', code: k.outcome === 'busy' ? 'BUSY' : (k.error ?? 'KEEP_FAILED').slice(0, 60) });
    if (k.acts?.length) await logActs(db, run.id, k.acts).catch(() => undefined);
    return k;
  } finally {
    watch.done();
  }
}
