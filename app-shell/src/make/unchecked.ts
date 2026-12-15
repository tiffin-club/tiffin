import type { Part } from '../safety/outside.js';
import type { Spec } from './order.js';

/*
 * The figures a page leaves unchecked (#512, QA #7: all 18 cells of a hot-spring page said "확인 전" though the run's
 * search had read a price guide, and the done card looked like any other). What is a cell left open is code; what fills
 * it is a search that must name the page it read the figure on, and a figure from a page it did not read is not kept.
 */

/** An unchecked cell, in the words a page writes it: Korean and English. A line that promises to fill later is not one. */
const UNCHECKED = /확인\s?전|미확인|확인되지\s?않|not (?:yet )?checked(?: yet)?|unchecked|unconfirmed|\bTBD\b/gi;

/** How many cells a page leaves unchecked, in its words or its script; its styles are not read. */
export function uncheckedIn(html: string): number {
  return html.replace(/<style[\s\S]*?<\/style>/gi, ' ').match(UNCHECKED)?.length ?? 0;
}

const open = (s: string): boolean => { UNCHECKED.lastIndex = 0; return UNCHECKED.test(s); };

/** The order's lines (its copy and its back's words) that hold an unchecked figure. */
export function uncheckedLines(spec: Spec): string[] {
  return [...spec.copy, ...spec.back.map((b) => b.text)].filter(open);
}

/** The one search that fills the lines left open. A constant: the lines and the subject go in the material. */
export const FILL = [
  'You check the figures a page left open. The material holds what the page is about ("brief"), the page\'s lines in order ("page") and its lines left unchecked ("open"), one a line.',
  'A line in "open" can be a bare cell: the lines next to it in "page" say what place or thing it belongs to.',
  'Search once for each place or thing, not once for each line, in the language the place\'s own pages are written in, with its name as those pages write it.',
  'Fill a line only with a figure that a page you opened states, as it states it: its unit, and its date or season where it gives one. The page must be about that very place or thing: its own site, its operator, or a listing that names it.',
  'A distance or a travel time counts only from a page that gives it between the same two points.',
  'Answer with JSON only: {"filled":[{"line":"the open line, exactly","with":"the same line with the figure in place of the unchecked words","source":"https://the page that states it"}]}. Leave out every line you did not find: it stays unchecked.',
].join('\n');

/** What the search is given: the brief, the order's lines in order (so a bare cell has its place beside it) and the open lines. */
export function fillMaterial(brief: string, spec: Spec): Part[] {
  return [{ name: 'brief', text: brief }, { name: 'page', text: [...spec.copy, ...spec.back.map((b) => b.text)].join('\n') }, { name: 'open', text: [...new Set(uncheckedLines(spec))].join('\n') }];
}

/**
 * The order with the lines the search filled: kept only for a line that was open, a filled line with a figure in it and
 * no unchecked word left, and a source among the pages the search read. A line the order holds twice is never filled: one
 * figure would go into cells about different things. Anything else leaves the order as it was.
 */
export function filledSpec(spec: Spec, answer: string, read: readonly string[]): Spec {
  let got: unknown;
  try { got = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)); } catch { return spec; }
  const all = uncheckedLines(spec), known = new Set(read);
  const lines = new Set(all.filter((l) => all.indexOf(l) === all.lastIndexOf(l)));
  const swap = new Map<string, string>();
  for (const f of ((got as { filled?: unknown } | null)?.filled ?? []) as { line?: unknown; with?: unknown; source?: unknown }[]) {
    if (!f || typeof f.line !== 'string' || typeof f.with !== 'string' || typeof f.source !== 'string') continue;
    const w = f.with.trim();
    if (lines.has(f.line) && known.has(f.source) && /\d/.test(w) && !open(w) && w.length <= 200) swap.set(f.line, w);
  }
  if (!swap.size) return spec;
  return { ...spec, copy: spec.copy.map((c) => swap.get(c) ?? c), back: spec.back.map((b) => (swap.has(b.text) ? { ...b, text: swap.get(b.text)! } : b)) };
}

/**
 * A page that still marks figures unchecked once the fill checked every line its order left open (QA 12-15, after #512: the
 * values were right and all five rows still said "확인 전"). A fault the builder is told, so the page shows them checked. Only
 * where the fill checked something: a figure nobody looked up stays marked as it is. The kit (its own JSON) is not read.
 */
export function overMarked(html: string, open: number, filled: number): string[] {
  if (!filled || open) return [];
  const n = uncheckedIn(html.replace(/<script[^>]*id=["']tiffin-kit["'][^>]*>[\s\S]*?<\/script>/gi, ' '));
  return n ? [`every figure on the order was checked against the page it was read on: the page marks ${n} as unchecked; show each as checked, with its source link where the order gives one`] : [];
}
