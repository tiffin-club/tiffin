import { ask, type Rails } from '../model/ask.js';
import type { Read } from '../track/sources.js';
import { openable } from './capture.js';

/*
 * What a tracking page is about, before anything is opened (owner 12-09, the AI 반도체 공급망 page: the same smuggling
 * story three times, a defence deal and an ESG rating as heavy as the news, every item a headline and nothing under
 * it). The sources give some fifty headlines; a desk editor groups the ones that report the same event, leaves out
 * what is not about the subject, and ranks what is left by how much it moves the subject. Then the article of each
 * event is opened (src/make/see.ts), the publisher's own address before a news aggregator's redirect, which a browser
 * may never get past.
 */
export const PICK = [
  'You are tiffin\'s desk editor. The material holds a subject someone follows every day and today\'s headlines on it from the agreed sources, each numbered [n] with its day, site and address.',
  'Group the headlines that report the same event: one event, however many outlets carried it. Leave out what is not about the subject itself, and what only mentions it in passing.',
  'Rank the events by how much they move the subject for someone who follows it closely: hard changes (capacity, plants, orders, prices, supply, rules and export controls, deals between the companies in it) above commentary, ratings, events and promotions.',
  'Name each event plainly in the language of the headlines, as what happened, never as what it might mean.',
  'Answer with JSON only: {"events":[{"name":"…","lines":[n,…],"weight":3}]}, at most ' + 6 + ' events, the strongest first; weight 3 is today\'s main change, 2 matters, 1 is worth a line.',
].join('\n');

export const EVENTS_AT_MOST = 6, OPEN_AT_MOST = 8;
const AGGREGATORS = /(^|\.)news\.google\.com$/;

export interface Line { n: number; at: string; title: string; url: string; host: string; from: string }
export interface Event { name: string; weight: number; lines: Line[] }

/** The headlines of the feeds read, numbered from 1, each with its address. */
export function linesOf(read: readonly Read[]): Line[] {
  const out: Line[] = [];
  for (const r of read) {
    if (r.source.kind !== 'feed' || !r.text) continue;
    for (const row of r.text.split('\n')) {
      const m = row.match(/^(.*?)\s*<(https:\/\/[^\s>]+)>\s*$/);
      const url = m && openable(m[2])?.href;
      if (!m || !url || out.some((l) => l.url === url)) continue;
      // A feed line is "day title <address>"; the day is what the feed said, as it said it.
      const day = m[1]!.match(/^((?:\w{3}, )?\d{1,2} \w{3} \d{4} [\d:]+ (?:GMT|[+-]\d{4})|\d{4}-\d{2}-\d{2}(?:[T ][\d:.]+(?:Z|[+-][\d:]+)?)?)\s+/);
      out.push({ n: out.length + 1, at: day?.[1] ?? '', title: (day ? m[1]!.slice(day[0].length) : m[1]!).trim(), url, host: new URL(url).hostname.replace(/^www\./, ''), from: r.source.url });
    }
  }
  return out;
}

const direct = (l: Line): boolean => !AGGREGATORS.test(new URL(l.url).hostname);

/** The events the desk editor saw in the headlines, strongest first. Null when it could not say. */
export async function pickEvents(rails: Rails, subject: string, lines: readonly Line[]): Promise<Event[] | null> {
  if (lines.length < 2) return null;
  try {
    const a = await ask(rails, { tier: 'data', system: PICK, json: true, maxTokens: 3000, user: [
      { name: 'subject', text: subject },
      { name: 'headlines', text: lines.map((l) => `[${l.n}] ${l.at ? l.at + ' · ' : ''}${l.host} · ${l.title} <${l.url}>`).join('\n') },
    ] });
    const got = JSON.parse(a.text.replace(/^```(?:json)?\s*|\s*```$/g, '')) as { events?: { name?: unknown; lines?: unknown; weight?: unknown }[] };
    const used = new Set<number>();
    const events = (Array.isArray(got.events) ? got.events : []).flatMap((e): Event[] => {
      const name = typeof e?.name === 'string' ? e.name.trim().slice(0, 160) : '';
      const ls = (Array.isArray(e?.lines) ? e.lines : []).map(Number).filter((n) => Number.isInteger(n) && !used.has(n)).map((n) => lines.find((l) => l.n === n)).filter((l): l is Line => !!l);
      if (!name || !ls.length) return [];
      for (const l of ls) used.add(l.n);
      return [{ name, weight: [1, 2, 3].includes(Number(e.weight)) ? Number(e.weight) : 1, lines: ls }];
    });
    return events.length ? events.slice(0, EVENTS_AT_MOST) : null;
  } catch { return null; }
}

/**
 * The articles to open: one for each event, its publisher's own address first; then a second outlet for the strongest
 * events, so what one outlet says can be held against another. At most OPEN_AT_MOST, the box's own limit.
 */
export function toOpen(events: readonly Event[]): { url: string; from: string; event: string }[] {
  const out: { url: string; from: string; event: string }[] = [];
  const first = (e: Event, skip: string[]): Line | undefined => [...e.lines.filter(direct), ...e.lines.filter((l) => !direct(l))].find((l) => !skip.includes(l.url));
  for (const e of events) { const l = first(e, []); if (l && out.length < OPEN_AT_MOST) out.push({ url: l.url, from: l.url, event: e.name }); }
  for (const e of events) {
    if (out.length >= OPEN_AT_MOST) break;
    const opened = out.filter((o) => o.event === e.name).map((o) => o.url), l = first(e, opened);
    if (l && direct(l) && e.weight >= 2) out.push({ url: l.url, from: l.url, event: e.name });
  }
  return out;
}
