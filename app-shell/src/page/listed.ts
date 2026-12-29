import { publicGet, type Get } from '../safety/get.js';
import { sourceKey } from './opensource.js';
import type { OpenSource } from './terms.js';

/*
 * What an upload may name as the open source its page stands on (owner 2026-12-29): only a public repository that is really on
 * GitHub. Each address is asked for as git clone asks, with no key and nothing of the page or its maker. A public repository
 * answers with its refs; one that is private or was never there asks for a key (401), and an address of GitHub's own that only
 * reads like a repository's (github.com/topics/threejs) has none. One that was renamed leads on to where it is now: it is there,
 * and is named by the address it was sent with, which is what a spin-off's list is merged by (opensource.ts).
 *
 * GitHub silent, busy or in trouble is no answer, and never a no: what it said of a repository before stands, what the page names
 * already stays, and a new one is left out until it is sent again. A page goes up whatever is left out of its list.
 */
const KNOWN_MS = 30 * 86_400_000, ASK_MS = 5_000;
const ASKER = 'tiffin.club-open-source/1.0 (+https://tiffin.club)', REFS = 'application/x-git-upload-pack-advertisement';
/** tiffin's own repositories: they keep files for works, and are where none of them is from. */
const OURS = 'https://github.com/tiffin-club/';

/** What was left out of a list, and why, for whoever sent it. */
export interface LeftOut { name: string; url: string; why: 'NOT_PUBLIC' | 'OURS' | 'NO_ANSWER' }

/** Whether a public repository is there; null where GitHub gave no answer to go by. */
async function there(url: string, get: Get): Promise<boolean | null> {
  try {
    const r = await publicGet(get, `${url}.git/info/refs?service=git-upload-pack`, { headers: { 'user-agent': ASKER, 'git-protocol': 'version=2' } }, ASK_MS);
    void r?.res.body?.cancel().catch(() => undefined);
    if (!r || new URL(r.url).hostname !== 'github.com') return null;
    if (r.res.ok) return (r.res.headers.get('content-type') ?? '').startsWith(REFS) || null;
    return [401, 404, 410, 451].includes(r.res.status) ? false : null;
  } catch { return null; }
}

/**
 * What a page may name of the projects `said`, each once and in their order, and those left out. `has` is what it names now: where
 * none of `said` may be, that stays, but for what was just found not to be one.
 */
export async function listable(db: D1Database, said: readonly OpenSource[], has: readonly OpenSource[], get: Get, now = Date.now()): Promise<{ list: OpenSource[]; out: LeftOut[] }> {
  const keys = said.map((s) => sourceKey(s.url)).filter((k) => !k.startsWith(OURS));
  const known = new Map(keys.length ? (await db.prepare(`SELECT url, at FROM public_repos WHERE url IN (${keys.map(() => '?').join(',')})`).bind(...keys).all<{ url: string; at: number }>()).results.map((r) => [r.url, r.at]) : []);
  const due = keys.filter((k) => !(now - (known.get(k) ?? -Infinity) < KNOWN_MS));
  const answers = new Map(await Promise.all(due.map(async (k) => [k, await there(k, get)] as const)));
  const learnt = [...answers].flatMap(([k, yes]) => (yes ? [db.prepare('INSERT INTO public_repos (url, at) VALUES (?, ?) ON CONFLICT (url) DO UPDATE SET at = excluded.at').bind(k, now)]
    : yes === false && known.has(k) ? [db.prepare('DELETE FROM public_repos WHERE url = ?').bind(k)] : []));
  if (learnt.length) await db.batch(learnt);
  const held = new Set(has.map((s) => sourceKey(s.url))), list: OpenSource[] = [], out: LeftOut[] = [];
  for (const s of said) {
    const k = sourceKey(s.url), yes = answers.get(k), why = k.startsWith(OURS) ? 'OURS' : yes === false ? 'NOT_PUBLIC' : yes === null && !known.has(k) && !held.has(k) ? 'NO_ANSWER' : null;
    if (why) out.push({ name: s.name, url: s.url, why }); else list.push(s);
  }
  return { list: list.length ? list : besides(has, out), out };
}
/** Those of `these` that `others` does not have, by address. */
export const besides = <T extends { url: string }>(these: readonly T[], others: readonly { url: string }[]): T[] => these.filter((x) => !others.some((o) => sourceKey(o.url) === sourceKey(x.url)));
