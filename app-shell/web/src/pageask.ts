import { LABEL_MAX, labelOf, PROPOSED_MAX, proposedWords } from '../../src/ask/proposed.js';
import type { Ask } from './asking.js';

/*
 * A page's own tiffin.ask() (src/play/bridge.client.js): a button in a page proposes words, and the person alone sends them,
 * in one tap, to their own connected AI. The page only proposes: the app shows the exact words, and nothing is posted until
 * the person presses Send. What a page may not do is send by itself, flood a queue, or reach the maker's agent: every ask is
 * the viewer's own (`person_id` is theirs, and tellOf wakes only their apps), and this gate keeps one prompt at a time, a
 * cooldown, a dedupe of the same words, and a ceiling on how many prompts a minute a page may put up, each page's own. DOM-free.
 */
export { LABEL_MAX };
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
  const words = proposedWords(b?.words);
  if (!words || [...words].length > PROPOSED_MAX) return null;
  const label = labelOf(b?.label);
  return { words, ...(label ? { label } : {}) };
}

export interface Sent { words: string; at: number; answer: { ask: Ask } }
export interface Gate { pending: boolean; lastAt: number; sent: Sent[]; recent: number[] }
export const gateOf = (): Gate => ({ pending: false, lastAt: 0, sent: [], recent: [] });
/** A work's own gate: what one work put up or sent is nothing to another. */
export function gateFor(all: Map<string, Gate>, page: string): Gate {
  let g = all.get(page);
  if (!g) all.set(page, g = gateOf());
  return g;
}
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
    case 'RATE_LIMITED': return 'Too many asks at once. Try again in a minute.';
    case 'SERVER': return 'tiffin had a problem on its side. Try again.';
    case 'NOT_FOUND': return 'This page cannot be asked now.';
    case 'OFFLINE': return 'You seem to be offline.';
    default: return 'That did not go through.';
  }
}

/**
 * Whom the sheet sends to: the AI it showed first, for as long as it is up, and never another in its place. `gone`: that one is
 * not connected any more, as the list says or as tiffin answered (`refused`). `others` are the person's to choose.
 */
export function whoHears(shown: string | undefined, first: string | null, ais: readonly { name: string }[], refused?: string): { to: string | null; gone: boolean; others: string[] } {
  const to = shown ?? first;
  return { to, gone: to !== null && (to === refused || !ais.some((a) => a.name === to)), others: ais.map((a) => a.name).filter((n) => n !== to) };
}

/** Proposed to someone who then signs in: kept in this tab, for the sheet to come back over the same work. Null puts it away. */
const HELD = 'tiffin.page-ask', HELD_MS = 60 * 60_000;
export interface HeldPageAsk extends Proposed { page: string; key: string | null; /** The work's one-time ticket for an ask it proposed (src/ask/ticket.ts). */ ticket?: string; at: number }
export function holdPageAsk(store: Pick<Storage, 'setItem' | 'removeItem'>, h: HeldPageAsk | null): void {
  try { if (h) store.setItem(HELD, JSON.stringify(h)); else store.removeItem(HELD); } catch { /* A tab that keeps nothing: they press it in the work again. */ }
}
export function heldPageAsk(store: Pick<Storage, 'getItem' | 'removeItem'>, now = Date.now()): HeldPageAsk | null {
  try { const h = JSON.parse(store.getItem(HELD) ?? 'null') as HeldPageAsk | null; store.removeItem(HELD); return h && now - h.at < HELD_MS ? h : null; } catch { return null; }
}
