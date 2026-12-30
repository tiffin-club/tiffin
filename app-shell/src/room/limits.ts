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

/** The most any room may be, whatever a membership gives. */
export const ROOM = {
  /** In one room at once. */ people: 8,
  /** A room is over this long after it opened. */ life_ms: 60 * 60_000,
  /** A room where nobody has touched their own screen or keys for this long is over, whatever their pages go on sending. */ idle_ms: 5 * 60_000,
  /** A token opens one connection, once, within this long. */ token_ms: 60_000,
  /** One frame, as sent. */ frame_bytes: 4096,
  /** Frames a second from one player, and as many at once after a pause. */ frames_s: 10, frames_burst: 20,
  /** Open at once in all of tiffin. */ open: 50,
  /** Minutes of rooms in all of tiffin, a UTC day and a UTC month. */ minutes_day: 4_000, minutes_month: 60_000,
} as const;
