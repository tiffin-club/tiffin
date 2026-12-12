import { pageFaults, pageIn } from './whole.js';

/*
 * A fix is edits to the page as it is, not a page written again (staging 2026-12-11: a fix written whole took 235 s). The
 * fixer's prompts are in src/page/make.ts; what an answer of edits does to a page is here.
 */
/** The page with a fixer's edits applied, or why they do not fit: an edit not found once, or no whole page after. */
export function patchOf(html: string, answer: string): { html: string } | { why: string } {
  let o: { edits?: unknown };
  try { o = JSON.parse(answer.slice(answer.indexOf('{'), answer.lastIndexOf('}') + 1)) as { edits?: unknown }; } catch { return { why: `the answer is not JSON: ${JSON.stringify(answer.slice(0, 120))}` }; }
  if (!Array.isArray(o.edits) || !o.edits.length) return { why: 'the answer has no edits' };
  let h = html;
  for (const [n, e] of (o.edits as { find?: unknown; replace?: unknown }[]).entries()) {
    if (typeof e?.find !== 'string' || !e.find || typeof e.replace !== 'string') return { why: `edit ${n + 1} has no find or no replace` };
    const times = h.split(e.find).length - 1;
    if (times !== 1) return { why: `edit ${n + 1}'s find is on the page ${times} times, not once: ${JSON.stringify(e.find.slice(0, 120))}` };
    const at = h.indexOf(e.find);
    h = h.slice(0, at) + e.replace + h.slice(at + e.find.length);
  }
  const whole = pageIn(h);
  return whole ? { html: whole } : { why: `the edited page is not whole: ${pageFaults(h).join('; ')}` };
}

/** The page with a fixer's edits applied, or null where they do not fit (patchOf says why). */
export const patched = (html: string, answer: string): string | null => { const r = patchOf(html, answer); return 'html' in r ? r.html : null; };
