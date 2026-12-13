import type { Ambience, Sfx } from './catalog.js';

/*
 * The synth fallback, as data. Each take of each sound is a few layers: a burst of filtered noise (the paper, the
 * felt, the grain of wood) and a short damped knock whose parts do not sit in tune (wood and ceramic are not a
 * note). The engine (web/src/sound/engine.ts) draws them with the Web Audio API; this file is only numbers, so tests
 * can hold the register: short, quiet, dry, and never a sustained or tuned tone, which is what a game's beep is.
 */
export interface Noise { kind: 'noise'; at: number; dur: number; gain: number; filter: 'lowpass' | 'highpass' | 'bandpass'; from: number; to?: number; q?: number; attack?: number }
/** A damped knock: `partials` are ratios of `freq`, each with its own share of the gain; it dies in `decay` seconds. */
export interface Knock { kind: 'knock'; at: number; decay: number; gain: number; freq: number; to?: number; partials: readonly (readonly [ratio: number, share: number])[] }
export type Layer = Noise | Knock;

/** Wood, ceramic and felt: ratios of a struck bar or plate, far from a harmonic series. */
const WOOD = [[1, 1], [2.76, .4], [5.4, .16]] as const;
const CERAMIC = [[1, 1], [2.32, .5], [4.25, .3], [6.63, .12]] as const;

const noise = (at: number, dur: number, gain: number, filter: Noise['filter'], from: number, to?: number, q = 1, attack = .002): Noise => ({ kind: 'noise', at, dur, gain, filter, from, ...(to === undefined ? {} : { to }), q, attack });
const knock = (at: number, decay: number, gain: number, freq: number, partials: Knock['partials'] = WOOD, to?: number): Knock => ({ kind: 'knock', at, decay, gain, freq, partials, ...(to === undefined ? {} : { to }) });

/** The takes of every sound: index = take. Peaks are of the layer, before the engine's own quiet level. */
export const RECIPES: Readonly<Record<Sfx, readonly (readonly Layer[])[]>> = {
  // A fingertip on a wooden peg: the tap of every button.
  tick: [[noise(0, .014, .5, 'bandpass', 3200, 2600, 2), knock(0, .03, .22, 1850)], [noise(0, .012, .45, 'bandpass', 3600, 2800, 2), knock(0, .028, .2, 2050)]],
  // A peg set into a board: a choice made, a little deeper than the tap.
  pick: [[noise(0, .018, .4, 'bandpass', 1500, 1100, 1.5), knock(0, .06, .3, 640)], [noise(0, .018, .38, 'bandpass', 1650, 1200, 1.5), knock(0, .055, .28, 720)]],
  // A porcelain cup set on a saucer: something has arrived.
  drop: [[noise(0, .03, .3, 'lowpass', 1800, 900), knock(0, .12, .3, 520, CERAMIC), knock(.045, .08, .1, 780, CERAMIC)]],
  // A wooden lid closing on its box.
  thud: [[noise(0, .05, .35, 'lowpass', 700, 300), knock(0, .16, .3, 150), knock(.01, .1, .12, 330)]],
  // Two knuckles on a door: a message waits.
  knock: [[noise(0, .02, .35, 'bandpass', 900, 700, 1.2), knock(0, .07, .36, 470), noise(.11, .02, .32, 'bandpass', 900, 700, 1.2), knock(.11, .07, .33, 450)],
    [noise(0, .02, .35, 'bandpass', 950, 750, 1.2), knock(0, .07, .35, 500), noise(.12, .02, .3, 'bandpass', 950, 750, 1.2), knock(.12, .07, .3, 480)]],
  // Paper drawn across paper.
  paper: [[noise(0, .17, .26, 'bandpass', 3200, 6200, .9, .03)], [noise(0, .2, .24, 'bandpass', 2800, 5600, .9, .04)]],
  // A drawer slid open on felt.
  slide: [[noise(0, .3, .22, 'lowpass', 1900, 800, .7, .06), knock(.27, .05, .1, 260)]],
  // A cloth swept off a table.
  sweep: [[noise(0, .46, .2, 'bandpass', 2400, 900, .6, .14)]],
  // A breath drawn in before something opens.
  rise: [[noise(0, .36, .16, 'bandpass', 700, 2600, .8, .26)]],
  // A page let go.
  out: [[noise(0, .12, .2, 'highpass', 2400, 4200, .7, .01), knock(.09, .07, .14, 300)]],
  // A page turned: the paper in the air, and its edge landing.
  flip: [[noise(0, .15, .3, 'bandpass', 3000, 6400, .9, .03), noise(.14, .02, .3, 'bandpass', 2000, 1500, 1.5), knock(.14, .05, .2, 560)]],
  // Something small coming to rest on wood.
  settle: [[knock(0, .05, .3, 420), noise(0, .012, .3, 'bandpass', 1800, 1400, 1.5), knock(.07, .04, .16, 330), knock(.12, .03, .08, 300)]],
};

/** When the last layer of a take has died away, in seconds. */
export const lengthOf = (layers: readonly Layer[]): number => Math.max(...layers.map((l) => l.at + (l.kind === 'noise' ? l.dur : l.decay)));

/**
 * The air, as data: beds of filtered noise that breathe, never a tone. Each bed has the noise's own colour (a filter),
 * a level, and a swell: how deep (share of its level) and how slowly (Hz) it rises and falls, always under 2 Hz,
 * so it reads as weather or room and not as a rhythm. Played looped, at the engine's air level, under everything.
 */
export interface Bed { filter: 'lowpass' | 'highpass' | 'bandpass'; from: number; q: number; gain: number; swell: { rate: number; depth: number } }
export const AIRS: Readonly<Record<Ambience, readonly Bed[]>> = {
  // Wind at a window: a low breath that comes and goes, and a thinner one over it.
  wind: [{ filter: 'bandpass', from: 500, q: .6, gain: .5, swell: { rate: .11, depth: .6 } }, { filter: 'bandpass', from: 1400, q: .8, gain: .18, swell: { rate: .07, depth: .7 } }],
  // Water: a soft run, with a faster, brighter trickle on top.
  water: [{ filter: 'lowpass', from: 900, q: .5, gain: .35, swell: { rate: .9, depth: .25 } }, { filter: 'bandpass', from: 2400, q: 1.2, gain: .12, swell: { rate: 1.7, depth: .5 } }],
  // The city at a distance: a low hum that hardly moves, and a little of the street in it.
  city: [{ filter: 'lowpass', from: 220, q: .5, gain: .5, swell: { rate: .05, depth: .15 } }, { filter: 'bandpass', from: 900, q: .5, gain: .1, swell: { rate: .13, depth: .3 } }],
  // Night: a dark room's hush, and the faintest hiss of the air in it.
  night: [{ filter: 'lowpass', from: 400, q: .5, gain: .22, swell: { rate: .04, depth: .3 } }, { filter: 'highpass', from: 5000, q: .5, gain: .03, swell: { rate: .2, depth: .5 } }],
};
