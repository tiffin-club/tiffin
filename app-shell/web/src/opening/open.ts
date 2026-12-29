import { lin, Studio, V, type M4, type V3 } from './draw.js';
import { cl, mix, OBJETS, out, seg, sm, type Made } from './objets.js';
import { along, cutAt, ROUND, SEE } from './cuts.js';
import { land, type Spot } from './land.js';
import { WORD } from './name.js';
import { Water } from './water.js';

/*
 * The app opens on what it is for: things made. While its first work is on its way, the objets of the sign-in stand on the app's
 * own floor, one after another on one spot, each opening of the app beginning with another; then the work comes in the place of the
 * one that stands there and opens out into its card (land.ts). Code of its own, asked for before the app's (public/look.js), so
 * that it is there first; it holds nothing up: the app says when to go (App.tsx), and it goes.
 */
/** #opening while this stands in it: the app sends it to the Lounge's first card, or, where that is not what is seen, only away. */
export type Opening = HTMLElement & { land?: (card: HTMLElement | null) => void };

/** Which one it begins with, on this device. */
const NTH = 'tiffin.opens';
/** Opened in this window before: a reload is no opening, and sees one only where the wait is a wait (ms). */
const AGAIN = 'tiffin.opened', AGAIN_MS = 400;
/** The app is there and the first is not drawn yet: so long after the page was asked for, it is waited for no more (ms). */
const FIRST_MS = 900;
/** A machine that takes longer than this for one picture cannot move it: it stands still (ms). */
const SLOW_MS = 34, /** So many in a row: the first few also have it get ready. */ SLOW_N = 3;
/** How large each is, so that all of them fill the same place, and how the eye sees it: from so far off, so far down. */
const SIZE: Record<(typeof ROUND)[number], number> = { jar: 1.08, lamp: 1.07, fan: 1.14, sphere: .89, clock: 1.11, parasol: 1.04 };
const D = 6.4, TILT = .15;

function start(box: Opening): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dark = document.documentElement.dataset.look !== 'light';
  const again = sessionStorage.getItem(AGAIN) !== null, nth = Number(localStorage.getItem(NTH)) || 0;
  sessionStorage.setItem(AGAIN, '1');
  if (!again) localStorage.setItem(NTH, String((nth + 1) % 600));
  const cv = document.createElement('canvas'), name = new Image(); cv.style.opacity = '0'; name.className = 'name'; name.src = WORD; name.alt = ''; box.replaceChildren(cv, name);

  let S: Studio | null = null, W = 0, H = 0, wide = false, raf = 0, last = 0, T = 0, was = -1, still = false, slow = 0, vp: M4 = V.id(), eye: V3 = [0, 0, 1], left = false;
  /** When the first was shown (ms); none yet. */
  let shown: number | null = null, going: (() => void) | null = null;
  const have = new Map<string, Made>(), one = (n: number): Made => { const k = ROUND[(nth + n) % ROUND.length]!; let o = have.get(k); if (!o) have.set(k, o = OBJETS[k](S!)); return o; };
  const water = new Water({ x: 0, z: -.4, w: 3.4, d: 3 });
  const spot = (): Spot => { const u = wide ? Math.min(H * .36, W * .3) : Math.min(W * .56, H * .30); return { x: W / 2, y: H * (wide ? .53 : .45) + u * .53, u }; };
  /** The eye goes along sideways and looks straight ahead: what stands there goes by the other way. */
  function aim(x: number): void {
    const { u, x: cx, y: cy } = spot(), F = u * D, c = Math.cos(TILT), s = Math.sin(TILT), n = 1, r = 24;
    eye = [x, s * D, c * D];
    vp = V.mul([2 * F / W, 0, 0, 0, 0, 2 * F / H, 0, 0, 1 - 2 * cx / W, 2 * cy / H - 1, -(r + n) / (r - n), -1, 0, 0, -2 * r * n / (r - n), 0], [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, -x, 0, -D, 1]);
  }
  function size(): void {
    W = box.clientWidth; H = box.clientHeight; wide = W >= 760 && W > H;
    const k = Math.min(devicePixelRatio || 1, wide ? 2 : 3); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  }
  function draw(): void {
    const { n, since } = calm || still ? { n: 0, since: .22 } : cutAt(T), k = (nth + n) % ROUND.length, o = one(n), x = along(since), z = (o.size ?? 1), act = o.lampAt || calm || still ? 1 : mix(.42, 1, out(since / .8)), on = o.lampAt ? sm(cl(act * 1.4 - .2)) : 0;
    if (n !== was) { was = n; water.drop(0, 0, Math.max(.2, o.foot * .8), .8); if (!still && !calm) setTimeout(() => { if (S && !left) one(n + 1); }, 0); }
    aim(x);
    S!.draw({ vp, eye, dark: dark ? 1 : 0, floor: lin(dark ? '#111112' : '#f6f6f4'), lines: [], water, things: [{
      M: V.size(SIZE[ROUND[k]!]), R: V.all(V.rz(-(o.lean ?? 0)), V.ry(o.face * .55 - x * .8), V.size(z)), fog: 0, made: n || calm ? 1 : sm(seg(T, 0, .12)), foot: o.foot, glow: on,
      lamp: o.lampAt ? [...o.lampAt, on * 2.2] : null, ...(o.warm ? { warm: o.warm } : {}), parts: o.parts(Math.floor((nth + n) / ROUND.length), { now: new Date(), act, grow: 1, t: T }) }] });
  }
  function frame(now: number): void {
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    if (!S || (again && now < AGAIN_MS) || !S.ready()) return;
    if (shown === null) { one(0); draw(); cv.style.opacity = ''; shown = last = now; return; }
    if (calm) { cancelAnimationFrame(raf); return; }
    // Too slow to move: it stands as it is, and the machine is left to the app. Only the picture is timed: a frame is also late because the app starts.
    if (slow >= 0) { slow = S.time(draw) > SLOW_MS ? slow + 1 : -1; if (slow === SLOW_N) { still = true; draw(); cancelAnimationFrame(raf); return; } }
    const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt; water.tick(dt); draw();
  }
  function away(): void {
    if (left) return;
    left = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); box.remove(); delete document.documentElement.dataset.open; S?.end(); S = null;
  }
  const fit = (): void => { size(); if (shown !== null) draw(); };
  try { S = new Studio(cv, true); } catch { S = null; }
  cv.addEventListener('webglcontextlost', () => { S = null; cv.hidden = true; });
  size(); addEventListener('resize', fit);
  raf = requestAnimationFrame(frame);

  box.land = (card) => {
    if (going) return;
    going = () => {
      if (left) return;
      cancelAnimationFrame(raf);
      const at = shown !== null && S && !calm ? spot() : null, p = at && { ...at, x: at.x - along(cutAt(T).since) * at.u };
      land(box, p, card, away);
    };
    // One that has only just come is seen first; one that is about to come is waited for, a moment.
    const wait = (): void => {
      const now = performance.now();
      if (!S || calm || (again && shown === null) || (shown === null ? now > FIRST_MS : now - shown >= SEE * 1000)) { going!(); return; }
      requestAnimationFrame(wait);
    };
    wait();
  };
}

/** The script may be here before the page it stands in is read. */
function begin(): void {
  const box = document.getElementById('opening');
  if (box && !box.classList.contains('gone')) start(box);
  else if (!box && document.readyState === 'loading') document.addEventListener('DOMContentLoaded', begin, { once: true });
}
begin();
