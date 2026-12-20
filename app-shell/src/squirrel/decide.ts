import { MARKUP } from '../page/bundle.js';
import type { Category, Draft, Fault, IntentDecision, Intent, Kind, SourceRef } from './types.js';

/*
 * The checks on an agent's draft (spec §3-2-3, D2 to D10). Pure: the same draft and items give the same faults, and a
 * draft with any fault keeps nothing (issues.ts writes only what passes). Every claim rests on an item the person dropped
 * in: a decision names its sources, and the essay's [[#03]] marks point only at numbered, sourced items.
 */
export interface Numbered { id: string; kind: Kind; number: number; caption: string | null }

const INTENTS: readonly Intent[] = ['lead', 'support', 'archive', 'noise', 'edit_request', 'question'];
const FILED: readonly Intent[] = ['lead', 'support', 'archive'];
const CATS: readonly Category[] = ['A', 'B', 'C'];
export const ESSAY_MAX = 6000;
export const MARK = /\[\[#(\d{1,3})\]\]/g;

const str = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const shallow = (s: string | null | undefined): boolean => Boolean(s) && MARKUP.test(s!);

/** A decision as sent, shaped, or the fault in it. A photo with no insight takes its caption, or 'Untitled photo' (D6). */
function decisionOf(raw: unknown, item: Numbered, faults: Fault[]): IntentDecision | null {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const at = `#${String(item.number).padStart(2, '0')}`;
  const intent = str(d.intent) as Intent | null;
  if (!intent || !INTENTS.includes(intent)) { faults.push({ code: 'BAD_INTENT', says: `${at}: intent is one of ${INTENTS.join(', ')}.` }); return null; }
  const category = d.category === null || d.category === undefined ? null : str(d.category) as Category | null;
  if (FILED.includes(intent) ? !category || !CATS.includes(category) : category !== null) {
    faults.push({ code: 'BAD_CATEGORY', says: `${at}: ${FILED.includes(intent) ? 'a lead, support or archive takes category A, B or C' : `a ${intent} takes no category`}.` }); return null;
  }
  const reason = (str(d.reason) ?? '').trim();
  if (reason.length > 200 || shallow(reason)) { faults.push({ code: reason.length > 200 ? 'BAD_REASON' : 'SHALLOW', says: `${at}: the reason is one plain line of at most 200 characters.` }); return null; }
  const confidence = typeof d.confidence === 'number' && d.confidence >= 0 && d.confidence <= 1 ? d.confidence : null;
  if (confidence === null) { faults.push({ code: 'BAD_CONFIDENCE', says: `${at}: confidence is a number from 0 to 1.` }); return null; }
  let insight = d.insight === undefined || d.insight === null ? undefined : str(d.insight) ?? '';
  if (item.kind === 'photo') {
    if (insight === undefined) insight = item.caption?.trim() || 'Untitled photo';
    if (!insight.trim()) { faults.push({ code: 'INSIGHT_REQUIRED', says: `${at}: a photo's insight is one line, not empty.` }); return null; }
  }
  if (insight !== undefined && (insight.length > 120 || shallow(insight))) { faults.push({ code: insight.length > 120 ? 'BAD_INSIGHT' : 'SHALLOW', says: `${at}: the insight is one plain line of at most 120 characters.` }); return null; }
  const refs = Array.isArray(d.sourceRefs) ? d.sourceRefs : [];
  if (intent !== 'noise' && !refs.length) { faults.push({ code: 'SOURCE_REQUIRED', says: `${at}: name at least one source the decision rests on.` }); return null; }
  return { itemId: item.id, intent, category, reason, confidence, ...(insight !== undefined ? { insight: insight.trim() } : {}), sourceRefs: refs as SourceRef[] };
}

/** A source as sent, checked against the issue's items (D3). */
function refOf(raw: unknown, items: Map<string, Numbered>): SourceRef | null {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const item = items.get(String(r.itemId ?? ''));
  if (!item || r.number !== item.number || r.kind !== item.kind) return null;
  const label = str(r.label), at = str(r.at), quote = r.quote === undefined ? undefined : str(r.quote);
  if (!label || label.length > 40 || shallow(label) || !at || Number.isNaN(Date.parse(at)) || quote === null || (quote !== undefined && quote.length > 140)) return null;
  return { kind: item.kind, itemId: item.id, number: item.number, label, at, ...(quote !== undefined ? { quote } : {}),
    ...(typeof r.ts === 'number' && r.ts >= 0 ? { ts: r.ts } : {}), ...(Number.isInteger(r.line) && (r.line as number) > 0 ? { line: r.line as number } : {}) };
}

/** A draft checked against the numbered items of its issue: what may be kept, or every fault in it. */
export function checkDraft(raw: unknown, numbered: Numbered[]): { draft: Draft } | { faults: Fault[] } {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const faults: Fault[] = [];
  const title = (str(b.title) ?? '').trim(), subtitle = b.subtitle === undefined || b.subtitle === null ? undefined : (str(b.subtitle) ?? '').trim();
  if (!title || title.length > 80 || (subtitle !== undefined && subtitle.length > 120)) faults.push({ code: 'BAD_TITLE', says: 'The title is at most 80 characters, the subtitle at most 120.' });
  else if (shallow(title) || shallow(subtitle)) faults.push({ code: 'SHALLOW', says: 'The title and subtitle are plain words, with no markup.' });
  const essay = (b.essay && typeof b.essay === 'object' ? b.essay : {}) as Record<string, unknown>;
  const text = str(essay.draft) ?? '', lang = essay.lang ?? 'en';
  if (!text.trim() || text.length > ESSAY_MAX || (lang !== 'en' && lang !== 'ko')) faults.push({ code: 'BAD_ESSAY', says: `The essay is a draft of 1 to ${ESSAY_MAX} characters, in en or ko.` });

  const byId = new Map(numbered.map((i) => [i.id, i]));
  const sent = Array.isArray(b.decisions) ? b.decisions : [];
  const given = new Map<string, unknown>();
  for (const d of sent) {
    const id = d && typeof d === 'object' ? String((d as { itemId?: unknown }).itemId ?? '') : '';
    if (!byId.has(id)) { faults.push({ code: 'MISSING_DECISION', says: `${id || 'A decision'} is not an item of this issue.` }); continue; }
    given.set(id, d);
  }
  const decisions: IntentDecision[] = [], faulted = new Set<number>();
  for (const item of numbered) {
    if (!given.has(item.id)) { faults.push({ code: 'MISSING_DECISION', says: `#${String(item.number).padStart(2, '0')} (${item.id}) has no decision.` }); faulted.add(item.number); continue; }
    const d = decisionOf(given.get(item.id), item, faults);
    if (!d) { faulted.add(item.number); continue; }
    const refs = d.sourceRefs.map((r) => refOf(r, byId));
    if (refs.some((r) => !r)) { faulted.add(item.number); faults.push({ code: 'BAD_SOURCE_REF', says: `#${String(item.number).padStart(2, '0')}: each source names an item of this issue by its id, number and kind, with a label of at most 40 characters, a time, and a quote of at most 140.` }); continue; }
    decisions.push({ ...d, sourceRefs: refs as SourceRef[] });
  }
  // D8: a mark in the essay points at a numbered item whose decision has a source (a decision already faulted is named once).
  const sourced = new Set(decisions.filter((d) => d.intent !== 'noise' && d.sourceRefs.length).map((d) => byId.get(d.itemId)!.number));
  for (const m of text.matchAll(MARK)) {
    const n = Number(m[1]);
    if (!sourced.has(n) && !faulted.has(n)) faults.push({ code: 'UNSOURCED_CLAIM', says: `The essay's [[#${m[1]}]] points at no sourced item of this issue.` });
  }
  if (faults.length) return { faults };
  return { draft: { ...(typeof b.rev === 'number' ? { rev: b.rev } : {}), title, ...(subtitle ? { subtitle } : {}), decisions, essay: { draft: text, lang: lang as 'en' | 'ko' } } };
}
