import { SPRINGS, way, type Way } from './motion.js';

/**
 * The faces of one cube (owner 2026-12-20, final): the Lounge on the front, the person's Profile ('mine') on the face to
 * its right, as the pill reads left to right. Switching turns the cube a quarter about its vertical axis. Restored from
 * before #723 with the two faces swapped. On hermes.tiffin.club alone the face to its left is Living (living.ts): the Lounge and
 * Mine stay where they are.
 */
export type Slot = 'living' | 'lounge' | 'mine';

export const slotOf = (tab: string): Slot => (tab === 'lounge' || tab === 'living' ? tab : 'mine');

/** Where a face sits on the cube, in degrees about the vertical axis. */
export const faceAngle = (slot: Slot): -90 | 0 | 90 => (slot === 'mine' ? 90 : slot === 'living' ? -90 : 0);

/** How far the cube has turned to show the tab's face: the opposite of that face's place. */
export const cubeAngle = (tab: string): -90 | 0 | 90 => (slotOf(tab) === 'mine' ? -90 : slotOf(tab) === 'living' ? 90 : 0);

const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/** The cube's angle while a finger has it: `p` of the way (0 to 1) from this tab's face toward the next, to the left (step 1) or the right (-1). */
export const leanAngle = (tab: string, step: 1 | -1, p: number): number => cubeAngle(tab) - step * 90 * clamp(p, 0, 1);

/** Below this speed (px per ms) the hand was resting, not flicking. */
const FLICK = .3;
/**
 * How long the cube takes to settle, in ms: `dist` is how much of its quarter turn is left (0 to 1), `v` the hand's speed on
 * letting go, `w` the width it is swept across. A tap takes the whole 450; a slow hand takes as long as the way is long (at
 * least 240); a flick goes on at its own speed, never under 160 and never slower than the slow pace.
 */
export function cubeMs(dist: number, v: number | undefined, w: number): number {
  const slow = Math.max(240, 450 * dist), speed = Math.abs(v ?? 0);
  if (speed < FLICK) return slow;
  return Math.min(slow, Math.max(160, (dist * w) / speed));
}

/*
 * At rest the cube's quarter and its face's quarter cancel, so the cube and the face shown are drawn flat: WebKit paints no
 * page in a face turned in 3D (release 12-11). The 3D is only for a turn or a lean.
 */
export const cubeTransform = (rest: boolean, deg: number): string => (rest ? 'none' : `translateZ(-50cqw) rotateY(${deg}deg)`);
export const faceTransform = (rest: boolean, on: boolean, slot: Slot): string => (rest && on ? 'none' : `rotateY(${faceAngle(slot)}deg) translateZ(50cqw)`);
/** How light a face is with the cube at an angle: whole where it faces the person, .6 a quarter away. */
export const SIDE = .6;
export const lightOf = (slot: Slot, deg: number): number => 1 - (1 - SIDE) * clamp(Math.abs(deg + faceAngle(slot)) / 90, 0, 1);

/** The cube on its way to an angle: from where it is at the speed it has, if it was going already. */
export interface Turn { way: Way; since: number; to: number }
export const turnTo = (to: number, was: Turn | null, stood: number, now: number): Turn => {
  const t = was ? now - was.since : 0;
  return { way: way(was ? was.way.at(t) : stood, to, SPRINGS.cube, was ? was.way.speed(t) : 0), since: now, to };
};
/** A face loads its pages when it is on, or while the cube turns; at rest, the face turned away holds no page off screen. */
export const framesOn = (on: boolean, rest: boolean): boolean => on || !rest;

/**
 * What a tab change does to the cube (staging 12-11: a blank Lounge). Another face: it turns. Back on the face drawn
 * before a turn began (two taps inside a frame): it lies flat at once, since no turn will end to flatten it. A turn or a
 * finger underway flattens it when it ends.
 */
export const afterTab = (s: { tab: string; drawn: string; turning: boolean; leaning: boolean }): 'turn' | 'flat' | 'wait' =>
  slotOf(s.tab) !== slotOf(s.drawn) ? 'turn' : s.turning || s.leaning ? 'wait' : 'flat';

/**
 * Starts a turn once the 3D at the old angle has been drawn: on the second animation frame, or after `ms` if the browser runs
 * none (WebKit after a page sat still, staging 12-11), whichever comes first, and once. Returns what calls it off.
 */
export type Frames = { request: (f: () => void) => number; cancel: (id: number) => void };
export function startTurn(run: () => void, frames: Frames, ms = 120): () => void {
  let done = false, b = 0;
  const go = (): void => { if (done) return; done = true; run(); };
  const a = frames.request(() => { b = frames.request(go); });
  const t = setTimeout(go, ms);
  return () => { done = true; frames.cancel(a); frames.cancel(b); clearTimeout(t); };
}
