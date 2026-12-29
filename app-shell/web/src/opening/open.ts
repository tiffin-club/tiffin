import { lin, Studio } from './draw.js';
import { mix, OBJETS, out, seg, sm, type Made } from './objets.js';
import { along, cutAt, ROUND, SEE, swish } from './cuts.js';
import { come, floorOf, land, pictureIn, seen } from './land.js';
import { WORD } from './name.js';
import { eyeOn, standing, type Spot } from './view.js';
import { adopt, lend, sideAt, stand } from './waits.js';
import { Water } from './water.js';

/*
 * The app opens on what it is for: things made. While its first work is on its way, the objets of the sign-in stand on the app's
 * own floor, one after another on one spot, each opening of the app beginning with another; then the work comes in the place of the
 * one that stands there and opens out into its card (land.ts). Where it is later than the app waits for, the one that stands there
 * goes into the card itself and waits in it (waits.ts). Code of its own, asked for before the app's (public/look.js), so
 * that it is there first; it holds nothing up: the app says when to go (App.tsx), and it goes.
 */
/** How long one takes from here into the card (s). */
const GOES = .56;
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

function start(box: Opening): void {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, dark = document.documentElement.dataset.look !== 'light';
  const again = sessionStorage.getItem(AGAIN) !== null, nth = Number(localStorage.getItem(NTH)) || 0;
  sessionStorage.setItem(AGAIN, '1');
  if (!again) localStorage.setItem(NTH, String((nth + 1) % 600));
  const cv = document.createElement('canvas'), name = new Image(); cv.style.opacity = '0'; name.className = 'name'; name.src = WORD; name.alt = ''; box.replaceChildren(cv, name);

  let S: Studio | null = null, W = 0, H = 0, wide = false, raf = 0, last = 0, T = 0, was = -1, still = false, slow = 0, left = false;
  /** When the first was shown (ms); none yet. */
  let shown: number | null = null, going: (() => void) | null = null;
  const have = new Map<string, Made>(), one = (n: number): Made => { const k = ROUND[(nth + n) % ROUND.length]!; let o = have.get(k); if (!o) have.set(k, o = OBJETS[k](S!)); return o; };
  const water = new Water({ x: 0, z: -.4, w: 3.4, d: 3 });
  const spot = (): Spot => { const u = wide ? Math.min(H * .36, W * .3) : Math.min(W * .56, H * .30); return { x: W / 2, y: H * (wide ? .53 : .45) + u * .53, u }; };
  function size(): void {
    W = box.clientWidth; H = box.clientHeight; wide = W >= 760 && W > H;
    const k = Math.min(devicePixelRatio || 1, wide ? 2 : 3); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
  }
  function draw(): void {
    const { n, since } = calm || still ? { n: 0, since: .22 } : cutAt(T), kind = ROUND[(nth + n) % ROUND.length]!, o = one(n), side = along(since);
    if (n !== was) { was = n; water.drop(0, 0, Math.max(.2, o.foot * .8), .8); if (!still && !calm) setTimeout(() => { if (S && !left) one(n + 1); }, 0); }
    S!.draw({ ...eyeOn(spot(), side, W, H), dark: dark ? 1 : 0, floor: lin(dark ? '#111112' : '#f6f6f4'), lines: [], water, things: [
      standing(kind, o, { look: Math.floor((nth + n) / ROUND.length), made: n || calm ? 1 : sm(seg(T, 0, .12)), act: o.lampAt || calm || still ? 1 : mix(.42, 1, out(since / .8)), side, t: T })] });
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
    left = true; cancelAnimationFrame(raf); removeEventListener('resize', fit); box.remove(); delete document.documentElement.dataset.open; adopt(S, cv, have, still); S = null;
  }
  /** The first work's picture is not there yet: the one that stands here goes into its card, and waits in it. */
  function goIn(lead: HTMLElement | null): boolean {
    const face = seen(lead)?.querySelector<HTMLElement>('.card'), url = face && pictureIn(face.style.backgroundImage), plays = (): boolean => !!face?.parentElement?.querySelector(':scope > .card-live[data-drawn]');
    if (!S || shown === null || calm || still || !face || !url || come(url) || plays()) return false;
    const { n, since } = cutAt(T), kind = ROUND[(nth + n) % ROUND.length]!, o = one(n), a = spot(), t0 = performance.now(), ways = ['pointerdown', 'keydown', 'wheel'] as const;
    const wait = stand(face, () => { const r = face.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; }, nth + n);
    if (!wait) return false;
    let here = false; const i = new Image(); i.src = url;
    void i.decode().catch(() => undefined).then(() => { here = true; if (left) wait.come(); });
    removeEventListener('resize', fit); box.style.pointerEvents = 'none';
    const clear = floorOf(box), from = lin(dark ? '#111112' : '#f6f6f4'), to = lin(dark ? '#1c1c1e' : '#ffffff');
    const end = (): void => {
      if (left) return;
      for (const w of ways) removeEventListener(w, end, true);
      away(); wait.show(); if (here) wait.come();
    };
    for (const w of ways) addEventListener(w, end, { capture: true, passive: true });
    const step = (): void => {
      if (left) return;
      const t = (performance.now() - t0) / 1000, u = t / GOES, e = swish(u), r = face.getBoundingClientRect(), b = wait.at, side = mix(along(since), sideAt(1), e);
      if (u >= 1 || !S || !face.isConnected) { end(); return; }
      // The work itself draws there by now: nothing is to stand before it.
      if (plays()) { wait.stop(); for (const w of ways) removeEventListener(w, end, true); box.animate({ opacity: [1, 0] }, { duration: 160, easing: 'ease-out', fill: 'forwards' }).finished.then(away, away); return; }
      clear(t);
      S.draw({ ...eyeOn({ x: mix(a.x, r.left + b.x, e), y: mix(a.y, r.top + b.y, e), u: Math.exp(mix(Math.log(a.u), Math.log(b.u), e)) }, side, W, H), dark: dark ? 1 : 0, floor: [mix(from[0], to[0], e), mix(from[1], to[1], e), mix(from[2], to[2], e)], lines: [],
        things: [standing(kind, o, { look: Math.floor((nth + n) / ROUND.length), made: 1, act: o.lampAt ? 1 : mix(.42, 1, out(Math.min(1, (since + t) / .8))), side, t: T + t })] });
      requestAnimationFrame(step);
    };
    step();
    return true;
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
      // From here on it gives way, and what is late in the Lounge is seen to be (late.ts).
      lend(); document.documentElement.dataset.open = 'over';
      if (goIn(card)) return;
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
