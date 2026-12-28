import { keyOf, placed, rawOf } from '../../src/tongue/key.js';
import { needs, speechOf, tongueIn, tongueOf, type Speech, type Tongue } from '../../src/tongue/which.js';
import { ask, forget, onPage, pageOn, pageTongue, saysOf } from './bypage.js';
import { pageTurns } from './inplace.js';
import { asWritten, tongueNow } from './tongue.js';

/*
 * A work put into this device's tongue by the browser it plays in (CONTEXT.md Translation), in one of two ways: by its
 * translation of the page (bypage.ts), as the person has it, or by a translator of its own, Chrome's and Edge's Translator,
 * which works on the device and sends no text anywhere. Neither reaches into the frame a work plays in there, so the work
 * tells the app its lines ({tiffin:'tongue', lines}, src/play/tongue.client.js), the app has each translated by whichever is
 * there first, and tells them to that work ({tiffin:'tongue', words}).
 *
 * What comes out of a frame is anyone's: it is counted, put to the browser and told back to that frame alone, as data.
 */
interface Engine { translate(s: string): Promise<string | null>; /** The browser's translation of the page: it says what it has written over, and no more. */ page?: true }
interface Pair { sourceLanguage: Tongue; targetLanguage: Tongue }
interface Maker { availability(p: Pair): Promise<string>; create(p: Pair): Promise<Engine> }
const maker = (): Maker | undefined => (globalThis as { Translator?: Maker }).Translator;

/** The most lines and letters of one work that are translated, and the longest of them. */
const MOST_LINES = 1500, MOST_LETTERS = 40_000, LONGEST = 1200;

/*
 * A tongue the browser does not have yet it fetches, and only in a tap, one for each pair of tongues on each site: the first the person makes here
 * or in the work, or one just made. What the tap was for goes first (a share, a file, a sign-in), as the browser lets one tap do one such thing.
 */
const AFTER_TAP = 1500;
let taps: (() => void)[] = [];
const tapped = (): void => { if (taps.length) setTimeout(() => { if (navigator.userActivation?.isActive) for (const f of taps.splice(0)) f(); }, AFTER_TAP); };
/** Nor over what a phone pays for by the megabyte. */
const metered = (): boolean => { const c = (navigator as { connection?: { saveData?: boolean; type?: string } }).connection; return c?.saveData === true || c?.type === 'cellular'; };

/** The browser's translation of the page, from when it is first there; none for a tongue the page is not in. */
const byPage = new Promise<Engine>((ok) => { const off = onPage((on) => { if (on) { off(); ok({ page: true, translate: async (s) => saysOf(s) ?? null }); } }); });
const isPages = (from: Tongue): boolean => from === pageTongue && pageTurns();
/** Whichever of the two is there first. */
const engineOf = (pair: Pair): Promise<Engine | null> => {
  const own = onDevice(pair);
  return isPages(pair.sourceLanguage) ? Promise.race([byPage, own.then((e) => e ?? byPage)]) : own;
};
async function onDevice(pair: Pair): Promise<Engine | null> {
  const T = maker();
  for (;;) {
    const has = await T?.availability(pair).catch(() => null);
    if (!T || !has || has === 'unavailable' || (has !== 'available' && metered())) return null;
    if (has !== 'available') await new Promise<void>((ok) => { taps.push(ok); tapped(); });
    // Nothing to fetch any more: the page is translated.
    if (has !== 'available' && isPages(pair.sourceLanguage) && pageOn()) return null;
    try { return await T.create(pair); } catch (e) { if (has === 'available' || (e as Error).name !== 'NotAllowedError') return null; }
  }
}

/** A word or two alone, which is read for what a label says once it ends as a sentence does: 열기 is "Open" and not "Heat". */
const isLabel = (s: string): boolean => s.length <= 24 && s.split(' ').length <= 2 && !/\p{P}$/u.test(s);
const NAME = /tiffin|티핀/i, MARK = /<\/?b>/g, marksOf = (s: string): string => (s.match(MARK) ?? []).join('');
/** What stands between the parts of a line of labels, and the signs before and after its words: the page's own. */
const BETWEEN = /(\s+[·•|/—–→←]\s+)/, SIGNS = /^([\p{So}\p{Sm}\s·•]*)([^]*?)([\p{So}\p{Sm}\s·•]*)$/u;
/** The words of a line that are written in Latin letters beside another writing, as names are, written as they were; one letter, where it is told from a word. */
const asNamed = (line: string, out: string): string => (/[^\P{L}\p{Script=Latin}]/u.test(line)
  ? (line.replace(MARK, ' ').match(/[A-Za-z](?:[\w.-]*\w)?/g) ?? []).reduce((s, name) => {
    const its = new RegExp(`(?<![A-Za-z<])${name.replace(/[.-]/g, '\\$&')}(?![A-Za-z>])`, 'gi');
    return name.length > 1 || s.match(its)?.length === 1 ? s.replace(its, name) : s;
  }, out) : out);
type Say = ((line: string) => Promise<string | null>) & { page?: boolean };
/** The parts of a line, a sentence with what is marked in it being one; and a part's words between its signs. */
const partsOf = (line: string): string[] => (line.includes('<b>') ? [line] : line.split(BETWEEN));
const wordsOf = (part: string): string[] => (part.includes('<b>') ? ['', '', part, ''] : SIGNS.exec(part) ?? []);
/** What is put to the browser for a part's words; null where they say nothing, or are a name in Latin letters beside another writing. */
const askOf = (words: string, from: Tongue): string | null => (!/\p{L}/u.test(words) || (!LATIN.has(from) && !/[^\P{L}\p{Script=Latin}]/u.test(words)) ? null : isLabel(words.replace(MARK, '')) ? words + '.' : words);
/** What translates between two tongues; null where the browser cannot. A line it fails at stands as it was written. */
async function sayOf(from: Tongue, to: Tongue): Promise<Say | null> {
  const pair = { sourceLanguage: from, targetLanguage: to }, had = new Map<string, string | null>();
  let engine = await engineOf(pair), again = false;
  if (!engine) return null;
  const page = engine.page === true;
  if (!page && isPages(from)) forget();
  const put = async (s: string): Promise<string | null> => {
    for (;;) {
      if (!engine) return null;
      try { return await engine.translate(s); } catch (e) {
        if ((e as Error).name === 'QuotaExceededError') return null;
        // It may have been let go of by the browser: made once more, and then no more.
        engine = again ? null : await maker()?.create(pair).catch(() => null) ?? null; again = true;
      }
    }
  };
  /** One part of a line, or a sentence with what is marked in it. */
  const part = async (line: string): Promise<string | null> => {
    const [, before = '', words = '', after = ''] = wordsOf(line), asked = askOf(words, from);
    if (asked === null) return line;
    const label = asked !== words;
    let out = (await put(asked))?.trim();
    if (!out) return null;
    // A sign it dropped leaves its space behind.
    out = out.replace(/(\S) ([,.])(?=\s|$)/g, '$1$2');
    if (label) out = out.replace(/[.。](<\/b>)?$/, '$1');
    if (label || words.includes('<b>')) { if (!/^(?:<b>)?\p{Ll}/u.test(words)) out = out.replace(/^((?:<b>)?)(\p{Ll})/u, (_, m: string, c: string) => m + c.toUpperCase()); }
    out = asNamed(words, out);
    // tiffin is a name: kept as it was written, and a line that comes back without it is not said.
    if (NAME.test(words)) { if (!NAME.test(out)) return null; out = out.replace(/\btiffin\b/gi, /tiffin/i.exec(words)?.[0] ?? 'tiffin'); }
    return before + out + after;
  };
  return Object.assign(async (line: string): Promise<string | null> => {
    const known = had.get(line);
    if (known !== undefined) return known;
    const said: string[] = [];
    let out: string | null = '';
    for (const p of partsOf(line)) { const t = await part(p); if (t === null) { out = null; break; } said.push(t); }
    if (out !== null) out = said.join('');
    // What was marked in it has to be there still, to be put where it was.
    if (out !== null && marksOf(out) !== marksOf(line)) out = null;
    if (had.size > 4000) had.clear();
    had.set(line, out);
    return out;
  }, { page });
}
const LATIN: ReadonlySet<Tongue> = new Set(['en', 'es', 'fr', 'de']);
const says = new Map<string, Say | null>();
/** What translates between two tongues; undefined while it is not there yet, and what waits for it goes on once it is. */
function sayer(from: Tongue, to: Tongue): Say | null | undefined {
  const pair = `${from}>${to}`;
  if (!says.has(pair) && !making.has(pair)) {
    making.add(pair);
    void sayOf(from, to).then((s) => { says.set(pair, s); for (const w of works.values()) w.plan = null; void run(); });
  }
  return says.get(pair);
}
const making = new Set<string>();

interface Work { src: string; id: string; to: Tongue; lang: string; lines: Set<string>; letters: number; /** Not told back yet. */ left: Set<string>; /** What can be translated of it now, in order; null where that is to be found anew. */ plan: [string, Say][] | null; words: Record<string, string>; /** What it speaks, once it has been told any. */ speech: Speech | null }
const works = new Map<HTMLIFrameElement, Work>(), speeches = new Map<string, Speech>(), turned = new Set<string>();
/** The work a frame plays, where its address says it is asked for so; begun anew once another is in it. */
function workIn(frame: HTMLIFrameElement): Work | null {
  const src = frame.getAttribute('src') ?? '', had = works.get(frame);
  if (had?.src === src) return had;
  const u = new URL(src, 'https://app/'), id = /^\/play\/(pg_[a-z0-9]+)$/.exec(u.pathname)?.[1], to = tongueOf(u.searchParams.get('hl') ?? '');
  works.delete(frame);
  if (!id || !to || u.host !== 'app' || u.searchParams.get('here') !== '1') return null;
  const w: Work = { src, id, to, lang: '', lines: new Set(), letters: 0, left: new Set(), plan: null, words: {}, speech: null };
  works.set(frame, w);
  return w;
}

function planOf(w: Work): [string, Say][] {
  if (w.plan) return w.plan;
  const now = speechOf([...w.lines], w.lang || null);
  // One already told stays one of another tongue, whatever is shown on it since.
  const speech = w.speech && now.main === w.to ? w.speech : now;
  speeches.set(w.id, speech);
  // One in this tongue already is as its maker set it, whole.
  return w.plan = speech.main === w.to ? [] : [...w.left].flatMap((line): [string, Say][] => { const say = sayerFor(line, w.to, speech); return say ? [[line, say]] : []; });
}
/** What puts a line into `to`: null where it is to stand as it is, undefined where it is not there yet. */
function sayerFor(line: string, to: Tongue, speech: Speech): Say | null | undefined {
  const k = keyOf(line), from = k && needs(k.key, to, speech) ? tongueIn(k.key, speech) : null;
  if (!from || from === to) return null;
  const say = sayer(from, to);
  if (say === null || say?.page === false || !isPages(from)) return say;
  // The browser's translation of the page is given all it is to say first, and is asked once it has.
  const asks = partsOf(line).flatMap((p) => askOf(wordsOf(p)[2] ?? '', from) ?? []);
  ask(asks);
  return say && asks.every((s) => saysOf(s) !== undefined) ? say : undefined;
}
async function lineOf(w: Work, [line, say]: [string, Say]): Promise<void> {
  const out = await say(line);
  w.left.delete(line);
  // A sentence that does not come back whole is told by its parts.
  if (out === null) { if (line.includes('<b>')) for (const t of line.split(MARK)) if (keyOf(t)) await lineOf(w, [rawKey(t), say]); return; }
  if (out === line) return;
  const k = keyOf(line)!, all = k.nums.length ? placed(out, k, w.to) : out;
  w.words[all === null ? line : k.key] = all ?? out;
}

const isDone = (w: Work): boolean => !planOf(w).length && !Object.keys(w.words).length;
/** The work nearest the middle of the screen that has a line to translate, or to be told. */
function nearest(): [HTMLIFrameElement, Work] | null {
  let best: [HTMLIFrameElement, Work] | null = null, far = Infinity;
  if (held) return null;
  for (const [f, w] of works) {
    if (!f.isConnected || f.getAttribute('src') !== w.src) { works.delete(f); continue; }
    if (isDone(w)) continue;
    const r = f.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2);
    if (d < far) { far = d; best = [f, w]; }
  }
  return best;
}
let running = false;
/** Held while the person has the browser show the page as it was: works and their names are too. */
let held = false, began = false;
onPage((on) => {
  began ||= on;
  if (began && held === on) {
    held = !on;
    for (const f of works.keys()) f.contentWindow?.postMessage({ tiffin: 'tongue', off: held || asWritten() }, '*');
    if (both.size) for (const f of hears) f(namesNow());
  }
  for (const w of works.values()) w.plan = null;
  void run();
});
/** One line at a time, as the browser does them, of the work on screen first. A work is told its lines together, never some of them. */
async function run(): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const at = nearest();
      if (!at) { if (await nameNow()) continue; break; }
      const [frame, w] = at, next = planOf(w).shift();
      if (next) { await lineOf(w, next); continue; }
      frame.contentWindow?.postMessage({ tiffin: 'tongue', words: w.words }, '*');
      w.words = {}; w.speech = speeches.get(w.id) ?? null; turned.add(w.id);
      await nameNow(w.id);
    }
  } finally { running = false; }
}

/** Hears the works that tell their lines, on every face. */
export function hearsLines(): void {
  addEventListener('message', (e: MessageEvent) => {
    const m = e.data as { tiffin?: unknown; lines?: unknown; lang?: unknown; tap?: unknown } | null;
    if (m?.tiffin !== 'tongue' || !(m.tap || Array.isArray(m.lines))) return;
    const frame = [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === e.source), w = frame && workIn(frame);
    if (!w) return;
    if (m.tap) { tapped(); return; }
    if (typeof m.lang === 'string') w.lang = m.lang.slice(0, 20);
    for (const l of m.lines as unknown[]) {
      if (typeof l !== 'string' || !l || l.length > LONGEST) continue;
      // One it told before is of the same page played again: it is known here.
      if (!w.lines.has(l)) { if (w.lines.size >= MOST_LINES || (w.letters += l.length) > MOST_LETTERS) break; w.lines.add(l); }
      w.left.add(l);
    }
    w.plan = null;
    void run();
  });
  for (const k of ['pointerup', 'keydown']) addEventListener(k, tapped, { capture: true, passive: true });
}
/** Whether a work has played in this device's tongue here or is named in it, and has an original to go back to. */
export const turnedHere = (id: string): boolean => turned.has(id) && !asWritten() && !held;

/*
 * Works' names and their one lines, translated the same way, each with its own name beside it (`written`), as the server names
 * those translated before (keep.ts inTongue). They are kept on this device, so a list read again is named at once.
 */
interface Named { id: string; title: string; subtitle?: string; written?: string; tongue?: true }
type Name = { title?: string; subtitle?: string };
const NAMES = 'tiffin.names', MOST_NAMES = 400;
const nameKey = (p: Named, to: Tongue): string => [to, p.id, p.title, p.subtitle ?? ''].join('\n');
let names: Map<string, Name> | null = null;
const namesKept = (): Map<string, Name> => { if (!names) { try { names = new Map(Object.entries(JSON.parse(localStorage.getItem(NAMES) ?? '{}') as Record<string, Name>)); } catch { names = new Map(); } } return names; };
/** Those the browser's translation of the page gave: known while the app is open, as they go back with it. */
const ofPage = new Map<string, Name>();
const unnamed = new Map<string, Named>(), hears = new Set<(read: Named[]) => void>();
/** By work: as it was read, and its names in this device's tongue. */
const both = new Map<string, [Named, Name]>();
const withName = <P extends Named>(p: P, n: Name): P => { turned.add(p.id); both.set(p.id, [p, n]); return { ...p, ...n, ...(n.title ? { written: p.title } : {}) }; };
/** Called with works as they are named now. */
export const onNames = (f: (read: Named[]) => void): (() => void) => { hears.add(f); return () => { hears.delete(f); }; };
/** The works named here, as they are to be named now: by their own names while they are played as written, else in this device's tongue. */
export const namesNow = (): Named[] => [...both.values()].map(([p, n]) => (asWritten() || held ? p : withName(p, n)));
/** Works just read, each named as it is known in this device's tongue; the others are told as they come (onNames). */
export function dressed<P extends Named>(list: readonly P[]): P[] {
  const to = maker() || pageTurns() ? tongueNow() : null;
  if (!to) return [...list];
  const out = list.map((p) => {
    if (p.written || p.tongue) return p;
    const k = nameKey(p, to), n = namesKept().get(k) ?? (held ? undefined : ofPage.get(k));
    if (n) return withName(p, n);
    unnamed.set(p.id, p);
    return p;
  });
  if (unnamed.size) void run();
  return out;
}
/** Names one work: this one, or the next whose tongue is known; false where there is none that can be now. */
async function nameNow(id?: string): Promise<boolean> {
  const to = tongueNow();
  if (!to || held) return false;
  for (const p of id ? [unnamed.get(id)].filter((x) => x !== undefined) : [...unnamed.values()]) {
    const texts = [p.title, ...(p.subtitle ? [p.subtitle] : [])];
    // Latin letters alone are a name in any tongue, until the work itself has said which it speaks.
    const speech = speeches.get(p.id) ?? (/[^\P{L}\p{Script=Latin}]/u.test(texts.join('')) ? speechOf(texts) : null);
    if (!speech) continue;
    const by = texts.map((t) => sayerFor(rawKey(t), to, speech));
    if (by.includes(undefined)) continue;
    unnamed.delete(p.id);
    const [title, subtitle] = await Promise.all(texts.map(async (t, i) => (by[i] ? await by[i]!(rawKey(t)) : null)));
    const n: Name = { ...(title && title !== p.title ? { title } : {}), ...(subtitle ? { subtitle } : {}) }, kept = namesKept();
    if (!Object.keys(n).length) continue;
    (by.some((say) => say?.page) ? ofPage : kept).set(nameKey(p, to), n);
    for (const k of kept.keys()) { if (kept.size <= MOST_NAMES) break; kept.delete(k); }
    told.push(withName(p, n));
    if (!telling) telling = setTimeout(tellNames, 100);
    return true;
  }
  return false;
}
const rawKey = (t: string): string => { const k = keyOf(t); return k ? rawOf(k) : t; };
const told: Named[] = [];
let telling: ReturnType<typeof setTimeout> | 0 = 0;
function tellNames(): void {
  telling = 0;
  try { localStorage.setItem(NAMES, JSON.stringify(Object.fromEntries(namesKept()))); } catch { /* no room: named again the next time */ }
  const read = told.splice(0);
  if (tongueNow() && !held) for (const f of hears) f(read);
}
