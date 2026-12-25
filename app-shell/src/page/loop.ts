/*
 * A moving cover (2026-12-23, after MotionSites' gallery): a Lounge page that moves on its own, whose cover tiffin shot, gets a short silent loop
 * of its first screen, which its card on the maker's page plays while it is on screen (web/src/Loop.tsx). The cover stays
 * the card's picture; the loop is laid over it, and a page that stands still keeps its cover alone. So does a page whose
 * maker chose its cover: that is the moment they picked, and the page's opening is mostly another one (nine of nine looked
 * at). Only a cover tiffin shot itself, which is that opening, is given a loop.
 *
 * An animated WebP, not a video: it is a picture, so an iPhone plays it with no autoplay rule and no byte ranges, and
 * C-Side needs no encoder beside its browser. C-Side has no GPU, so the page is not filmed as it runs: its own clock
 * (rAF, timers, Date, CSS animations) is held and moved on a frame at a time, each shot when it is ready, so a heavy
 * WebGL page is as smooth as a light one. The last frames fade into the first, so the loop has no seam.
 *
 * Shot by the same clock job as covers and in the same box, a few a tick, once the covers have none waiting, and on half
 * of the covers' day at most, so a page with no picture is never left without one for a loop. pages.loop
 * says what was made: NULL not tried since the page last changed, '' none (it stands still, or could not be shot twice),
 * else the loop's own mark, which is also its address (?v=), so a new loop is a new address.
 */
import { held, hold } from '../account/held.js';
import type { CSideEnv } from '../make/capture.js';
import { playFor } from '../make/critic.js';
import type { LookFile } from '../make/box.js';
import { meterOf, SHARES, type MeterEnv } from '../make/meter.js';
import { COVER_NAME, filesOf, inFocusBox, SETTLED_MS } from './covers.js';
import { animated } from './webp.js';

export const LOOP_FILE = '~loop.webp';
/** The loop's size: the card's 3:4 from the top of the screen, as `background: center top / cover` lays the cover. */
export const LOOP_W = 240, LOOP_H = 320;
/** Twenty frames an eighth of a second apart, and four more that fade into the first ones. */
export const LOOP_FRAMES = 20, LOOP_FADE = 4, LOOP_STEP_MS = 125;
/** Pages tried in one tick: each keeps the box up to a minute and a half, and covers and looks share its day (src/make/meter.ts). */
export const LOOPS_PER_TICK = 2;
/** A page's loop is given this long, and shows at least this much of its screen moving, or it has none. */
const SHOOT_MS = 90_000, LOOP_MS = 120_000, MOVES = 0.02;
const RETRY_S = 24 * 3600;

/**
 * The page's clock, held from __tfHold() on and moved by __tfOn(ms): what waits on a timer or a frame by then runs, and
 * every running CSS animation is set to that moment. Until it is held everything passes through to the browser.
 */
export const CLOCK = `<script data-tiffin="clock">(function(){
var RD=Date,rn=performance.now.bind(performance),raf=window.requestAnimationFrame.bind(window),caf=window.cancelAnimationFrame.bind(window),st=window.setTimeout.bind(window),ct=window.clearTimeout.bind(window),si=window.setInterval.bind(window),ci=window.clearInterval.bind(window);
var held=false,v=0,d0=0,n=1e6,q=[],ts=new Map(),anims=[];
function now(){return held?v:rn()}
performance.now=now;
function D(){var a=[].slice.call(arguments);if(!new.target)return new RD(D.now()).toString();return a.length?Reflect.construct(RD,a,new.target):Reflect.construct(RD,[D.now()],new.target)}
D.prototype=RD.prototype;D.parse=RD.parse;D.UTC=RD.UTC;D.now=function(){return held?Math.round(d0+v):RD.now()};window.Date=D;
window.requestAnimationFrame=function(f){var e={id:++n,f:f};q.push(e);if(!held)e.r=raf(function(t){if(held)return;q=q.filter(function(x){return x!==e});f(t)});return e.id};
window.cancelAnimationFrame=function(id){q=q.filter(function(x){if(x.id===id&&x.r)caf(x.r);return x.id!==id})};
function timer(f,ms,a,every){var e={id:++n,f:typeof f==='function'?f:function(){(0,eval)(f)},a:a,ms:Math.max(every?4:0,+ms||0),every:every};e.at=now()+e.ms;ts.set(e.id,e);
if(!held)e.r=every?si(function(){if(!held){e.at=now()+e.ms;e.f.apply(window,e.a)}},e.ms):st(function(){if(!held){ts.delete(e.id);e.f.apply(window,e.a)}},e.ms);return e.id}
window.setTimeout=function(f,ms){return timer(f,ms,[].slice.call(arguments,2),false)};
window.setInterval=function(f,ms){return timer(f,ms,[].slice.call(arguments,2),true)};
window.clearTimeout=window.clearInterval=function(id){var e=ts.get(id);if(e){ts.delete(id);(e.every?ci:ct)(e.r)}else{ct(id);ci(id)}};
function css(by){(document.getAnimations?document.getAnimations():[]).forEach(function(a){try{if(a.playState==='running'){a.pause();anims.push(a)}}catch(e){}});anims.forEach(function(a){try{if(a.currentTime!==null)a.currentTime=+a.currentTime+by*(a.playbackRate||1)}catch(e){}})}
window.__tfHold=function(){v=rn();d0=RD.now()-v;held=true;css(0);return true};
window.__tfOn=function(ms){v+=ms;for(var g=0;g<400;g++){var due=null;ts.forEach(function(e){if(e.at<=v&&(!due||e.at<due.at))due=e});if(!due)break;if(due.every)due.at+=due.ms;else ts.delete(due.id);try{due.f.apply(window,due.a)}catch(e){}}
css(ms);var r=q;q=[];r.forEach(function(e){try{e.f(v)}catch(x){}});return new Promise(function(r){raf(function(){st(function(){r(true)},0)})})};
})();</script>`;

/** The page with the clock before its own scripts: first in its head, or, where it has none, after its doctype. */
export function withClock(html: string): string {
  const at = html.match(/<head(?=[\s>])[^>]*>/i) ?? html.match(/^\s*<!doctype[^>]*>(?:\s*<html[^>]*>)?/i);
  const i = at?.index === undefined ? 0 : at.index + at[0].length;
  return html.slice(0, i) + CLOCK + html.slice(i);
}

/** In a blank page of C-Side: the shots cut to the card, the last ones faded into the first, each a WebP; and how much of the screen ever left the first. */
const DRAW = `(async function(shots,W,H,F){var c=document.createElement('canvas');c.width=W;c.height=H;var g=c.getContext('2d',{willReadFrequently:true}),n=shots.length-F,pics=[],out=[],first=null,moved=0;
for(var i=0;i<shots.length;i++){var im=new Image();im.src='data:image/jpeg;base64,'+shots[i];await im.decode();pics.push(im)}
function put(im,a){var h=Math.min(im.height,im.width*H/W);g.globalAlpha=a;g.drawImage(im,0,0,im.width,h,0,0,W,H)}
for(var i=0;i<n;i++){if(i<F){put(pics[n+i],1);put(pics[i],(i+1)/(F+1))}else put(pics[i],1);
var d=g.getImageData(0,0,W,H).data,s=0;if(first){for(var k=0;k<d.length;k+=16)if(Math.abs(d[k]-first[k])+Math.abs(d[k+1]-first[k+1])+Math.abs(d[k+2]-first[k+2])>36)s++;moved=Math.max(moved,s/(d.length/16))}else first=d;
out.push(c.toDataURL('image/webp',.5).split(',')[1])}return{frames:out,moved:moved}})`;

const bytes = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

/** The page's loop; 'still' where it does not move, null where it could not be shot. A box that did not answer throws. */
export async function loopOf(env: CSideEnv, html: string, files: readonly LookFile[]): Promise<Uint8Array | 'still' | null> {
  const n = LOOP_FRAMES + LOOP_FADE, on = [{ eval: `__tfOn(${LOOP_STEP_MS})` }, { shot: { qualities: [80, 60], maxChars: 400_000 } }];
  const played = await playFor(env, 'covers', { html: inFocusBox(withClock(html)), files, steps: [{ eval: '__tfHold()' }, ...Array.from({ length: n }, () => on).flat()], maxMs: SHOOT_MS }, LOOP_MS);
  const shots = (played ?? []).filter((_, i) => i > 0 && i % 2 === 0);
  if (shots.length !== n || !shots.every((s): s is string => typeof s === 'string' && s.startsWith('/9j/'))) return null;
  const drawn = (await playFor(env, 'covers', { blank: true, steps: [{ eval: `${DRAW}(${JSON.stringify(shots)},${LOOP_W},${LOOP_H},${LOOP_FADE})` }] }, 40_000))?.[0] as { frames?: unknown[]; moved?: number } | undefined;
  if (!Array.isArray(drawn?.frames) || !drawn.frames.every((f): f is string => typeof f === 'string')) return null;
  if ((drawn.moved ?? 0) < MOVES) return 'still';
  return animated(drawn.frames.map(bytes), LOOP_W, LOOP_H, LOOP_STEP_MS);
}

export interface Looped { made: string[]; still: string[]; failed: string[]; left: number; down?: string }

/** Whether the covers' share of the day is not yet half spent (src/make/meter.ts); true where no cap is set. */
async function room(env: MeterEnv, now: number): Promise<boolean> {
  const perDay = Math.floor(Number(env.CSIDE_DAY_SECONDS));
  if (!env.DB || !(perDay > 0)) return true;
  const m = await meterOf(env.DB, perDay, now).catch(() => null);
  return !!m && !m.limited.includes('house') && !m.limited.includes('covers') && m.by.covers < perDay * SHARES.covers / 2;
}

/** Tries up to `n` Lounge pages with tiffin's own cover whose loop was not tried since they last changed, newest posted first. */
export async function loopsMissing(env: MeterEnv & { R2?: R2Bucket }, since = 0, n = LOOPS_PER_TICK, now = Date.now()): Promise<Looped> {
  const done: Looped = { made: [], still: [], failed: [], left: 0 };
  if (!env.CSIDE || !env.DB || !env.R2) return done;
  const db = env.DB, r2 = env.R2;
  const rows = (await db.prepare('SELECT id, updated_at FROM pages WHERE loop IS NULL AND cover = ? AND lounge_at >= ? AND hidden_at IS NULL AND disabled_at IS NULL AND deleted_at IS NULL AND take_of IS NULL AND updated_at <= ? ORDER BY lounge_at DESC')
    .bind(COVER_NAME, since, now - SETTLED_MS).all<{ id: string; updated_at: number }>()).results;
  for (const { id, updated_at } of rows) {
    if (await held(db, 'loop:' + id, now)) continue;
    if (done.down || done.made.length + done.still.length + done.failed.length >= n || !(await room(env, now))) { done.left++; continue; }
    // Kept only where the page is still the one that was shot: changed meanwhile, it waits for its next turn.
    const say = (loop: string): Promise<unknown> => db.prepare('UPDATE pages SET loop = ? WHERE id = ? AND loop IS NULL AND updated_at = ?').bind(loop, id, updated_at).run();
    const html = await (await r2.get(`pages/${id}/index.html`))?.text();
    let loop: Uint8Array | 'still' | null = null;
    try { loop = html ? await loopOf(env, html, await filesOf(r2, id)) : null; } catch (e) {
      done.down = (e as Error).message;
      // Only a page the box began and did not finish is the page's own fault.
      if (!/timeout/i.test(done.down)) { done.left++; continue; }
    }
    if (loop === 'still') { await say(''); done.still.push(id); continue; }
    if (!loop) {
      done.failed.push(id);
      if ((await held<number>(db, 'loop-failed:' + id, now)) !== null) await say('');
      else { await hold(db, 'loop-failed:' + id, 1, 30 * RETRY_S, now); await hold(db, 'loop:' + id, 1, RETRY_S, now); }
      continue;
    }
    await r2.put(`pages/${id}/${LOOP_FILE}`, loop, { httpMetadata: { contentType: 'image/webp' } });
    await say(now.toString(36)); done.made.push(id);
  }
  return done;
}
