/*
 * A room (CONTEXT.md, Room): people in one page together, at once. This is what one is held to, and how a version of a page says
 * it has one. Nothing opens a room yet: how it will be is docs/ROOMS-AND-LIMITS.md.
 */
/** What a version may say it needs of tiffin beyond playing by itself (`page_versions.capabilities`). */
export const CAPABILITIES = ['room'] as const;
export type Capability = (typeof CAPABILITIES)[number];

/** The list kept with a version, read back: a name tiffin does not know is not there, and a version that said nothing plays by itself. */
export function capabilitiesOf(kept: string | null): Capability[] {
  let said: unknown;
  try { said = JSON.parse(kept ?? '[]'); } catch { return []; }
  return Array.isArray(said) ? CAPABILITIES.filter((c) => said.includes(c)) : [];
}

/** How often one player may send: frames a second, and as many at once after a pause. The page says which as it opens a room. */
export const PACES = {
  /** A turn, a card, a vote, a word. */ turns: { frames_s: 1, frames_burst: 5 },
  /** Everybody moving at once. */ moving: { frames_s: 10, frames_burst: 20 },
} as const;
export type Pace = keyof typeof PACES;

/** The most any room may be, whatever a membership gives. */
export const ROOM = {
  /** In one room at once. */ people: 8,
  /** A room is over this long after it opened. */ life_ms: 60 * 60_000,
  /** A room where nobody has touched their own screen or keys for this long is over, whatever their pages go on sending. */ idle_ms: 5 * 60_000,
  /** A room is over this long after its last player left: at once. It lives on the phones in it, and nothing stands by without them. */ empty_ms: 0,
  /** A token opens one connection, once, within this long; and a room nobody came into by then is over. */ token_ms: 60_000,
  /** One frame, as sent. */ frame_bytes: 4096,
  /** One player's frames together, a second, at either pace; after a pause as many seconds' worth at once as their frames. */ bytes_s: 4096,
} as const;

/**
 * What is so of a player now (where they are, which way they turn), kept light for any page: the page hands all of it over as often
 * as it draws, and the bridge sends what changed, in whole steps, to those who are near. Beats are the pace's frames (PACES).
 */
export const STATE = {
  /** The most numbers one player may keep. */ numbers: 64,
  /** All of them go again, to everybody, once in so many beats, and whenever somebody comes in. */ whole_beats: 50,
  /** Whoever is further off than the page says is near hears one beat in so many. */ far_beats: 4,
  /** Others are drawn so many beats behind, between two things that were so. */ behind_beats: 2,
  /** With nothing newer they go on as they were going for so many beats, and then stand. */ guess_beats: 2,
} as const;

/** The rooms of works whose makers are Free: one purse for all of them, let out day by day, and never a member's. */
export const FREE_ROOMS = {
  /** Room-minutes a UTC month, all of them together. */ minutes_month: 10_000,
  /** One maker's, a UTC day. */ minutes_day: 60,
  /** One room is over this long after it opened. */ life_ms: 30 * 60_000,
} as const;
/** What of the shared minutes is let out by this day: a month's in equal days, and what a day leaves is there the next. */
export function freeSoFar(now: number): number {
  const d = new Date(now), days = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  return Math.floor(FREE_ROOMS.minutes_month * d.getUTCDate() / days);
}
