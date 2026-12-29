import type { Preview } from './preview.js';

/*
 * Before and after (2026-12-28): the last preview of the same work is held, and the next one is told what changed
 * between the two — the numbers it measured, never a verdict of its own. A creator's review asked for it: "show exactly
 * how each iteration improves quality". Nothing here is a rule and nothing refuses a page; the checks and the frames
 * are the ones preview_page already measured, and a number the last preview did not have is left out of the comparison.
 *
 * The work is known by its own title (its <title>, else its first heading), kept per person for a week: the same work
 * edited is the same title, and another work is another one. Frame time is the 95th percentile of the page's own work
 * in a frame, measured in tiffin's browser without a GPU, so two runs can differ with the machine's load.
 *
 * The failure loop guard (2026-12-28, the TokenEconomizer pattern): a worst-first row that stood unchanged from the
 * preview before is flagged once, in loopOf, and from then on it is not told its exact fix again — one line says the
 * same finding repeated, so the agent changes its approach or decides to go on as it is instead of previewing the
 * same page again. The guard redirects; it never refuses a page or stops a call.
 */
export interface Seen {
  at: number;
  title: string;
  /** One frame's own work, 95th percentile in ms, or null where none was timed. */
  frameMs: number | null;
  passed: number;
  of: number;
  /** Names of the quality checks that failed. */
  failed: string[];
  /** Worst-first rows, and their keys (the same cut worstRows dedupes by). */
  worst: number;
  worstKeys: string[];
  /** How many previews in a row each worst-first row (by its key) has stood unchanged; absent in one kept before 2026-12-28. */
  streaks?: Record<string, number>;
  refused: boolean;
  slop: boolean;
  pacing: number;
  genre: string;
}

/** A worst-first row that stood unchanged from the preview before: the same finding came back. */
export interface LoopGuard {
  /** The rows, by the key deltaOf names them by (the problem's first 44 characters, lower case), worst first, at most five. */
  repeated_worst: string[];
  /** The most previews in a row any of them has stood unchanged (2 is the first repeat). */
  rounds: number;
  /** One line: the same finding repeated — change the approach, or decide to go on as it is. */
  said: string;
}

/** The snapshot a preview leaves for the next one of the same work. `prev`: its last preview, where one was kept, for the streaks. */
export function seenOf(v: Preview, at: number, title: string, prev: Seen | null = null): Seen {
  const worstKeys = v.worst.map((w) => w.problem.slice(0, 44).toLowerCase());
  const streaks: Record<string, number> = {};
  for (const k of worstKeys) streaks[k] = (prev?.streaks?.[k] ?? (prev && prev.worstKeys.includes(k) ? 1 : 0)) + 1;
  return {
    at, title, frameMs: v.frameMs,
    passed: v.quality.score.passed, of: v.quality.score.of,
    failed: v.quality.checks.filter((c) => !c.ok).map((c) => c.name),
    worst: v.worst.length, worstKeys, streaks,
    refused: v.refused !== null, slop: v.slop !== null, pacing: v.pacing.issues.length, genre: v.quality.genre,
  };
}

/**
 * The loop guard: the worst-first rows of this preview that stood unchanged from the one before, and one short line
 * of what to do (2026-12-28). null where none of them did, and on a first preview.
 */
export function loopOf(prev: Seen | null, cur: Seen): LoopGuard | null {
  if (!prev) return null;
  const repeated_worst = cur.worstKeys.filter((k) => prev.worstKeys.includes(k));
  if (!repeated_worst.length) return null;
  const rounds = Math.max(...repeated_worst.map((k) => cur.streaks?.[k] ?? 2));
  return {
    repeated_worst, rounds,
    said: `Loop guard: the same worst-first row repeated unchanged since your last preview (${repeated_worst.join('; ')}), ${rounds} previews running. Its exact fix is not told again: the same fix was tried, or the page did not change. Try a different approach, or decide to go on as it is.`,
  };
}

export interface Delta {
  /** When the preview it is held against was taken (ISO, UTC). */
  at: string;
  frame_ms?: { before: number; after: number; change: number; pct: number };
  checks?: { passed: number; of: number; before_passed: number; before_of: number; resolved: string[]; added: string[] };
  worst?: { before: number; after: number; resolved: number; added: number };
  refused?: { before: boolean; after: boolean };
  /** Which way the measured numbers moved; 'same' where none did. */
  direction: 'better' | 'worse' | 'same' | 'mixed';
  /** How many measured problems the last preview named are gone (failed checks + worst rows). */
  resolved: number;
  /** The same in one line, as preview_page says it. */
  said: string;
}

const ms = (n: number): string => `${Math.round(n * 10) / 10} ms`;
const utc = (t: number): string => new Date(t).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

/** The difference between two previews of one work, as numbers and one line; null where nothing measured can be compared. */
export function deltaOf(prev: Seen, cur: Seen): Delta | null {
  const bits: string[] = [], better: boolean[] = [], worse: boolean[] = [];
  const d: Omit<Delta, 'direction' | 'resolved' | 'said'> = { at: new Date(prev.at).toISOString() };
  let resolved = 0;

  if (prev.frameMs !== null && cur.frameMs !== null) {
    const change = Math.round((cur.frameMs - prev.frameMs) * 10) / 10, pct = prev.frameMs > 0 ? Math.round((change / prev.frameMs) * 1000) / 10 : 0;
    d.frame_ms = { before: prev.frameMs, after: cur.frameMs, change, pct };
    bits.push(`frame (p95, no-GPU browser) ${ms(prev.frameMs)} -> ${ms(cur.frameMs)} (${change > 0 ? '+' : ''}${change} ms, ${pct > 0 ? '+' : ''}${pct}%)`);
    if (change <= -0.05) better.push(true); else if (change >= 0.05) worse.push(true);
  }

  const res = prev.failed.filter((n) => !cur.failed.includes(n)), add = cur.failed.filter((n) => !prev.failed.includes(n));
  d.checks = { passed: cur.passed, of: cur.of, before_passed: prev.passed, before_of: prev.of, resolved: res, added: add };
  resolved += res.length;
  bits.push(`checks ${prev.passed} of ${prev.of} -> ${cur.passed} of ${cur.of}${res.length || add.length ? ` (${[...(res.length ? [`resolved: ${res.join(', ')}`] : []), ...(add.length ? [`new: ${add.join(', ')}`] : [])].join('; ')})` : ''}`);
  const checkDelta = (cur.of - cur.passed) - (prev.of - prev.passed);
  if (checkDelta < 0 || res.length > add.length) better.push(true); else if (checkDelta > 0 || add.length > res.length) worse.push(true);

  const wr = prev.worstKeys.filter((k) => !cur.worstKeys.includes(k)), wa = cur.worstKeys.filter((k) => !prev.worstKeys.includes(k));
  d.worst = { before: prev.worst, after: cur.worst, resolved: wr.length, added: wa.length };
  resolved += wr.length;
  bits.push(`worst rows ${prev.worst} -> ${cur.worst}${wr.length || wa.length ? ` (${wr.length} resolved, ${wa.length} new)` : ''}`);
  if (cur.worst < prev.worst) better.push(true); else if (cur.worst > prev.worst) worse.push(true);

  if (prev.refused !== cur.refused) {
    d.refused = { before: prev.refused, after: cur.refused };
    bits.push(cur.refused ? 'publish_page would now send it back' : 'publish_page would no longer send it back');
    (cur.refused ? worse : better).push(true);
  }

  const direction: Delta['direction'] = better.length && worse.length ? 'mixed' : better.length ? 'better' : worse.length ? 'worse' : 'same';
  const head = `Since your last preview of this work (${utc(prev.at)}): `;
  const said = direction === 'same'
    ? `${head}no measured change (frame ${cur.frameMs === null ? 'not timed' : ms(cur.frameMs)}, checks ${cur.passed} of ${cur.of}, worst rows ${cur.worst}).`
    : `${head}${bits.join('; ')}. ${direction === 'better' ? 'Better on what was measured.' : direction === 'worse' ? 'Worse on what was measured.' : 'Better in some measures and worse in others.'}`;
  return { ...d, direction, resolved, said };
}
