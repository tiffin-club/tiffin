import { PAGE_ALL_MAX, PAGE_FILES_MAX } from '../page/limits.js';

/*
 * What a person has of tiffin (CONTEXT.md, Membership): Free, or Pro, Max or Team while they pay for it, as whoever sells it says
 * (`memberships`); and Pro for the steward of a library (src/page/steward.ts) that somebody else's work in the Lounge stands on.
 * It is read from those rows each time and kept nowhere, so it ends as they do.
 *
 * Publishing, playing, sharing and going on from a work ask for no membership. Over a limit nothing is refused or taken down: the
 * work is up and its link plays, and its check waits, as one does whose maker's day is spent (src/page/checks.ts), with its place
 * in the Lounge. No limit holds anybody where MEMBERSHIPS is not `on`, which it is nowhere yet.
 */
export interface MembershipEnv { DB?: D1Database; /** `on` where the limits hold. */ MEMBERSHIPS?: string }
export const TIERS = ['free', 'pro', 'max', 'team'] as const;
export type Tier = (typeof TIERS)[number];
/** How a subscription stands with whoever sells it. */
export type State = 'active' | 'late' | 'ending' | 'ended';

export interface Limits { /** Bytes of one work, and its files: the same for everyone (src/page/limits.ts). */ work: number; files: number; /** Bytes of all their works together. */ kept: number; /** Times a month tiffin's own browser plays something for them: a check, or a preview or a look their agent asks for (src/make/held.ts). */ checks: number; /** A library's new version played in the works that stand on it before it is out: nothing does it yet. */ library_runs: boolean }
const GB = 1_000_000_000;
const FREE: Limits = { work: PAGE_ALL_MAX, files: PAGE_FILES_MAX, kept: GB, checks: 100, library_runs: false };
const PRO: Limits = { ...FREE, kept: 10 * GB, checks: 300 };
/** Max and Team have no numbers of their own yet: until they do, they have Pro's. */
const LIMITS: Record<Tier, Limits> = { free: FREE, pro: PRO, max: PRO, team: { ...PRO, library_runs: true } };
export const limitsOf = (tier: Tier): Limits => LIMITS[tier];

/** How long one that goes on is held to after the time paid for, while the seller's word of the next payment is on its way. */
export const GRACE_MS = 3 * 86_400_000;

export interface Has { tier: Tier; /** What it stands on; null for Free. */ by: 'paid' | 'steward' | null; /** Until when that holds, ms; null where no time is known. */ until: number | null }
export async function tierOf(db: D1Database, person: string, now = Date.now()): Promise<Has> {
  const paid = (await db.prepare("SELECT tier, until FROM memberships WHERE person_id = ?1 AND (until IS NULL AND state != 'ended' OR state IN ('active', 'late') AND until > ?2 - ?3 OR state = 'ending' AND until > ?2)")
    .bind(person, now, GRACE_MS).all<{ tier: Tier; until: number | null }>()).results.sort((a, b) => TIERS.indexOf(b.tier) - TIERS.indexOf(a.tier))[0];
  if (paid) return { tier: paid.tier, by: 'paid', until: paid.until };
  // Somebody else's work, in the Lounge, that names the library with its licence: an empty project of one's own brings nothing.
  const runs = await db.prepare(`SELECT MAX(s.until) AS until FROM library_stewards s WHERE s.person_id = ?1 AND s.until > ?2 AND EXISTS (
      SELECT 1 FROM page_open_sources o JOIN pages p ON COALESCE(p.copy_of, p.id) = o.page_id WHERE o.url = s.url AND o.license IS NOT NULL
        AND p.made_by != s.person_id AND p.lounge_at IS NOT NULL AND p.hidden_at IS NULL AND p.disabled_at IS NULL AND p.deleted_at IS NULL)`)
    .bind(person, now).first<{ until: number | null }>();
  return runs?.until ? { tier: 'pro', by: 'steward', until: runs.until } : { tier: 'free', by: null, until: null };
}

export interface Used { kept: number; checks: number }
/** What their works weigh now (src/page/weight.ts), and how often this month (UTC) tiffin played something for them (src/make/held.ts). */
export async function usedOf(db: D1Database, person: string, now = Date.now()): Promise<Used> {
  const month = new Date(now).toISOString().slice(0, 7);
  return (await db.prepare(`SELECT (SELECT COALESCE(SUM(bytes), 0) FROM pages WHERE made_by = ?1 AND copy_of IS NULL AND deleted_at IS NULL) AS kept,
      (SELECT COALESCE(SUM(n), 0) FROM spend WHERE key = 'look:' || ?1 AND day >= ?2 || '-01' AND day <= ?2 || '-31') AS checks`).bind(person, month).first<Used>())!;
}

/** Whether a work of theirs is checked now, or waits: always now, where the limits hold nobody. */
export async function roomFor(env: MembershipEnv, person: string, now = Date.now()): Promise<boolean> {
  if (env.MEMBERSHIPS !== 'on' || !env.DB) return true;
  const [has, used] = await Promise.all([tierOf(env.DB, person, now), usedOf(env.DB, person, now)]), most = limitsOf(has.tier);
  return used.checks < most.checks && used.kept <= most.kept;
}
