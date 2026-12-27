import { bringAll, openSent, withInitialData } from './bundle.js';
import { hygiene } from '../make/hygiene.js';
import { privateFaults } from '../make/private.js';
import { purpose } from '../make/purpose.js';
import { GEOMETRY, type Defect } from '../make/geometry.js';
import { ERRS, FRAMES, LOOK_BASE, PHONE_DPR, PHONE_UA, SHOT, SPREAD, TOUCHABLE, VIEWPORTS, VOIDS, WIDE, WIDE_NAME, forLook, heard, machineFaults, type Look, type Spread } from '../make/critic.js';
import { devicesOf, type DeviceKind, type Devices } from '../make/devices.js';
import { keepable, verdictOf } from '../make/verdict.js';
import { polishOf } from '../make/polish.js';
import { qualityOf, type Quality, type Sent } from '../make/reads.js';
import { CANVAS_CUT, CANVAS_WORDS, DEAD_LINKS, strings } from '../make/evidence.js';
import { htmlFaults } from '../track/character.js';
import { threeFaults } from '../make/gate.js';
import type { MeterEnv } from '../make/meter.js';
import { boxBody, RAW_MAX } from '../make/box.js';
import { fontsFromSource } from '../play/googlefonts.js';
import { audioAdvice } from '../make/audio.js';
import { slopFix, slopOf, pacingOf, type Slop, type Pacing } from '../make/slop.js';
import { directorRows, type Worst } from '../make/director.js';
import { looksADay, spendLook } from '../make/held.js';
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
 */
export const PREVIEW_MS = 34_000, WAIT_MS = 52_000;
/** The most seconds, fingers, and the longest a page with no clock to seek is played for real. */
export const AT_MOST = 6, TOUCHES_MOST = 4, PLAY_MOST = 20;

type Path = [number, number][];
export interface Frame { /** The second asked, or the finger's path; `drag` where tiffin chose it. */ at?: number; touch?: Path; /** The second the page was at, by its own clock where it can be sought. */ played: number | null; sought: boolean; words: string; moved: number | null; flat: boolean; shot: string }
export interface Preview { frames: Frame[]; /** The one thing to fix before the rest (firstFix); null where nothing was found. */ first: string | null; /** A finger found nothing that takes touch. */ untouchable: boolean; /** The one line publishing would send it back with; null where it found none. */ refused: string | null; /** What publishing sends a new page back once for (src/make/polish.ts). */ once: string[]; /** False where the box ran out of time before it measured the page. */ measured: boolean; found: string[]; cut: boolean; /** Where it has problems on phone, tablet and web (src/make/devices.ts). */ devices?: Devices; /** What code can read of its quality, and what it cannot (src/make/reads.ts). */ quality: Quality; /** The long-scroll essay of prose alone publishing refuses (src/make/slop.ts); null where it is not one. */ slop: Slop | null; /** What the page as sent breaks of the Viral Pacing & Retention Rules (src/make/slop.ts pacingOf): advice only. */ pacing: Pacing; /** The picky art director's rows, worst first, five at most (src/make/director.ts). */ worst: Worst[] }
export type PreviewError = { error: string; faults?: { code: string; at: string; says: string }[] };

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
/** The one load, its steps each by name. */
export function previewLoad(ask: { at: number[]; touch: Path[] | null }): { names: string[]; load: Record<string, unknown> } {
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
  return { names, load: { net: 'work', ua: PHONE_UA, settleMs: 200, maxMs: PREVIEW_MS, compare: true, viewport: { ...SHOT, deviceScaleFactor: PHONE_DPR, isMobile: true, hasTouch: true }, steps } };
}

/** The tablet and the web, beside the phone, for where the page has problems on each (owner 12-19): one screen of each, its layout at 6 s. */
export const TABLET = VIEWPORTS[4];
export function deviceLoads(): Record<string, unknown>[] {
  const at6 = { eval: GOTO(6) };
  return [
    { net: 'work', ua: PHONE_UA, settleMs: 200, maxMs: PREVIEW_MS, viewport: { width: TABLET.width, height: TABLET.height, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, steps: [at6, { eval: GEOMETRY('front') }] },
    { net: 'work', settleMs: 200, maxMs: PREVIEW_MS, viewport: { ...WIDE, deviceScaleFactor: 1 }, steps: [at6, { eval: SPREAD }, { eval: GEOMETRY('front') }] },
  ];
}
type Out = { ok?: boolean; error?: string; outputs?: unknown[]; errors?: unknown[]; asked?: unknown; cut?: boolean; seen?: ({ moved?: unknown; flat?: unknown } | null)[] | null };

/** What the box answered, as the agent is told it. Null where it took no picture. */
export function previewOf(html: string, files: readonly Sent[], ask: { at: number[]; touch: Path[] | null }, names: readonly string[], o: Out | undefined, others: readonly (Out | undefined)[] = [], data: unknown = null): Preview | null {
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
  const audio = audioAdvice(html, files);
  const found = [...new Set([...gates.says, ...machineFaults(moving), ...threeFaults(html).map((f) => f.says), ...(audio ? [audio] : [])])];
  const wall = defects.find((d) => d.kind === 'TEXT_WALL'), quality = qualityOf(html, files, data, { frames: frames.map((f) => ({ words: f.words, moved: f.moved, touch: f.touch !== undefined })), wall: wall ? wall.px.replace(/ on one screen$/, '') : null, measured, evidence: { cut: strings(out('cut')), dead: strings(out('dead')) } });
  // A long scroll of prose with no scene and nothing that moves is sent back like anything that never plays (src/make/slop.ts).
  const slop = slopOf(html, files), pacing = pacingOf(html, files), advice = slop ? [...new Set([slopFix(slop), ...found])] : found;
  const refused = kept && !slop ? null : advice[0] ?? 'it does not play', devices = devicesBeside(moving, measured, others);
  const worst = directorRows({ slop, refused, devices, quality, advice, pacing: pacing.issues });
  return { frames, first: firstFix(refused, devices, once, quality.first), untouchable, measured, quality, cut: o.cut === true, refused, once, found: kept && !slop ? advice : advice.slice(1), devices, slop, pacing, worst };
}

/** One thing: what stops the page, then what the phone shows broken, then what would send it back once, then what its quality lacks. */
export function firstFix(refused: string | null, devices: Devices, once: readonly string[], quality: string | null): string | null {
  const phone = devices.phone.fixes[0];
  return refused ?? (phone ? `${phone.code}${phone.where ? ` at ${phone.where}` : ''}, ${phone.measured}: ${phone.fix}` : once[0] ?? quality);
}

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
  const opened = await openSent(env, person, b, get);
  if ('error' in opened) return opened;
  // What a page's text alone sends back is said before a file is fetched or the box is woken, as publishing does.
  const early = [...htmlFaults(opened.html, null), ...hygiene(opened.html).refuse, ...privateFaults(b.data ?? null)];
  if (early.length) return { error: 'PREVIEW_REFUSED', faults: early };
  const brought = await bringAll(opened.html, opened.list, get);
  if ('error' in brought) return brought;
  const scripts = brought.assets.filter((a) => /\.m?js$/i.test(a.name)).map((a) => new TextDecoder().decode(a.bytes));
  const text = verdictOf({ html: opened.html, look: null });
  const late = [...hygiene('', brought.assets).refuse, ...purpose(opened.html, scripts), ...(text.g1 === 'fail' || text.g2 === 'fail' ? text.says.map((says) => ({ code: 'LOOK', at: 'html', says })) : [])];
  if (late.length) return { error: 'PREVIEW_REFUSED', faults: late };
  const files = brought.assets;
  // Its own typefaces, not a stand-in's: what is seen here is what its maker lays the page out by (12-26).
  const page = forLook(withInitialData(await fontsFromSource(opened.html, opened.secure.html), b.data ?? null)).replace(`<base href="${LOOK_BASE}">`, (m) => m + BEGIN + CANVAS_WORDS);
  if (page.length + files.reduce((n, f) => n + f.bytes.length, 0) > RAW_MAX) return { error: 'PREVIEW_TOO_BIG' };
  const box = 'preview-' + person.replace(/[^\w-]/g, '').slice(0, 70);
  if (!env.CSIDE) return { error: 'PREVIEW_DOWN' };
  if (!(await spendLook(env.DB, person, looksADay(env)))) return { error: 'LOOK_LIMIT' };
  const { names, load } = previewLoad(ask), t0 = Date.now();
  let why = '';
  try {
    const sent = boxBody({ page, loads: [load, ...deviceLoads()] }, files);
    const r = await env.CSIDE.fetch('https://cside/load', { method: 'POST', headers: { 'content-type': sent.type, 'x-box': box }, body: sent.body, signal: AbortSignal.timeout(WAIT_MS) });
    if (r.ok) {
      const outs = ((await r.json()) as { outs?: Out[] }).outs ?? [], o = outs[0], seen = previewOf(opened.html, files, ask, names, o, outs.slice(1), b.data ?? null);
      console.log(JSON.stringify({ level: 'info', event: 'page.preview', ms: Date.now() - t0, frames: seen?.frames.length ?? 0, cut: seen?.cut ?? null, refused: Boolean(seen?.refused) }));
      if (seen) return seen;
      why = o?.error ?? 'no picture';
    } else why = `${r.status} ${(await r.text()).slice(0, 160)}`;
  } catch (e) { why = e instanceof Error ? e.message.slice(0, 160) : 'no answer'; }
  console.error(JSON.stringify({ level: 'warn', event: 'page.preview.down', ms: Date.now() - t0, why }));
  return { error: 'PREVIEW_DOWN' };
}
