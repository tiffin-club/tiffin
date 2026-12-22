import type { Read } from './read.js';
import type { Seen } from './strip.js';

/*
 * A person's own signals, kept per person on the server (src/marks/signals.ts) and per device as a cache. Signed out,
 * the device copy is all there is. This module only reads and folds them; App.tsx sends what changed.
 */

/** One page's signal, as the server keeps it. */
export interface Sig { page: string; read_at: number | null; used: number | null; w: number; w_at: number | null; h: number | null; left_at: number | null; done: boolean }
export type Sigs = Record<string, Sig>;

const blank = (page: string): Sig => ({ page, read_at: null, used: null, w: 0, w_at: null, h: null, left_at: null, done: false });
const least = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.min(a, b));
const most = (a: number | null, b: number | null): number | null => (a === null ? b : b === null ? a : Math.max(a, b));

/** Two copies of one page's signal as one, the way the server folds them: first read, most plays, newer weight, later leaving. */
export function foldSig(a: Sig, b: Sig): Sig {
  const wb = b.w_at !== null && (a.w_at === null || b.w_at >= a.w_at), lb = b.left_at !== null && (a.left_at === null || b.left_at >= a.left_at);
  return { page: a.page, read_at: least(a.read_at, b.read_at), used: most(a.used, b.used), w: wb ? b.w : a.w, w_at: wb ? b.w_at : a.w_at, h: wb ? (b.h ?? a.h) : a.h, left_at: most(a.left_at, b.left_at), done: lb ? b.done : a.done };
}

/** The server's list folded into the device's. */
export function foldSigs(local: Sigs, server: Sig[]): Sigs {
  const out: Sigs = { ...local };
  for (const s of server) out[s.page] = out[s.page] ? foldSig(out[s.page]!, s) : s;
  return out;
}

/** What the device kept before signals were kept per person: its read and seen marks, as signals. */
export function sigsOfDevice(read: Read, seen: Seen): Sigs {
  const out: Sigs = {};
  for (const [id, at] of Object.entries(read)) if (typeof at === 'number') out[id] = { ...blank(id), read_at: at };
  for (const [id, n] of Object.entries(seen)) if (id !== '_' && typeof n === 'number') out[id] = { ...(out[id] ?? blank(id)), used: n };
  return out;
}

/** The read marks the signals hold, over the device's. */
export function readOfSigs(read: Read, sigs: Sigs): Read {
  const out: Read = { ...read };
  for (const s of Object.values(sigs)) if (s.read_at !== null) out[s.page] = out[s.page] ? Math.min(out[s.page]!, s.read_at) : s.read_at;
  return out;
}

/** The seen plays the signals hold, over the device's. */
export function seenOfSigs(seen: Seen, sigs: Sigs): Seen {
  const out: Seen = { ...seen };
  for (const s of Object.values(sigs)) if (s.used !== null) out[s.page] = Math.max(out[s.page] ?? 0, s.used);
  return out;
}

/** What the server does not have yet: each page whose device copy says more than the server's. */
export function unsent(local: Sigs, server: Sigs): Sig[] {
  return Object.values(local).filter((s) => {
    const t = server[s.page];
    if (!t) return true;
    const f = foldSig(t, s);
    return f.read_at !== t.read_at || f.used !== t.used || f.w_at !== t.w_at || f.left_at !== t.left_at;
  });
}

export const SIGS = 'tiffin.signals';
export function sigsOf(kept: string | null): Sigs {
  try { const s = JSON.parse(kept ?? 'null') as Sigs | null; if (s && typeof s === 'object' && !Array.isArray(s)) return s; } catch { /* kept badly: begin again */ }
  return {};
}
