/*
 * The infographic components, as typed data (spec 1, 2026-12-24). An agent that composes from them says what each thing
 * on the page is (a figure with its unit, source and day; bars with where they start), so a scale can be read by code and
 * not only by eye. They go in the page's data as `blocks`, and preview_page reads them (src/make/reads.ts).
 *
 * This is the contract alone. tiffin draws none of them yet: the page's own code does, so a preview can hold the data
 * to account and not the pixels, and says so. Optional: a page written freehand goes up as it always has, to Mine and to
 * the Lounge alike. Asking the Lounge for components or a score would be a change of the gate, and is the owner's.
 */
interface Component { for: string; data: Record<string, string>; holds: string }
export const COMPONENTS: Record<string, Component> = {
  headline_number: { for: 'the one figure that leads a screen', data: { value: 'number', unit: 'text', label: 'text', source: 'https address', as_of: 'yyyy-mm-dd' }, holds: 'One to a screen, the largest thing on it. It counts to its value and stops there.' },
  bars: { for: 'amounts side by side, paired, or to both sides of a middle', data: { unit: 'text', rows: '[{label, value, pair?}], numbers', from: 'number, 0 when left out', from_label: 'text, needed where from is not 0', source: 'https address', as_of: 'yyyy-mm-dd' }, holds: 'Length is value less from, on one printed scale for all rows. Values under from go the other way.' },
  timeline: { for: 'what happened, in order, folded to the moments that matter', data: { events: '[{date: yyyy-mm-dd, label, source}]' }, holds: 'Distance is time; where a stretch is folded, the fold shows. It opens at a touch.' },
  comparison: { for: 'two to four things on the same measures', data: { sides: '[text], two to four', measures: '[{label, unit, values: [number], one for each side}]', source: 'https address', as_of: 'yyyy-mm-dd' }, holds: 'Every side has a value for every measure, or null, shown as not known.' },
  map: { for: 'where, on a map or a globe', data: { unit: 'text', places: '[{name, lat, lon, value}]', source: 'https address', as_of: 'yyyy-mm-dd' }, holds: 'Area, height or brightness is the value, and its scale is printed. It turns to a place in order to show it.' },
  verdict_table: { for: 'what the sources say of each claim', data: { claims: '[{claim, verdict: agree | conflict | unknown, sources: [https address]}]' }, holds: 'Agree has two sources or more; conflict names both sides.' },
  quote: { for: 'a voice, in its own words', data: { words: 'text', who: 'text', role: 'text', where: 'https address', when: 'yyyy-mm-dd', translated: 'true where it is' }, holds: 'Exact words. The person is named before they are described.' },
  media: { for: 'a photograph, a clip or a made picture', data: { src: 'an asset\'s path or https address', shows: 'text', credit: 'text', licence: 'text', generated: 'true where it is' }, holds: 'The credit stands by it. Generated is said on it.' },
  next: { for: 'the next thing: a clip, a fuller story, a booking, a thing to buy', data: { href: 'https address', label: 'text', price: 'number', currency: 'ISO 4217, with price', seller: 'text, with price', as_of: 'yyyy-mm-dd, with price' }, holds: 'A plain link to the thing itself. One to a page leads.' },
  disclosure: { for: 'what is paid for, sponsored, or earns from a sale', data: { says: 'text', by: 'text' }, holds: 'Beside what it speaks of, in the page\'s smallest size and full ink.' },
};
/** One set of steps for a page that wants one; the subject still gives the colours. */
export const TOKENS = {
  type_px: { figure: 72, title: 34, heading: 22, body: 16, label: 13 },
  space_px: [4, 8, 12, 16, 24, 32, 48, 64],
  motion: { answer_ms: 120, change_ms: 320, data_ms: 1200, ease: 'cubic-bezier(.22, 1, .36, 1)', reduced: 'the last frame at once' },
  colour_roles: ['ground', 'ink', 'soft ink', 'accent (the one thing to press)', 'data (from the subject)'],
} as const;
export const SPEC = {
  spec: 1,
  how: 'Ten components an infographic is composed of, as typed data. Put them in the page\'s data as blocks: [{kind, ...}] and draw them with the page\'s own code, reading window.__INITIAL_DATA__.blocks; tiffin draws none of them itself yet. preview_page then reads each one and names what is missing. They are offered, not asked for: a page written another way goes up the same.',
  tokens: TOKENS, components: COMPONENTS,
} as const;
export const SPEC_LINE = 'Ask with kind components, or with about opening "components:", for ten infographic components as typed data (headline number, bars, timeline, comparison, map, verdict table, quote, media, next step, disclosure) with a type scale, spacing and motion timing; preview_page checks the ones a page declares.';

const isObj = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const said = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const web = (v: unknown): boolean => said(v) && /^https:\/\/[^\s/]+\.[^\s]+$/.test(v);
const day = (v: unknown): boolean => said(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter(isObj) : []);

const FAULTS: Record<string, (b: Record<string, unknown>) => (string | false)[]> = {
  headline_number: (b) => [!num(b.value) && 'value is not a number', !said(b.unit) && 'no unit', ...sourced(b)],
  bars: (b) => {
    const rows = list(b.rows);
    return [!rows.length && 'no rows', rows.some((r) => !num(r.value) || (r.pair !== undefined && !num(r.pair))) && 'a row\'s value is not a number', !said(b.unit) && 'no unit',
      b.from !== undefined && !num(b.from) && 'from is not a number', num(b.from) && b.from !== 0 && !said(b.from_label) && `it starts at ${b.from} and does not say so (from_label)`, ...sourced(b)];
  },
  timeline: (b) => { const e = list(b.events); return [!e.length && 'no events', e.some((x) => !day(x.date)) && 'an event has no date', e.some((x) => !web(x.source)) && 'an event has no source']; },
  comparison: (b) => {
    const n = Array.isArray(b.sides) ? b.sides.length : 0, m = list(b.measures);
    return [(n < 2 || n > 4) && 'two to four sides', !m.length && 'no measures', m.some((x) => !said(x.unit)) && 'a measure has no unit', m.some((x) => !Array.isArray(x.values) || x.values.length !== n || x.values.some((v) => v !== null && !num(v))) && 'a measure lacks a value (or null) for a side', ...sourced(b)];
  },
  map: (b) => {
    const p = list(b.places);
    return [!p.length && 'no places', p.some((x) => !num(x.lat) || !num(x.lon) || Math.abs(x.lat) > 90 || Math.abs(x.lon) > 180) && 'a place is not on the earth', p.some((x) => !num(x.value)) && 'a place\'s value is not a number', !said(b.unit) && 'no unit', ...sourced(b)];
  },
  verdict_table: (b) => {
    const c = list(b.claims), n = (x: Record<string, unknown>): number => (Array.isArray(x.sources) ? new Set(x.sources.filter(web)).size : 0);
    return [!c.length && 'no claims', c.some((x) => !['agree', 'conflict', 'unknown'].includes(String(x.verdict))) && 'a verdict is not agree, conflict or unknown', c.some((x) => x.verdict !== 'unknown' && n(x) < 2) && 'a claim said to agree or conflict has fewer than two sources'];
  },
  quote: (b) => [!said(b.words) && 'no words', !said(b.who) && 'nobody is named', !web(b.where) && 'no address where it was said', !day(b.when) && 'no day'],
  media: (b) => [!said(b.src) && 'no src', !said(b.credit) && 'no credit', b.generated !== true && !said(b.licence) && 'no licence'],
  next: (b) => [!web(b.href) && 'no https address', !said(b.label) && 'no label', b.price !== undefined && (!num(b.price) || !/^[A-Z]{3}$/.test(String(b.currency)) || !said(b.seller) || !day(b.as_of)) && 'a price goes with its currency, seller and the day it was read'],
  disclosure: (b) => [!said(b.says) && 'it says nothing'],
};
function sourced(b: Record<string, unknown>): (string | false)[] { return [!web(b.source) && 'no source', !day(b.as_of) && 'no day (as_of)']; }

/** What a page's declared blocks lack, each in a line; null where it declares none. Ten lines at most. */
export function blockFaults(data: unknown): string[] | null {
  const blocks = isObj(data) && Array.isArray(data.blocks) ? data.blocks : null;
  // A page may keep something else under that name: only a list where some item names a component is one.
  if (!blocks || !blocks.some((b) => isObj(b) && Object.hasOwn(COMPONENTS, String(b.kind)))) return null;
  return blocks.flatMap((b, i) => {
    const at = `${i + 1}`, kind = isObj(b) ? String(b.kind).slice(0, 40) : '';
    if (!isObj(b) || !Object.hasOwn(FAULTS, kind)) return [`block ${at} is no component${kind ? ` ("${kind}")` : ''}`];
    const w = FAULTS[kind]!(b).filter((x): x is string => x !== false);
    return w.length ? [`block ${at}, ${kind}: ${w.join(', ')}`] : [];
  }).slice(0, 10);
}
