import type { Ask } from './asking.js';

/*
 * A page's own tiffin.ask() (src/play/bridge.client.js): a button in a page proposes words, and the person alone sends them,
 * in one tap, to their own connected AI. The page only proposes: the app shows the exact words, and nothing is posted until
 * the person presses Send. What a page may not do is send by itself, flood a queue, or reach the maker's agent: every ask is
 * the viewer's own (`person_id` is theirs, and tellOf wakes only their apps), and this gate keeps one prompt at a time, a
 * cooldown, a dedupe of the same words, and a ceiling on how many prompts a minute a page may put up. DOM-free.
 */
export const WORDS_MAX = 4000;
export const LABEL_MAX = 60;
/** A page's prompt waits at least this long after the last one was put up (an ask of the person's own or a cancelled one). */
export const COOLDOWN_MS = 2000;
/** The same words, sent again this soon, answer with the ask it already made instead of posting another. */
export const DEDUPE_MS = 10_000;
/** How many prompts one page may put up in a window. */
export const BURST_MAX = 6;
export const BURST_WINDOW_MS = 60_000;

export interface Proposed { words: string; label?: string }
/** What tiffin.ask() proposed: its words as the server keeps them, within the limit, and a short label of the page's own. */
export function proposedOf(body: unknown): Proposed | null {
  const b = body && typeof body === 'object' && !Array.isArray(body) ? body as { words?: unknown; label?: unknown } : null;
  const raw = typeof b?.words === 'string' ? b.words : '';
  const words = raw.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  if (!words || [...words].length > WORDS_MAX) return null;
  const label = typeof b?.label === 'string' ? b.label.replace(/\s+/g, ' ').trim().slice(0, LABEL_MAX) : '';
  return { words, ...(label ? { label } : {}) };
}

export interface Sent { words: string; at: number; answer: { ask: Ask } }
export interface Gate { pending: boolean; lastAt: number; sent: Sent[]; recent: number[] }
export const gateOf = (): Gate => ({ pending: false, lastAt: 0, sent: [], recent: [] });
export type Verdict = { ok: true } | { ok: false; error: 'BUSY' | 'COOLDOWN' | 'RATE_LIMITED'; retryIn?: number } | { ok: false; error: 'DUPLICATE'; answer: { ask: Ask } };

/** Whether a page's prompt may open its one-tap sheet now. */
export function admit(g: Gate, words: string, now: number): Verdict {
  if (g.pending) return { ok: false, error: 'BUSY' };
  if (g.lastAt && now - g.lastAt < COOLDOWN_MS) return { ok: false, error: 'COOLDOWN', retryIn: COOLDOWN_MS - (now - g.lastAt) };
  const prior = g.sent.find((s) => s.words === words && now - s.at < DEDUPE_MS);
  if (prior) return { ok: false, error: 'DUPLICATE', answer: prior.answer };
  const recent = g.recent.filter((t) => now - t < BURST_WINDOW_MS);
  if (recent.length >= BURST_MAX) return { ok: false, error: 'RATE_LIMITED', retryIn: BURST_WINDOW_MS - (now - recent[0]!) };
  return { ok: true };
}
/** A prompt is on the screen: one at a time, counted where it stands now and for the cooldown after it. */
export function opened(g: Gate, now: number): void {
  g.pending = true; g.lastAt = now;
  g.recent = [...g.recent.filter((t) => now - t < BURST_WINDOW_MS), now];
}
/** The sheet is gone (sent or cancelled). */
export function closed(g: Gate): void { g.pending = false; }
/** What was sent, to answer the same words again within DEDUPE_MS without a second post. */
export function sentOf(g: Gate, words: string, at: number, answer: { ask: Ask }): void {
  g.sent = [...g.sent.filter((s) => at - s.at < DEDUPE_MS), { words, at, answer }];
}

/** Why a send did not go through, as one line for the sheet. */
export function whyNot(error: string | undefined): string {
  switch (error) {
    case 'ASK_LIMIT': return 'Too many asks are waiting already.';
    case 'NOT_CONNECTED': return 'That AI is not connected now.';
    case 'NOT_FOUND': return 'This page cannot be asked now.';
    case 'SIGN_IN': return 'Sign in to send this to your own AI.';
    case 'NO_AI': return 'No AI connected yet.';
    case 'OFFLINE': return 'You seem to be offline.';
    default: return 'That did not go through.';
  }
}
