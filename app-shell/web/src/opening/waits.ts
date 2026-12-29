import { waiting, ROUND } from './cuts.js';
import { lin, Studio } from './draw.js';
import { lay, likeOf } from './land.js';
import { OBJETS, type Made } from './objets.js';
import { eyeOn, standing, type Spot } from './view.js';

/*
 * A card whose picture is late (late.ts): one of the objets stands in it, small, and does now and then what it is for; then the
 * picture comes in its place and opens out over the card. All of them are drawn by one Studio, one after another, only while one
 * is on the screen and moves, and it is given back once none waits. Where it cannot be drawn, the card stands as it always did.
 */
/** The picture opens over the card in (s). */
const OPEN = .46, /** None waits any more for so long: the graphics are given back (ms). */ DONE_MS = 4000, /** As in open.ts. */ SLOW_MS = 34, SLOW_N = 3, /** So many move at a time; the next begin as those come to rest. */ AT_ONCE = 4, /** In a card too small for one of this size (px), its colour stands. */ LEAST = 30;
interface One { box: HTMLElement; pen: CanvasRenderingContext2D; kind: (typeof ROUND)[number]; look: number; at: Spot; q: number; t: number; drawn: boolean; seen: () => boolean }

/** A card's own, and how it is left. */
export interface Wait { /** Where it stands in the card, in the card's own points. */ at: Spot; /** Its picture has come. */ come: () => void; stop: () => void; /** It is let be seen, where it was held back for the one that is on its way there (open.ts). */ show: () => void }

/** What stands under a work that has the screen, or in a place that is not turned to, is not seen. */
const UNDER = '[inert], [data-lends], .app[data-focus] .cube';

const all = new Set<One>(), by = new WeakMap<HTMLElement, Wait>();
let sheet = document.createElement('canvas'), have = new Map<string, Made>(), S: Studio | null = null, never = false, raf = 0, last = 0, slow = 0, still = false, nth = -1, idle = 0;
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

const lost = (): void => { S?.end(); S = null; have = new Map(); };
/** None waits any more: a little later the graphics are given back. */
const rest = (): void => { idle ||= window.setTimeout(() => { idle = 0; if (!all.size) lost(); }, DONE_MS); };
/** The app's opening gives way: what stands in the cards from now on waits for what it draws with (`adopt`). */
let lent = false;
export const lend = (): void => { lent = true; };
/** It is over: what it drew with, and what it had made, is used on; none where it had nothing. */
export function adopt(s: Studio | null, on: HTMLCanvasElement, made: Map<string, Made>, slowly: boolean): void {
  lent = false;
  if (!s || S) { s?.end(); return; }
  S = s; sheet = on; have = made; slow = -1; still = slowly; on.width = on.height = 1; if (!all.size) rest();
  on.addEventListener('webglcontextlost', () => { if (sheet === on) { S = null; have = new Map(); } });
}
/** There is something to draw with, or there will be. */
function able(): boolean {
  if (S || lent) return true;
  if (never) return false;
  try { const on = document.createElement('canvas'); adopt(new Studio(on, true), on, new Map(), false); slow = 0; } catch { never = true; }
  return S !== null;
}

/** How far to the side the eye is by then: it goes a little to and fro. */
export const sideAt = (t: number): number => .10 * Math.sin(t * .9);
function draw(o: One): void {
  const dark = document.documentElement.dataset.look !== 'light', still_ = still || calm(), k = o.pen.canvas.width / o.q, { made, act } = still_ ? { made: 1, act: 1 } : waiting(o.t);
  let m = have.get(o.kind); if (!m) have.set(o.kind, m = OBJETS[o.kind](S!));
  if (sheet.width !== o.pen.canvas.width) sheet.width = sheet.height = o.pen.canvas.width;
  const side = still_ ? 0 : sideAt(o.t);
  S!.draw({ ...eyeOn({ x: o.q / 2, y: o.at.u * 1.3, u: o.at.u }, side, sheet.width / k, sheet.height / k), dark: dark ? 1 : 0, floor: lin(dark ? '#1c1c1e' : '#ffffff'), lines: [], things: [standing(o.kind, m, { look: o.look, made, act, side, t: o.t })] });
  o.pen.clearRect(0, 0, sheet.width, sheet.height); o.pen.drawImage(sheet, 0, 0); o.drawn = true;
}
function frame(now: number): void {
  raf = 0;
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!all.size) { rest(); return; }
  raf = requestAnimationFrame(frame);
  if (document.hidden || lent || !able() || !S?.ready()) return;
  let n = 0;
  for (const o of all) {
    if (!o.box.isConnected) { all.delete(o); continue; }
    if (!o.seen() || o.pen.canvas.style.visibility || o.box.closest(UNDER)) continue;
    if (still || calm()) { if (o.drawn) continue; } else {
      const { busy } = waiting(o.t + dt);
      if ((busy || !o.drawn) && ++n > AT_ONCE) continue;
      o.t += dt; if (o.drawn && !busy) continue;
    }
    // The first picture of one is also its making, and says nothing of how it will move.
    if (slow < 0 || still || !o.drawn) draw(o); else { slow = S.time(() => draw(o)) > SLOW_MS ? slow + 1 : -1; if (slow === SLOW_N) { still = true; for (const p of all) p.drawn = false; } }
  }
}

/** One stands in the card, `face`, under what else lies on it, until its picture comes or the card goes. `held`: the so-many-eth of them, whole already and not seen before `show`; those after it go on from there. */
export function stand(face: HTMLElement, seen: () => boolean, held?: number): Wait | null {
  const had = by.get(face), w = face.clientWidth, h = face.clientHeight, slot = face.matches('.card');
  if (had) return had;
  const u = Math.min(190, w * .44, h * .36);
  if (u < LEAST || !able()) return null;
  clearTimeout(idle); idle = 0;
  if (held !== undefined) nth = held; else if (nth < 0) nth = Number(localStorage.getItem('tiffin.opens')) || 0;
  const q = Math.ceil(u * 2.4), k = Math.min(devicePixelRatio || 1, 3), cv = document.createElement('canvas'), box = document.createElement('span');
  const at: Spot = { x: w / 2, y: h / 2 + u * .55, u }, n = nth++;
  cv.width = cv.height = Math.round(q * k); Object.assign(cv.style, { left: at.x - q / 2 + 'px', top: at.y - u * 1.3 + 'px', width: q + 'px', height: q + 'px' });
  box.className = 'waits'; box.setAttribute('aria-hidden', 'true'); box.append(cv); if (held !== undefined) cv.style.visibility = 'hidden';
  if (slot) face.after(box); else face.prepend(box);
  const o: One = { box, pen: cv.getContext('2d')!, kind: ROUND[n % ROUND.length]!, look: Math.floor(n / ROUND.length), at, q, t: held === undefined ? 0 : 1, drawn: false, seen };
  all.add(o); if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  const stop = (): void => { all.delete(o); by.delete(face); box.remove(); };
  // Its picture came while the one that is to stand here was still on its way: it stands first, then opens.
  let hidden = held !== undefined, came = false;
  const one: Wait = {
    at, stop, show: () => { hidden = false; if (S) { draw(o); cv.style.visibility = ''; if (came) one.come(); } else stop(); },
    come: () => {
      if (hidden) { came = true; return; }
      if (!all.delete(o)) return;
      const over = (ms: number): void => { box.animate({ opacity: [1, 0] }, { duration: ms, easing: 'ease-out', fill: 'forwards' }).finished.then(stop, stop); };
      // It has only just come, or nothing may move: the picture comes through.
      if (!o.drawn || waiting(o.t).made < 1 || calm()) { over(200); return; }
      const pic = likeOf(getComputedStyle(face)), r = parseFloat(getComputedStyle(slot ? face.parentElement! : face).borderTopLeftRadius) || 0, t0 = performance.now();
      cv.remove(); box.append(pic);
      const step = (now: number): void => {
        const u = Math.max(0, now - t0) / 1000 / OPEN;
        if (!box.isConnected) return;
        lay(pic, at, u, { x: 0, y: 0, w: face.clientWidth, h: face.clientHeight, r });
        if (u < 1) requestAnimationFrame(step); else over(120);
      };
      step(t0);
    },
  };
  by.set(face, one);
  return one;
}
