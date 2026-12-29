import { bringAll, carried, openSent, withInitialData } from './bundle.js';
import { cameFrom } from './line.js';
import { hygiene } from '../make/hygiene.js';
import { privateFaults } from '../make/private.js';
import { purpose } from '../make/purpose.js';
import { GEOMETRY, type Defect } from '../make/geometry.js';
import { ERRS, FRAMES, LOOK_BASE, PHONE_DPR, PHONE_UA, SHOT, SPREAD, TOUCHABLE, VIEWPORTS, VOIDS, WIDE, WIDE_NAME, forLook, heard, machineFaults, type Look, type Spread } from '../make/critic.js';
import { devicesOf, type DeviceKind, type Devices } from '../make/devices.js';
import { keepable, stopsOf, verdictOf } from '../make/verdict.js';
import { polishOf } from '../make/polish.js';
import { qualityOf, type Quality, type Sent } from '../make/reads.js';
import { CANVAS_CUT, CANVAS_WORDS, DEAD_LINKS, strings } from '../make/evidence.js';
import { APART, apartOf, type Apart } from '../tongue/apart.js';
import { htmlFaults } from '../track/character.js';
import { threeFaults } from '../make/gate.js';
import type { MeterEnv } from '../make/meter.js';
import { boxBody, RAW_MAX } from '../make/box.js';
import { fontsFromSource } from '../play/googlefonts.js';
import { audioAdvice } from '../make/audio.js';
import { genreOf } from '../make/genre.js';
import { slopFix, slopOf, pacingOf, type Slop, type Pacing } from '../make/slop.js';
import { directorRows, type Worst } from '../make/director.js';
import type { Delta, LoopGuard } from './delta.js';
import { looksADay, spendLook } from '../make/held.js';
import { brandKitErrors, type BrandKit } from '../connector/brand.js';
import { brandDrift, type BrandDriftReport } from '../make/branddrift.js';
import { DESIGN_JS } from '../make/designread.js';
import { longer, type Smaller, type Wider } from '../tongue/longer.js';
import type { Fetch } from '../store/read.js';

/*
 * preview_page: a page played for the agent that made it, before anything is published (2026-12-22). It stands beside
 * the agent's own browser and does not take its place: an agent that can run Playwright plays its page there, at no cost
 * to tiffin (owner 12-22). This is for the ones that cannot (claude.ai and ChatGPT with no sandbox), and for a last look
 * as tiffin itself plays the page: through the same door publishing opens it by (bundle.ts openSent), with the
 * three.js, store, workers and polyfills it is served with, on a phone, measured by the gate's own code.
 *
 * What comes back is what was seen: the frames at the seconds asked, the words on each, how much of the screen changed,
 * what a real finger did, what the page threw, and whether publishing would send it back. Never a style or a method
 * (owner 12-21: what tiffin tells an agent stays open). Nothing is kept: no page, no tiffin, no look for the gate to reuse.
 *
 * One phone, one load. An app gives a tool call about 60 s, so the box stops at PREVIEW_MS and gives back what it has.
 * A look plays its phone screen alone first (2026-12-28): the box renders WebGL in software on two cores, and three
 * screens drawing a heavy 3D page at once made it run out of time on all of them; the tablet and the web follow the
 * phone while the call has time left (they are advice, never what keeps a page). When the time runs out, what the box
 * measured is told as it is: the step it stopped on, how long the page took to open, and one frame's length after the
 * cut (Stopped, stoppedLines; PREVIEW_TIMEOUT where no picture was taken).
 */
export const PREVIEW_MS = 34_000, WAIT_MS = 52_000;
/** The least time left in the call for the tablet and the web after the phone: below it those two stay unchecked. */
const DEVICE_LEFT_MS = 9_000;
/** The most seconds, fingers, and the longest a page with no clock to seek is played for real. */
export const AT_MOST = 6, TOUCHES_MOST = 4, PLAY_MOST = 20;

type Path = [number, number][];
/** What the box measured of a page after a load's time ran out (cside/box/server.mjs afterCut): whether its main thread answered, one frame's length then (ms), and its canvases' pixel sizes. */
export interface AfterCut { answered: boolean; frameMs?: number; canvas?: number[][]; capMs?: number }
/** Where a look stopped when its time ran out, and what the box had measured by then. */
export interface Stopped {
  /** 'open': the page's load event had not come in 20 s; a step's name (previewLoad, such as atshot0); 'box': the box did not answer in WAIT_MS; '' where an older box did not say. */
  stage: string;
  /** What was being done then, in words. */
  doing: string;
  /** How long the box's load had run (ms), and the limit it was given; null where it did not say. */
  ms: number | null; maxMs: number | null;
  /** When the page's load event came (ms). Null where it had not. */
  loadMs: number | null;
  /** The box's own words for a failure inside the browser (such as the page did not open in 20 s, waited on …). */
  error?: string;
  /** What the page did after the cut: its frame's length then, its canvases. */
  after?: AfterCut;
  /** The screens the time left unplayed. */
  skipped: string[];
}
export interface Frame { /** The second asked, or the finger's path; `drag` where tiffin chose it. */ at?: number; touch?: Path; /** The second the page was at, by its own clock where it can be sought. */ played: number | null; sought: boolean; words: string; moved: number | null; flat: boolean; shot: string }
/** The screen with words as wide as another tongue's (src/tongue/longer.ts): what they cut that the page's own did not, and the picture where something was. */
export interface Abroad { cut: { where: string; measured: string; css: string }[]; shot: string | null }
export interface Preview { /** How the page holds its words in another tongue; null where that was not seen. */ abroad: Abroad | null; /** What a viewer's own browser would not read whole (src/tongue/apart.ts). */ apart: Apart[]; frames: Frame[]; /** The web's screen at 6 s; absent or null where it was not played. */ wide?: string | null; /** The one thing to fix before the rest (firstFix); null where nothing was found. */ first: string | null; /** A finger found nothing that takes touch. */ untouchable: boolean; /** The one line publishing would send it back with; null where it found none. */ refused: string | null; /** What publishing sends a new page back once for (src/make/polish.ts). */ once: string[]; /** False where the box ran out of time before it measured the page. */ measured: boolean; found: string[]; cut: boolean;
  /** One frame's own work, the 95th percentile in ms, as the no-GPU browser measured it; null where none was timed. */ frameMs: number | null;
  /** Where and how its time ran out, where it did (cut). */ stopped?: Stopped;
  /** Where it has problems on phone, tablet and web (src/make/devices.ts). */ devices?: Devices; /** What code can read of its quality, and what it cannot (src/make/reads.ts). */ quality: Quality; /** What stops it from being kept whoever sends it, the essay left aside (featured.ts); null where nothing does. */ stops: string | null; /** The long-scroll essay of prose alone publishing refuses (src/make/slop.ts); null where it is not one. */ slop: Slop | null; /** What the page as sent breaks of the Viral Pacing & Retention Rules (src/make/slop.ts pacingOf): advice only. */ pacing: Pacing; /** How the page stands against the Brand Kit it was given (src/make/branddrift.ts); absent where no brand_kit was sent. */ brand?: BrandDriftReport; /** The picky art director's rows, worst first, five at most (src/make/director.ts). */ worst: Worst[]; /** How this preview stands against the last one of the same work (src/page/delta.ts), where that one was kept. */ delta?: Delta; /** The worst-first rows that repeated unchanged from the last preview of this work, and one line of what to do (src/page/delta.ts loopOf). */ loop?: LoopGuard }
export type PreviewError = { error: string; faults?: { code: string; at: string; says: string }[]; stopped?: Stopped };

/** What the agent asked to see, read strictly; null for anything it cannot be. Left out: 1.5 s and 6 s, and one drag. */
export function askOf(a: { at?: unknown; touch?: unknown }): { at: number[]; touch: Path[] | null } | null {
  const at = a.at === undefined ? [1.5, 6] : a.at, touch = a.touch === undefined ? null : a.touch;
  if (!Array.isArray(at) || !at.length || at.length > AT_MOST || !at.every((t) => typeof t === 'number' && t >= 0 && t <= 3600)) return null;
  const point = (p: unknown): boolean => Array.isArray(p) && p.length === 2 && typeof p[0] === 'number' && typeof p[1] === 'number' && p[0] >= 0 && p[0] <= SHOT.width && p[1] >= 0 && p[1] <= SHOT.height;
  if (touch !== null && !(Array.isArray(touch) && touch.length <= TOUCHES_MOST && touch.every((p) => Array.isArray(p) && p.length >= 1 && p.length <= 24 && p.every(point)))) return null;
  return { at: [...new Set(at as number[])].sort((x, y) => x - y), touch: touch as Path[] | null };
}

/** In the page before anything of its own: when it began, and whether it listens for the second to show (tiffinseek). */
const BEGIN = `<script>(function(){window.__tiffinT0=performance.now();var on=window.addEventListener;window.addEventListener=function(t){if(t==='tiffinseek')window.__tiffinSeeks=1;return on.apply(this,arguments)}})();</script>`;
/**
 * The page at a second: a page that keeps its own clock is sent there at once, however far; any other is played for real.
 * The gate's look only sends the event, and a page that does not hear it is seen at whatever second it is.
 */
const GOTO = (t: number): string => `(async function(t){var s=!!window.__tiffinSeeks,T0=window.__tiffinT0||0;function now(){return (performance.now()-T0)/1000}
  function settle(){return new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,120)})})})}
  if(s)dispatchEvent(new CustomEvent('tiffinseek',{detail:{t:t}}));else{var w=Math.min(t,${PLAY_MOST})-now();if(w>0)await new Promise(function(r){setTimeout(r,w*1000)})}
  await settle();return [s?t:Math.round(now()*10)/10,s]})(${t})`;
const NOW = 'Math.round((performance.now()-(window.__tiffinT0||0))/100)/10';
/** The words a person sees now: shown, not faded out, and inside the screen (as see-it-play's frames.mjs reads them). */
const WORDS = `(function(){var out=[],w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT),n;while((n=w.nextNode())){var t=n.textContent.replace(/\\s+/g,' ').trim(),e=n.parentElement;
  if(!t||!e||/^(SCRIPT|STYLE|NOSCRIPT)$/.test(e.tagName)||!e.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;var r=document.createRange();r.selectNodeContents(n);
  if(Array.prototype.some.call(r.getClientRects(),function(b){return b.width>0&&b.bottom>0&&b.right>0&&b.top<innerHeight&&b.left<innerWidth}))out.push(t)}return out.join(' ').slice(0,600)})()`;
/** Where tiffin's own finger goes: across the largest thing that takes touch, the one the gate's drag finds. */
const ACROSS = `(function(){var e=${TOUCHABLE};if(!e)return [];var b=e.getBoundingClientRect(),W=innerWidth,H=innerHeight;
  var x=(Math.max(0,b.left)+Math.min(W,b.right))/2,y=(Math.max(0,b.top)+Math.min(H,b.bottom))/2;return [[Math.max(4,x-70),y],[Math.min(W-4,x+70),Math.min(H-4,y+40)]]})()`;
const SHOOT = { shot: { qualities: [62, 45, 30], maxChars: 220_000, css: true } };

/** Waits for the typefaces the page asked for, and never long: a page is seen without one that does not come. */
const FONTS = `Promise.race([document.fonts.ready,new Promise(function(r){setTimeout(r,4000)})]).then(function(){return document.fonts.size})`;
/** The steps after the look itself: a page whose time runs out in them has been seen whole. */
const AFTER_THE_LOOK = ['ownwords', 'longer', 'longerwords', 'longershot', 'back', 'backwords'];
/** A look whose time ran out in a step after the look itself (or in the Brand Kit's style read, or in what a browser reads apart) is a whole look, without what this step would have told. */
const WHOLE_CUT = new Set([...AFTER_THE_LOOK, 'apart', 'brand']);
/** The one load, its steps each by name. `wider` sets words as wide as another tongue's on the page, last, since nothing is itself after it; `brand` reads its computed styles for a Brand Kit (src/make/branddrift.ts). */
export function previewLoad(ask: { at: number[]; touch: Path[] | null }, wider?: Pick<Wider, 'set' | 'back'> | null, brand = false): { names: string[]; load: Record<string, unknown> } {
  const names: string[] = [], steps: Record<string, unknown>[] = [];
  const add = (name: string, step: Record<string, unknown>): void => { names.push(name); steps.push(step); };
  add('fonts', { eval: FONTS });
  ask.at.forEach((t, i) => { add(`at${i}`, { eval: GOTO(t) }); add(`atshot${i}`, SHOOT); add(`atwords${i}`, { eval: WORDS }); });
  add('cut', { eval: CANVAS_CUT }); add('dead', { eval: DEAD_LINKS });
  add('geometry', { eval: GEOMETRY('front') }); add('voids', { eval: VOIDS }); add('errs', { eval: ERRS });
  (ask.touch ?? [ACROSS]).forEach((path, i) => {
    add(`touch${i}`, { touch: { path } }); add(`rest${i}`, { eval: `new Promise(function(r){setTimeout(function(){r(${NOW})},350)})` });
    add(`touchshot${i}`, SHOOT); add(`touchwords${i}`, { eval: WORDS });
  });
  add('frames', { eval: FRAMES }); add('after', { eval: ERRS });
  // Told and never held against a page, so after all that is: a page whose time runs out in it has been seen whole.
  add('apart', { eval: APART });
  // The Brand Kit's drift sensor reads the page's own computed styles once, after everything the look did to it.
  if (brand) add('brand', { eval: DESIGN_JS });
  if (wider) [{ eval: GEOMETRY('front') }, { eval: wider.set }, { eval: GEOMETRY('front') }, SHOOT, { eval: wider.back }, { eval: GEOMETRY('front') }].forEach((step, i) => add(AFTER_THE_LOOK[i]!, step));
  return { names, load: { net: 'work', ua: PHONE_UA, settleMs: 200, maxMs: PREVIEW_MS, compare: true, viewport: { ...SHOT, deviceScaleFactor: PHONE_DPR, isMobile: true, hasTouch: true }, steps } };
}

/** The tablet and the web, beside the phone, for where the page has problems on each (owner 12-19): one screen of each, its layout at 6 s. The web gives its picture too, after its measures, so a page whose time runs out in it is still measured (2026-12-29: an agent that saw the phone alone made the phone alone). */
export const TABLET = VIEWPORTS[4];
export function deviceLoads(): Record<string, unknown>[] {
  const at6 = { eval: GOTO(6) };
  return [
    { net: 'work', ua: PHONE_UA, settleMs: 200, maxMs: PREVIEW_MS, viewport: { width: TABLET.width, height: TABLET.height, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: [at6, { eval: GEOMETRY('front') }] },
    { net: 'work', settleMs: 200, maxMs: PREVIEW_MS, viewport: { ...WIDE, deviceScaleFactor: 1 }, steps: [at6, { eval: SPREAD }, { eval: GEOMETRY('front') }, SHOOT] },
  ];
}
type Out = { ok?: boolean; error?: string; stage?: string; ms?: number; cutMs?: number; loadMs?: number; settledBy?: string; settleMs?: number; outputs?: unknown[]; errors?: unknown[]; asked?: unknown; cut?: boolean; cutAt?: number; after?: AfterCut; seen?: ({ moved?: unknown; flat?: unknown } | null)[] | null };

/** What the box was doing at a step of the look (previewLoad's names), in words. */
export function stepSaid(name: string, ask: { at: number[]; touch: Path[] | null }): string {
  const m = /^(at|atshot|atwords|touch|rest|touchshot|touchwords)(\d+)$/.exec(name);
  if (m) {
    const i = Number(m[2]);
    if (m[1] === 'at') return `playing to ${ask.at[i]} s`;
    if (m[1] === 'atshot') return `taking the picture at ${ask.at[i]} s`;
    if (m[1] === 'atwords') return `reading the words at ${ask.at[i]} s`;
    if (m[1] === 'touch') return 'a finger on the screen';
    if (m[1] === 'rest') return 'after the finger';
    if (m[1] === 'touchshot') return 'the picture after the finger';
    if (m[1] === 'touchwords') return 'the words after the finger';
  }
  return ({ fonts: 'waiting for its typefaces', cut: 'words cut by the screen edge', dead: 'links that cannot be tapped', apart: 'words a browser reads apart', geometry: 'measuring its layout', voids: 'empty boxes', errs: 'its errors', frames: 'how long its frames take', after: 'its errors at the end' } as Record<string, string>)[name] ?? name;
}

/** What the box said of a look its time ran out on (o.cut), as the agent reads it; null where the look did not run out of time. */
function stoppedOf(ask: { at: number[]; touch: Path[] | null }, names: readonly string[], o: Out, others: readonly (Out | undefined)[]): Stopped | null {
  if (o.cut !== true) return null;
  const name = typeof o.cutAt === 'number' && o.cutAt >= 0 ? names[o.cutAt] ?? '' : '';
  const skipped = [['tablet', others[0]], ['web', others[1]]].filter(([, x]) => !(x as Out | undefined)?.ok).map(([k]) => k as string);
  return {
    stage: name, doing: name ? stepSaid(name, ask) : 'playing the page',
    ms: typeof o.cutMs === 'number' ? o.cutMs : typeof o.ms === 'number' ? o.ms : null, maxMs: PREVIEW_MS,
    loadMs: typeof o.loadMs === 'number' ? o.loadMs : null,
    ...(o.after ? { after: o.after } : {}), skipped,
  };
}

/** What the box measured when a look's time ran out, one fact a line: not a verdict on the page, and no rule for its code. */
export function stoppedLines(s: Stopped): string[] {
  const sec = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;
  if (s.stage === 'box') return [`The call waited ${sec(s.maxMs ?? WAIT_MS)} for tiffin's preview browser and no answer came: the box may have been starting cold, or the page still loading. Nothing of the page was measured.`];
  const out: string[] = [], sentence = (t: string): string => (/[.!?]$/.test(t) ? t : `${t}.`);
  if (s.stage === 'open') out.push(`Where it stopped: opening the page (its load event), before any step of the look. The browser said: ${sentence(s.error ?? 'the page did not open')}${typeof s.ms === 'number' ? ` ${sec(s.ms)} in all.` : ''}`);
  else if (s.stage) {
    const opened = typeof s.loadMs === 'number' ? `the page opened in ${sec(s.loadMs)}; ` : '';
    const ran = typeof s.ms === 'number' && typeof s.loadMs === 'number' ? ` ${sec(Math.max(0, s.ms - s.loadMs))} after that` : '';
    out.push(`Where the time went: ${opened}the look's ${Math.round((s.maxMs ?? PREVIEW_MS) / 1000)} s ran out${ran} while the browser was at step ${s.stage}: ${s.doing}.`);
  }
  const a = s.after;
  if (a?.answered === false) out.push(`At the cut the page had not finished: its main thread did not answer within ${sec(a.capMs ?? 1500)} (a script or one frame of the page was still running).`);
  else if (a && typeof a.frameMs === 'number') out.push(`At the cut one frame of the page took ${a.frameMs} ms in this browser${a.canvas?.length ? `; canvas ${a.canvas.map((c) => `${c[0]}×${c[1]}`).join(', ')} px` : '; no canvas'}.`);
  out.push('tiffin\'s preview browser is Chromium with software WebGL (no GPU): a frame a phone\'s GPU draws in milliseconds can take seconds a frame here.');
  if (s.skipped.length) out.push(`Not played: ${s.skipped.join(' and ')} (the phone look used the time).`);
  return out;
}
/** What the agent can still do after a look that ran out of time (PREVIEW_TIMEOUT): publish is not blocked, and fewer steps may be seen. */
export const TIMEOUT_NEXT = 'The page is recorded as previewed, so publish_page is not blocked by this timeout. To see it here, call preview_page again with fewer steps: at: [1] takes one picture instead of two, touch: [] leaves out the finger.';

/** A look whose time ran out in the steps after it is a whole look, without what they would have told. */
const seenWhole = (o: Out | undefined, names: readonly string[]): Out | undefined => (o?.cut === true && WHOLE_CUT.has(names[o.cutAt ?? -1] ?? '') ? { ...o, cut: false } : o);

/** What words in another tongue cut on the page that its own did not, before them or after: a page that has moved on since crosses its own words. */
const ON_WORDS = ['TEXT_CLIPPED', 'TEXT_OVERLAP', 'OFF_SCREEN', 'H_OVERFLOW'];
function abroadOf(out: (n: string) => unknown): Abroad | null {
  const words = (n: string): Defect[] | null => { const d = out(n); return Array.isArray(d) ? (d as Partial<Defect>[]).filter((x): x is Defect => ON_WORDS.includes(x?.kind ?? '')) : null; };
  const own = words('ownwords'), then = words('longerwords'), after = words('backwords'), shot = out('longershot');
  const small = out('longer');
  if (!own || !then || !after || !Array.isArray(small) || out('back') !== true) return null;
  // The same place, whatever words stand in it.
  const at = (d: Defect): string => `${d.kind} ${String(d.selector).replace(/ ".*$/, '')}`, had = new Set([...own, ...after].map(at));
  const line = (where: unknown, measured: unknown, css: unknown): Abroad['cut'][number] => ({ where: String(where).slice(0, 80), measured: String(measured ?? '').slice(0, 80), css: String(css ?? '').slice(0, 200) });
  // One that had to be set smaller to fit did not fit either, at the size its maker gave it.
  const cut = [...then.filter((d) => !had.has(at(d))).map((d) => line(d.selector, d.px, d.css)), ...(small as Partial<Smaller>[]).map((x) => line(x?.where, x?.measured, x?.css))].slice(0, 6);
  return { cut, shot: cut.length && typeof shot === 'string' && shot ? shot : null };
}

/** What the box answered, as the agent is told it. Null where it took no picture. */
export function previewOf(html: string, files: readonly Sent[], ask: { at: number[]; touch: Path[] | null }, names: readonly string[], o: Out | undefined, others: readonly (Out | undefined)[] = [], data: unknown = null, brandKit: Pick<BrandKit, 'brand_kit_id' | 'brand_name' | 'visual'> | null = null): Preview | null {
  if (!o?.ok || !Array.isArray(o.outputs)) return null;
  const out = (n: string): unknown => o.outputs![names.indexOf(n)] ?? null;
  const shots = names.filter((n) => /shot\d+$/.test(n)), frames: Frame[] = [];
  let untouchable = false;
  const push = (name: string, words: unknown, more: Pick<Frame, 'at' | 'touch' | 'played' | 'sought'>): void => {
    const shot = out(name), seen = o.seen?.[shots.indexOf(name)];
    if (typeof shot === 'string' && shot) frames.push({ ...more, shot, words: typeof words === 'string' ? words : '', moved: typeof seen?.moved === 'number' ? seen.moved : null, flat: seen?.flat === true });
  };
  ask.at.forEach((t, i) => { const w = out(`at${i}`); push(`atshot${i}`, out(`atwords${i}`), { at: t, played: Array.isArray(w) && typeof w[0] === 'number' ? w[0] : null, sought: Array.isArray(w) && w[1] === true }); });
  const measured = Array.isArray(out('geometry')) && Array.isArray(out('voids'));
  (ask.touch ?? [null]).forEach((_, i) => {
    // An older box knows no finger and answers null: not touched is never told as touched.
    const path = out(`touch${i}`), now = out(`rest${i}`);
    if (path === false) untouchable = true;
    if (Array.isArray(path)) push(`touchshot${i}`, out(`touchwords${i}`), { touch: path as Path, played: typeof now === 'number' ? now : null, sought: false });
  });
  if (!frames.length) return null;
  const timed = frames.filter((f) => f.at !== undefined), p95 = out('frames');
  const defects = (Array.isArray(out('geometry')) ? out('geometry') as Partial<Defect>[] : []).filter((d) => d && typeof d.kind === 'string' && typeof d.selector === 'string')
    .map((d): Defect => ({ kind: d.kind!.slice(0, 20), selector: d.selector!.slice(0, 80), px: String(d.px ?? '').slice(0, 80), css: String(d.css ?? '').slice(0, 200), at: 'iPhone 16 front' }));
  const look: Look = {
    frameMs: typeof p95 === 'number' && Number.isFinite(p95) ? Math.round(p95 * 10) / 10 : null,
    errors: heard(html, out('after') ?? out('errs'), o.errors ?? []), defects,
    voids: Array.isArray(out('voids')) ? (out('voids') as unknown[]).filter((v): v is string => typeof v === 'string') : [],
    still: timed.length > 1 && timed.slice(1).every((f) => f.moved === 0),
    ...(Array.isArray(o.asked) ? { asked: o.asked.filter((u): u is string => typeof u === 'string') } : {}),
  };
  // Stillness is told by each frame's own share: the gate's line for it names seconds that may not be the ones seen here,
  // and it is advice (G3), so whether the page would be kept reads the same without it.
  const moving = { ...look, still: false }, gates = verdictOf({ html, look: moving }), kept = keepable(gates, look);
  const once = polishOf(html, files, look).map((p) => p.says);
  // What no screen shows of a 3D page (a view sized once, three from a CDN) is said too, after what the screens found (make/gate.ts).
  const audio = genreOf(html, files) === 'editorial' ? audioAdvice(html, files) : null;
  const found = [...new Set([...gates.says, ...machineFaults(moving), ...threeFaults(html).map((f) => f.says), ...(audio ? [audio] : [])])];
  const wall = defects.find((d) => d.kind === 'TEXT_WALL'), quality = qualityOf(html, files, data, { frames: frames.map((f) => ({ words: f.words, moved: f.moved, touch: f.touch !== undefined })), wall: wall ? wall.px.replace(/ on one screen$/, '') : null, measured, evidence: { cut: strings(out('cut')), dead: strings(out('dead')) } });
  // A long scroll of prose with no scene and nothing that moves is sent back like anything that never plays (src/make/slop.ts).
  const slop = slopOf(html, files), pacing = pacingOf(html, files), advice = slop ? [...new Set([slopFix(slop), ...found])] : found;
  const stops = kept ? null : stopsOf(gates, look)[0] ?? 'it does not play';
  const refused = kept && !slop ? null : advice[0] ?? 'it does not play', devices = devicesBeside(moving, measured, others);
  // A page given a Brand Kit is measured against its palette and fonts from the same styles the look already read.
  const brand = brandKit ? brandDrift(brandKit, out('brand')) : null;
  const worst = directorRows({ slop, refused, devices, quality, advice, pacing: pacing.issues, drift: brand?.rows ?? [] }), stopped = stoppedOf(ask, names, o, others);
  const js = files.filter((f) => /\.m?js$/i.test(f.name)).map((f) => (f.bytes ? new TextDecoder().decode(f.bytes) : ''));
  return { abroad: abroadOf(out), apart: apartOf(out('apart'), html, js), frames, wide: wideShot(others[1]), first: firstFix(refused, devices, once, quality.first), untouchable, measured, frameMs: look.frameMs, quality, stops, cut: o.cut === true, ...(stopped ? { stopped } : {}), ...(brand ? { brand: brand.report } : {}), refused, once, found: kept && !slop ? advice : advice.slice(1), devices, slop, pacing, worst };
}

/** One thing: what stops the page, then what the phone shows broken, then what would send it back once, then what its quality lacks. */
export function firstFix(refused: string | null, devices: Devices, once: readonly string[], quality: string | null): string | null {
  const phone = devices.phone.fixes[0];
  return refused ?? (phone ? `${phone.code}${phone.where ? ` at ${phone.where}` : ''}, ${phone.measured}: ${phone.fix}` : once[0] ?? quality);
}

/** The picture of the web's screen (deviceLoads), where it was taken. */
const wideShot = (web: Out | undefined): string | null => {
  const shot = web?.ok && Array.isArray(web.outputs) ? web.outputs[3] : null;
  return typeof shot === 'string' && shot ? shot : null;
};

/** The phone's look with the tablet's and the web's layout beside it, as the agent reads it by screen. */
function devicesBeside(look: Look, measured: boolean, [tablet, web]: readonly (Out | undefined)[]): Devices {
  const read = (o: Out | undefined, i: number, at: string): Defect[] | null => (o?.ok && Array.isArray(o.outputs) && Array.isArray(o.outputs[i])
    ? (o.outputs[i] as Partial<Defect>[]).filter((d) => d && typeof d.kind === 'string' && typeof d.selector === 'string')
      .map((d): Defect => ({ kind: d.kind!.slice(0, 20), selector: d.selector!.slice(0, 80), px: String(d.px ?? '').slice(0, 80), css: String(d.css ?? '').slice(0, 200), at }))
    : null);
  const t = read(tablet, 1, `${TABLET.name} front`), w = read(web, 2, `${WIDE_NAME} front`);
  const s = web?.ok && Array.isArray(web.outputs) ? web.outputs[1] as Partial<Spread> | null : null;
  const wide = s && [s.span, s.from, s.to].every((x) => typeof x === 'number') ? { span: s.span!, from: s.from!, to: s.to! } : null;
  const played: DeviceKind[] = [...(measured ? ['phone' as const] : []), ...(t ? ['tablet' as const] : []), ...(w ? ['web' as const] : [])];
  return devicesOf({ ...look, defects: [...(look.defects ?? []), ...(t ?? [])], ...(w ? { web: w } : {}), wide }, played, { phone: [VIEWPORTS[0].name], tablet: [TABLET.name], web: [WIDE_NAME] });
}

/** Plays a page as it was sent, publishes nothing, and says what was seen. */
export async function previewPage(env: MeterEnv & { DB: D1Database; R2: R2Bucket }, person: string, b: Record<string, unknown>, get: Fetch = fetch): Promise<Preview | PreviewError> {
  const ask = askOf(b);
  if (!ask) return { error: 'BAD_PREVIEW' };
  // A Brand Kit sent with the page is judged against the same contract publish_page takes (src/connector/brand.ts): a bad one plays nothing.
  let brandKit: BrandKit | null = null;
  if (b.brand_kit !== undefined) {
    const bad = brandKitErrors(b.brand_kit);
    if (bad.length) return { error: 'BAD_BRAND_KIT', faults: bad.map((says) => ({ code: 'BRAND_KIT', at: 'brand_kit', says })) };
    brandKit = b.brand_kit as BrandKit;
  }
  // Played with the files of the work it is made from, as it goes up with them.
  const from = b.made_from === undefined ? null : await cameFrom(env, person, b.made_from);
  if (b.made_from !== undefined && !from) return { error: 'BAD_ORIGINAL' };
  const opened = await openSent(env, person, b, get);
  if ('error' in opened) return opened;
  // What a page's text alone sends back is said before a file is fetched or the box is woken, as publishing does.
  const early = [...htmlFaults(opened.html, null), ...hygiene(opened.html).refuse, ...privateFaults(b.data ?? null)];
  if (early.length) return { error: 'PREVIEW_REFUSED', faults: early };
  const brought = await bringAll(opened.html, opened.list, get);
  if ('error' in brought) return brought;
  if (from) brought.assets.push(...(await carried(env, from, opened.html, brought.assets)).assets);
  const scripts = brought.assets.filter((a) => /\.m?js$/i.test(a.name)).map((a) => new TextDecoder().decode(a.bytes));
  const text = verdictOf({ html: opened.html, look: null });
  const late = [...hygiene('', brought.assets).refuse, ...purpose(opened.html, scripts), ...(text.g1 === 'fail' || text.g2 === 'fail' ? text.says.map((says) => ({ code: 'LOOK', at: 'html', says })) : [])];
  if (late.length) return { error: 'PREVIEW_REFUSED', faults: late };
  const files = brought.assets;
  // Its own typefaces, not a stand-in's: what is seen here is what its maker lays the page out by (12-26).
  const texts = files.filter((f) => /\.(?:m?js|json)$/i.test(f.name)).map((f) => ({ name: f.name, text: new TextDecoder().decode(f.bytes) }));
  const wider = longer({ html: opened.html, data: b.data ?? null, files: texts });
  const own = forLook(withInitialData(await fontsFromSource(opened.html, opened.secure.html), b.data ?? null)).replace(`<base href="${LOOK_BASE}">`, (m) => m + BEGIN + CANVAS_WORDS), page = wider?.page(own) ?? own;
  if (page.length + files.reduce((n, f) => n + f.bytes.length, 0) > RAW_MAX) return { error: 'PREVIEW_TOO_BIG' };
  const box = 'preview-' + person.replace(/[^\w-]/g, '').slice(0, 70);
  if (!env.CSIDE) return { error: 'PREVIEW_DOWN' };
  if (!(await spendLook(env.DB, person, looksADay(env)))) return { error: 'LOOK_LIMIT' };
  const { names, load } = previewLoad(ask, wider, brandKit !== null), t0 = Date.now();
  const send = (loads: Record<string, unknown>[], ms: number): Promise<Response> => {
    const sent = boxBody({ page, loads }, files);
    return env.CSIDE!.fetch('https://cside/load', { method: 'POST', headers: { 'content-type': sent.type, 'x-box': box }, body: sent.body, signal: AbortSignal.timeout(ms) });
  };
  let why = '';
  try {
    // The phone screen plays alone first: three software-WebGL screens at once shared the box's two cores and a heavy 3D
    // page ran out of its time on all of them. The tablet and the web follow the phone while the call has time left.
    const r = await send([load], WAIT_MS);
    if (r.ok) {
      const o = seenWhole((((await r.json()) as { outs?: Out[] }).outs ?? [])[0], names);
      let others: Out[] = [];
      // A look whose time ran out in the box used it all: the tablet and the web stay unchecked, never guessed.
      if (o?.ok && o.cut !== true) {
        const left = WAIT_MS - (Date.now() - t0);
        if (left >= DEVICE_LEFT_MS) others = await send(deviceLoads().map((l) => ({ ...l, maxMs: Math.min(PREVIEW_MS, left - 1500) })), left - 1000)
          .then(async (d) => (d.ok ? ((await d.json()) as { outs?: Out[] }).outs ?? [] : [])).catch(() => []);
      }
      const seen = previewOf(opened.html, files, ask, names, o, others, b.data ?? null, brandKit);
      console.log(JSON.stringify({ level: 'info', event: 'page.preview', ms: Date.now() - t0, frames: seen?.frames.length ?? 0, cut: seen?.cut ?? null, refused: Boolean(seen?.refused) }));
      if (seen) return seen;
      if (o?.cut === true) {
        console.error(JSON.stringify({ level: 'warn', event: 'page.preview.timeout', ms: Date.now() - t0, stage: names[o.cutAt ?? -1] ?? '' }));
        const stopped = stoppedOf(ask, names, o, others) ?? { stage: '', doing: 'playing the page', ms: null, maxMs: PREVIEW_MS, loadMs: null, ...(o.after ? { after: o.after } : {}), skipped: ['tablet', 'web'] };
        return { error: 'PREVIEW_TIMEOUT', stopped };
      }
      // The browser stopped inside itself and said why (the page did not fire its load event in 20 s, or threw before a picture).
      if (o && o.ok === false && /did not open in \d+(\.\d+)? s/.test(o.error ?? '')) {
        console.error(JSON.stringify({ level: 'warn', event: 'page.preview.timeout', ms: Date.now() - t0, stage: 'open' }));
        return { error: 'PREVIEW_TIMEOUT', stopped: { stage: 'open', doing: 'opening the page', ms: typeof o.ms === 'number' ? o.ms : null, maxMs: null, loadMs: null, ...(o.error ? { error: o.error } : {}), skipped: [] } };
      }
      why = o?.error ?? 'no picture';
    } else why = `${r.status} ${(await r.text()).slice(0, 160)}`;
  } catch (e) {
    const t = e as { name?: unknown; message?: unknown };
    if (t?.name === 'TimeoutError' || /aborted due to timeout/i.test(String(t?.message ?? ''))) {
      console.error(JSON.stringify({ level: 'warn', event: 'page.preview.timeout', ms: Date.now() - t0, stage: 'box' }));
      return { error: 'PREVIEW_TIMEOUT', stopped: { stage: 'box', doing: 'waiting for the box to answer', ms: Date.now() - t0, maxMs: WAIT_MS, loadMs: null, skipped: [] } };
    }
    why = e instanceof Error ? e.message.slice(0, 160) : 'no answer';
  }
  console.error(JSON.stringify({ level: 'warn', event: 'page.preview.down', ms: Date.now() - t0, why }));
  return { error: 'PREVIEW_DOWN' };
}
