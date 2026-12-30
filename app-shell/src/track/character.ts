import { fileOf } from '../page/paths.js';
import type { Source } from './sources.js';
import { openingFaults } from '../make/opening.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { KIT_JS_PATH } from '../play/microkit.js';

/*
 * A tiffin's character ("tiffin 마다 성격이 다르니까요, 하나의 계약은 최소조건으로"). The upkeep is the minimum
 * every tiffin keeps (src/track/upkeep.ts); a character is the contract of one sort of tiffin on top of it: the sources
 * it must have, what its pages may ask the app for (capabilities), and what its page data must hold. Campsite's pages
 * were uneven; a character is how a tiffin of one sort is good every time, whichever agent makes or keeps it.
 *
 * The checks are the disappointments people are expected to have with a living page (the 12-09 synthetic consumer
 * research, DISAPPOINTMENTS below), written as code: every page published or given new data, by the person's AI app,
 * tiffin's in-app agent or the keeper, is checked, and what fails comes back to that agent as faults to fix.
 */
export const CHARACTERS = ['tracking', 'travel'] as const;
export type Character = (typeof CHARACTERS)[number];

/** What a page may ask the app for, beyond playing: the bridge messages a character grants. */
export const BASE_ASKS = ['time', 'tap', 'flip', 'seek', 'pause', 'open', 'touch', 'mouse', 'drag', 'release', 'key', 'wheel', 'hold', 'escape', 'ask'] as const;

interface Contract {
  /** In the person's words, what it is for: told to the agent that makes it. */
  readonly is: string;
  /** Which kinds of source it must have at least one of: so it is kept from something structured. */
  readonly needs: readonly Source['kind'][];
  readonly capabilities: readonly string[];
  /** The shape of its page data, told to the agent that makes it. */
  readonly data: string;
}

export const CONTRACTS: Record<Character, Contract> = {
  tracking: {
    is: 'An industry or interest someone follows every day: what moved, from where, and why it matters to them.',
    needs: ['feed', 'api', 'mcp'],
    capabilities: [],
    data: '{"asOf":"YYYY-MM-DD","lede":"today\'s main change, one sentence, as reported","context":"what is going on, two sentences, from what was read","since":"what moved since the last page, or exactly \\"first\\" when there is none","parts":["the subject\'s parts in the order they connect, 3 to 8"],"blocks":[],"items":[{"title":"what happened","area":"one of parts","weight":3,"at":"YYYY-MM-DD","source":"https://… (on an agreed source\'s site)","also":["https://… other reports of the same event"],"context":"what the article reports beyond its headline","facts":["numbers, names and dates as the article gives them"],"why":"what it may mean for this person","sure":false}]} blocks (at most four, [] when the sources give none today; never a block with nothing behind it): {"type":"hero_match","home":"…","away":"…","competition":"…","status":"upcoming|live|final","score":{"home":0,"away":0},"at":"YYYY-MM-DD","source":"https://…"} | {"type":"standings_mini","title":"…","rows":[{"name":"…","played":0,"points":0,"mine":true}] (4 to 6),"source":"https://…"} | {"type":"metric_strip","metrics":[{"label":"…","value":"…","delta":"…"}] (2 to 4),"source":"https://…"}',
  },
  travel: {
    is: 'A place someone is going to or exploring: what to see, the weather there, and what changes before and while they are there.',
    needs: ['api', 'mcp'],
    capabilities: ['locate'],
    data: '{"asOf":"YYYY-MM-DD","place":{"name":"…","lat":0,"lon":0},"items":[{"title":"…","why":"why it suits this person","source":"https://…","facts":["…"]}]}',
  },
};

/** Told with every character's page data: what the app adds to it, person by person (src/page/fresh.ts). */
export const FRESH = 'An item new since this person last looked is served with "fresh":true: the app adds it, never write it. Show a fresh item by place, weight or motion (it comes first, it arrives), never with a word like "new" or "updated".';

export type FaultCode = 'STALE' | 'SHALLOW' | 'UNSOURCED' | 'UNMARKED_AD' | 'SHAPE_CHANGED' | 'DEAD_TAP' | 'NOT_GRANTED' | 'PLACEHOLDER' | 'STILL' | 'NO_CALM' | 'ONE_FACED' | 'NO_TIFFIN' | 'LINEAR' | 'FADE_ONLY' | 'NO_STAGGER' | 'NO_PICTURE' | 'OFF_ORDER' | 'LOOK' | 'SCRIPT' | 'SECRET' | 'PERSONAL' | 'COPY' | 'PHISHING' | 'NO_REFIT' | 'THREE_PINNED' | 'THREE_OWN' | 'AI_SLOP_ESSAY';
export interface Fault { code: FaultCode; at: string; says: string }

/**
 * The disappointments of the research, each with the faults that hold it off in code. NOISY is the keeper's own
 * (src/keep/keeper.ts): it does not ask a model when nothing changed, nor ask the person while a question waits.
 */
export const DISAPPOINTMENTS = [
  { felt: '정보가 오래되었음 (the information is old)', faults: ['STALE'] },
  { felt: '아름답지만 내용이 피상적임 (beautiful but shallow)', faults: ['SHALLOW', 'UNSOURCED'] },
  { felt: '불필요한 알림이 많음 (too many needless alerts)', faults: ['NOISY'] },
  { felt: '업데이트할 때 디자인이 망가짐 (the design breaks on update)', faults: ['SHAPE_CHANGED'] },
  { felt: '인터랙션이 작동하지 않음 (taps do nothing)', faults: ['DEAD_TAP', 'NOT_GRANTED'] },
  { felt: '광고와 추천이 구분되지 않음 (ads look like recommendations)', faults: ['UNMARKED_AD'] },
  { felt: '채워지지 않은 자리표시 문구가 그대로 보임 (a template\'s words left on the page)', faults: ['PLACEHOLDER'] },
  { felt: '정적인 문서처럼 한 번에 툭 뜨는 화면 (a page that just appears and never moves)', faults: ['STILL', 'NO_CALM'] },
  { felt: '앞면만 있고 뒷면(상세·비교·링크)이 없는 페이지 (a page with a front and no back)', faults: ['ONE_FACED', 'UNSOURCED'] },
] as const;

const fault = (code: FaultCode, at: string, says: string): Fault => ({ code, at, says });
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const DAY = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;
const dayOf = (v: unknown): number | null => (typeof v === 'string' && DAY.test(v) && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : null);
const OFFER = ['price', 'buy', 'book', 'shop', 'offer', 'deal'];

/** The same site: one host is the other or under it, a leading www. aside. */
function sameSite(a: string, b: string): boolean {
  const x = a.replace(/^www\./, ''), y = b.replace(/^www\./, '');
  return x === y || x.endsWith('.' + y) || y.endsWith('.' + x);
}

const BLOCKS = ['hero_match', 'standings_mini', 'metric_strip'] as const;
const words = (v: unknown, max: number): boolean => typeof v === 'string' && !!v.trim() && [...v.trim()].length <= max;
const count = (v: unknown): boolean => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 9999;

/** Words a template leaves behind: a kind of thing and a number alone, filler, "to be written". */
const FILLER = /^\s*(?:event|item|title|headline|story|article|example|sample|news)\s*#?\d+\b(?:\s+(?:happened(?:\s+today)?|here|goes\s+here|text|title))?[\s.!]*$|lorem ipsum|\b(?:tbd|todo|placeholder|xxx)\b|^[\s.…-]+$/i;
const filler = (v: unknown): boolean => typeof v === 'string' && FILLER.test(v);

/** What a block of a tracking brief breaks: a known type, what that type needs, and a source on an agreed site. */
function blockFaults(b: unknown, at: string, hosts: readonly string[]): Fault[] {
  if (!obj(b) || !BLOCKS.includes(b.type as never)) return [fault('SHALLOW', `${at}.type`, `a block is one of ${BLOCKS.join(', ')}`)];
  const out: Fault[] = [];
  let host: string | null = null;
  try { const u = new URL(String(b.source)); host = u.protocol === 'https:' ? u.hostname : null; } catch { /* no source */ }
  if (!host || !hosts.some((h) => sameSite(host!, h))) out.push(fault('UNSOURCED', `${at}.source`, 'name the https address on an agreed source it came from'));
  if (b.type === 'hero_match') {
    if (!words(b.home, 40) || !words(b.away, 40)) out.push(fault('SHALLOW', `${at}.home`, 'name both sides'));
    if (!['upcoming', 'live', 'final'].includes(String(b.status))) out.push(fault('SHALLOW', `${at}.status`, 'status is upcoming, live or final'));
    const sc = b.score;
    if (b.status !== 'upcoming' && !(obj(sc) && count(sc.home) && count(sc.away))) out.push(fault('SHALLOW', `${at}.score`, 'a match under way or played has its score: {home, away}'));
    if (dayOf(b.at) === null) out.push(fault('STALE', `${at}.at`, 'say the day of the match, as YYYY-MM-DD'));
  } else if (b.type === 'standings_mini') {
    const rows = Array.isArray(b.rows) ? b.rows : [];
    if (rows.length < 4 || rows.length > 6 || !rows.every((r) => obj(r) && words(r.name, 40) && count(r.played) && count(r.points))) out.push(fault('SHALLOW', `${at}.rows`, 'four to six rows, each {name, played, points}'));
  } else {
    const ms = Array.isArray(b.metrics) ? b.metrics : [];
    if (ms.length < 2 || ms.length > 4 || !ms.every((m) => obj(m) && words(m.label, 28) && words(m.value, 16) && (m.delta === undefined || words(m.delta, 16)))) out.push(fault('SHALLOW', `${at}.metrics`, 'two to four metrics, each {label, value, delta?} as the source gives them'));
  }
  return out;
}

/** What a page's data breaks of its tiffin's character. `now` decides what is in the future. */
export function dataFaults(character: Character, data: unknown, sources: readonly Source[], now = Date.now()): Fault[] {
  const out: Fault[] = [];
  if (!obj(data)) return [fault('SHALLOW', 'data', `page data is ${CONTRACTS[character].data}`)];
  const asOf = dayOf(data.asOf);
  if (asOf === null) out.push(fault('STALE', 'asOf', 'say the day the page was last made true, as YYYY-MM-DD'));
  else if (asOf > now + 36 * 3600_000) out.push(fault('STALE', 'asOf', 'asOf is in the future'));
  const items = Array.isArray(data.items) ? data.items : [];
  const hosts = sources.map((s) => new URL(s.url).hostname);
  let facts = 0;
  items.forEach((it, i) => {
    const at = `items.${i}`;
    if (!obj(it)) { out.push(fault('SHALLOW', at, 'an item is an object')); return; }
    if (typeof it.why !== 'string' || [...it.why.trim()].length < 20) out.push(fault('SHALLOW', `${at}.why`, 'say why it matters to this person, in a sentence'));
    let host: string | null = null;
    try { const u = new URL(String(it.source)); host = u.protocol === 'https:' ? u.hostname : null; } catch { /* no source */ }
    if (!host) out.push(fault('UNSOURCED', `${at}.source`, 'name the https address it came from'));
    else if (!hosts.some((h) => sameSite(host, h))) out.push(fault('UNSOURCED', `${at}.source`, `${host} is not one of the agreed sources`));
    if (character === 'tracking') {
      const d = dayOf(it.at);
      if (d === null) out.push(fault('STALE', `${at}.at`, 'say the day it happened, as YYYY-MM-DD'));
      else if (d > now + 36 * 3600_000) out.push(fault('STALE', `${at}.at`, 'it cannot have happened in the future'));
      else if (asOf !== null && d > asOf + 36 * 3600_000) out.push(fault('STALE', 'asOf', 'asOf is older than what the page shows'));
    }
    if (OFFER.some((k) => k in it) && typeof it.sponsored !== 'boolean') out.push(fault('UNMARKED_AD', `${at}.sponsored`, 'something to buy or book says whether anyone paid for it to be here: sponsored true or false'));
    for (const k of ['title', 'context', 'why'] as const) if (filler(it[k])) out.push(fault('PLACEHOLDER', `${at}.${k}`, `${k} is still a template's words: write what the source says`));
    (Array.isArray(it.facts) ? it.facts : []).forEach((f, j) => { if (filler(f)) out.push(fault('PLACEHOLDER', `${at}.facts.${j}`, 'a fact is still a template\'s words: write what the source says')); });
    const said = String(it.title ?? '').trim().toLowerCase();
    if (said && items.findIndex((o) => obj(o) && String(o.title ?? '').trim().toLowerCase() === said) < i) out.push(fault('PLACEHOLDER', `${at}.title`, 'an event is said once'));
    facts += 1 + (Array.isArray(it.facts) ? it.facts.filter((f) => typeof f === 'string' && f.trim()).length : 0);
  });
  if (facts < 3) out.push(fault('SHALLOW', 'items', 'a page holds at least three sourced facts: items, or facts under an item'));
  if (character === 'tracking') {
    // A brief, not a list of headlines: today's change said first, against the last page, on a map of
    // the subject's parts, each event placed on one of them, every other outlet that carried it on an agreed source.
    const len = (v: unknown): number => (typeof v === 'string' ? [...v.trim()].length : 0);
    if (len(data.lede) < 8 || len(data.lede) > 140) out.push(fault('SHALLOW', 'lede', 'say today\'s main change in one sentence, as reported'));
    for (const k of ['lede', 'context', 'since'] as const) if (filler(data[k])) out.push(fault('PLACEHOLDER', k, `${k} is still a template's words: write what the sources say`));
    if (len(data.context) > 400) out.push(fault('SHALLOW', 'context', 'context is two sentences'));
    if (!len(data.since)) out.push(fault('SHALLOW', 'since', 'say what moved since the last page, or "first"'));
    const parts = Array.isArray(data.parts) ? data.parts.filter((p): p is string => typeof p === 'string' && !!p.trim()) : [];
    if (parts.length < 3 || parts.length > 8) out.push(fault('SHALLOW', 'parts', 'name the subject\'s parts in the order they connect, 3 to 8'));
    out.push(...openingFaults(data.opening));
    if (data.blocks !== undefined) {
      if (!Array.isArray(data.blocks) || data.blocks.length > 4) out.push(fault('SHALLOW', 'blocks', 'blocks are at most four'));
      else data.blocks.forEach((b, i) => out.push(...blockFaults(b, `blocks.${i}`, hosts)));
    }
    items.forEach((it, i) => {
      if (!obj(it)) return;
      if (parts.length && !parts.includes(String(it.area))) out.push(fault('SHALLOW', `items.${i}.area`, 'place it on one of parts'));
      for (const [j, u] of (Array.isArray(it.also) ? it.also : []).entries()) {
        let h: string | null = null;
        try { const x = new URL(String(u)); h = x.protocol === 'https:' ? x.hostname : null; } catch { /* not an address */ }
        if (!h || !hosts.some((s) => sameSite(h!, s))) out.push(fault('UNSOURCED', `items.${i}.also.${j}`, 'another report is on an agreed source, by its https address'));
      }
    });
  }
  if (character === 'travel') {
    const p = data.place;
    const lat = obj(p) ? Number(p.lat) : NaN, lon = obj(p) ? Number(p.lon) : NaN;
    if (!obj(p) || typeof p.name !== 'string' || !p.name.trim() || !(Math.abs(lat) <= 90) || !(Math.abs(lon) <= 180)) out.push(fault('SHALLOW', 'place', 'name the place and where it is: {name, lat, lon}'));
  }
  return out;
}

const KIND = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

/** Where new data no longer fits the page made for the old (SHAPE_CHANGED): a key gone or of another kind. */
export function shapeFaults(was: unknown, now: unknown, at = 'data'): Fault[] {
  if (was === null || was === undefined) return [];
  if (KIND(was) !== KIND(now)) return [fault('SHAPE_CHANGED', at, `was ${KIND(was)}, now ${KIND(now)}: keep the shape the page was made for`)];
  if (Array.isArray(was)) {
    if (at.endsWith('.blocks')) return [];
    const first = was.find((x) => x !== null && x !== undefined);
    return first === undefined ? [] : (now as unknown[]).flatMap((x, i) => shapeFaults(first, x, `${at}.${i}`));
  }
  if (obj(was)) return Object.keys(was).flatMap((k) => (at === 'data' && k === 'opening' ? [] : k in (now as object) ? shapeFaults(was[k], (now as Record<string, unknown>)[k], `${at}.${k}`) : [fault('SHAPE_CHANGED', `${at}.${k}`, 'a key the page reads is gone')]));
  return [];
}

/** Taps that would do nothing in a page (DEAD_TAP), and asks of the app its character does not grant (NOT_GRANTED). */
/**
 * The floor for how a page arrives (a page must not just appear, like a static document). It looks for the
 * means, not the look: keyframes, an animation, the frame loop, the Web Animations API, a motion library, or a transition
 * a script can start. The ceiling (what moves, how far, in what style) stays the maker's. Motion without a way to calm it
 * is refused too: someone who asks their phone for less motion is shown the final state at once.
 */
const MOVES = /@keyframes|\banimation(?:-name)?\s*:|requestAnimationFrame|\.animate\s*\(|\bgsap\b|\banime\s*[.(]|\bTHREE\./i;
export function motionFaults(html: string): Fault[] {
  const moves = MOVES.test(html) || (/\btransition\s*:/i.test(html) && /<script\b/i.test(html));
  if (!moves) return [fault('STILL', 'page', 'nothing on the page arrives: enter in a stagger within two seconds (transform, opacity, clip-path)')];
  return /prefers-reduced-motion/i.test(html) ? [] : [fault('NO_CALM', 'page', 'add a prefers-reduced-motion rule that shows the final state at once')];
}

/**
 * The floor for the front stage's rules (src/make/stage.ts), read from a page's own code: the linear timing
 * function, an entrance that is a fade and nothing else, and a CSS entrance whose parts all come in together. It looks
 * for the means, as motionFaults does: a page whose entrance a script draws (a canvas, three.js) is judged by its
 * easing only, and by the look on the phone for the rest. linear() as the CSS spring easing, and linear-gradient, pass.
 */
const LINEAR = /(?:animation|transition)(?:-timing-function)?\s*[:=]\s*["']?[^;}"']*\blinear\b(?![-(\w])|\beasing\s*:\s*["']linear["']|\bease\s*:\s*["'](?:linear|none)["']|\bease\.linear\b/i;
const TIME = '(\\d*\\.?\\d+m?s)';
const STAGGERED = /\bstagger\b|--(?:i|n|idx|index|delay|stagger)\b|\bi\s*\*\s*[\d.]+|[\d.]+\s*\*\s*i\b|\btiffinMotion\b|\breveal\s*\(|\banimationDelay\b|\.delay\s*=/i;
function keyframeProps(html: string): Set<string>[] {
  const out: Set<string>[] = [];
  for (const m of html.matchAll(/@keyframes\s+[\w-]+\s*\{/gi)) {
    let depth = 1, i = m.index! + m[0].length;
    const from = i;
    for (; i < html.length && depth; i++) depth += html[i] === '{' ? 1 : html[i] === '}' ? -1 : 0;
    const props = new Set([...html.slice(from, i - 1).matchAll(/([a-z-]+)\s*:/gi)].map((p) => p[1]!.toLowerCase()).filter((p) => p !== 'animation-timing-function'));
    out.push(props);
  }
  return out;
}
export function stageFaults(html: string): Fault[] {
  const out: Fault[] = [];
  if (LINEAR.test(html)) out.push(fault('LINEAR', 'page', 'no linear timing: ease every animation and transition with cubic-bezier(0.22, 1, 0.36, 1) or a spring'));
  const frames = keyframeProps(html);
  if (frames.length && frames.every((p) => [...p].every((x) => x === 'opacity')))
    out.push(fault('FADE_ONLY', 'page', 'an entrance moves two or three properties at once: opacity with translateY or scale and clip-path or blur, not a fade alone'));
  if (frames.length) {
    const delays = new Set<string>();
    for (const m of html.matchAll(/(?:animation|transition)-delay\s*:\s*([^;}]+)/gi)) delays.add(m[1]!.trim());
    for (const m of html.matchAll(/\bdelay\s*:\s*([\d.]+)/gi)) delays.add(m[1]!);
    for (const m of html.matchAll(new RegExp(`\\banimation\\s*:[^;}]*?${TIME}\\s+[^;}]*?${TIME}`, 'gi'))) delays.add(m[2]!);
    if (delays.size < 2 && !STAGGERED.test(html))
      out.push(fault('NO_STAGGER', 'page', 'bring each part in one after another, 50 to 80 ms apart (animation-delay, or a delay worked out from its index), never all together'));
  }
  return out;
}

/**
 * A script source a playing page can load: a library host's, the app's own kit, or the page's own file at any path it
 * names, as it plays (src/page/paths.ts; 12-21: js/fonts.js and a root color.js were refused while they played).
 */
function scriptAllowed(src: string): boolean {
  const own = src.replace(/^\.\//, '').replace(/[?#].*$/, '');
  if (src === KIT_JS_PATH || /\.m?js$/i.test(own) && fileOf(own)) return true;
  try {
    const u = new URL(src);
    return u.protocol === 'https:' && ((SCRIPT_HOSTS as readonly string[]).includes(u.hostname) || (u.pathname === KIT_JS_PATH && /(^|\.)tiffin\.club$/.test(u.hostname)));
  } catch { return false; }
}

export function htmlFaults(html: string, character: Character | null): Fault[] {
  const out: Fault[] = [];
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"']*)["']/gi)) {
    const h = m[1]!.trim();
    if (/^javascript:/i.test(h)) out.push(fault('DEAD_TAP', `a[href="${h.slice(0, 40)}"]`, 'a link runs no script: use a button with a handler'));
    else if (h && !h.startsWith('#') && !/^https:\/\//i.test(h)) out.push(fault('DEAD_TAP', `a[href="${h.slice(0, 40)}"]`, 'a page has no address of its own: link with a full https address'));
  }
  if (/<form\b[^>]*\baction\s*=/i.test(html)) out.push(fault('DEAD_TAP', 'form[action]', 'a page cannot post a form anywhere'));
  // A script from anywhere else never loads when the page plays (src/play/serve.ts): refused here, with where it pointed.
  for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']*)["']/gi)) {
    const src = m[1]!.trim();
    if (!scriptAllowed(src)) out.push(fault('NOT_GRANTED', `script[src="${src.slice(0, 60)}"]`, `a page loads scripts only from its own files (by the path the page names, sent with it), ${SCRIPT_HOSTS.join(', ')} or the kit (${KIT_JS_PATH}); upload this one with the page`));
  }
  const scripts = (html.match(/<script\b[^>]*>[\s\S]*?<\/script>/gi) ?? []).join('\n');
  for (const m of html.matchAll(/\son(?:click|pointerdown|pointerup|touchstart|change|input)\s*=\s*["']\s*([A-Za-z_$][\w$]*)\s*\(/gi)) {
    const fn = m[1]!;
    const defined = new RegExp(`function\\s+${fn}\\b|\\b(?:const|let|var)\\s+${fn}\\b|(?:window\\.)?${fn}\\s*=`).test(scripts);
    if (!defined) out.push(fault('DEAD_TAP', `on…="${fn}()"`, `${fn} is not defined in the page`));
  }
  const granted = new Set<string>([...BASE_ASKS, ...(character ? CONTRACTS[character].capabilities : [])]);
  for (const m of html.matchAll(/tiffin\s*:\s*["']([a-z]+)["']/g)) {
    if (!granted.has(m[1]!)) out.push(fault('NOT_GRANTED', `tiffin:'${m[1]}'`, character ? `a ${character} tiffin's page cannot ask the app for ${m[1]}` : `a page asks for ${m[1]} only in a tiffin whose character grants it`));
  }
  return out.filter((f, i, all) => all.findIndex((g) => g.code === f.code && g.at === f.at) === i);
}

/** Whether a character's sources are enough to keep it from something structured; why not, when they are not. */
export function needsMet(character: Character, sources: readonly Source[]): string | null {
  const needs = CONTRACTS[character].needs;
  return sources.some((s) => needs.includes(s.kind)) ? null : `a ${character} tiffin is kept from at least one ${needs.join(' or ')} source`;
}

/**
 * The floor for the shape of a page (a Hermes page came with a front and nothing behind it). Owner 12-15: one living scene
 * is the standard: it plays, answers the hand on the same screen, and opens its detail and its source (a link, https) in a
 * sheet, drawer or popover only when asked. A page of two faces (front and back) is still taken as it was: its back holds
 * the link. It looks for the faces and the link, not for how they look.
 */
const LINK = /<a\b[^>]*\bhref=["']https:\/\//i;
export function faceFaults(html: string): Fault[] {
  const face = (side: string) => new RegExp(`class=["'][^"']*\\bface\\b[^"']*\\b${side}\\b`, 'i').exec(html);
  const front = face('front'), back = face('back');
  if (!back) return LINK.test(html) ? [] : [fault('UNSOURCED', 'page', 'the page has no link (https) to a source: put one in a sheet, drawer or popover the person opens on the same screen')];
  if (!front) return [fault('ONE_FACED', 'page', 'a page with <section class="face back"> also has <section class="face front">, or is one scene with neither')];
  return LINK.test(html.slice(back.index)) ? [] : [fault('ONE_FACED', 'back', 'the back has no link (https) to a source: add one the person can open')];
}
