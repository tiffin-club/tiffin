/*
 * Turning a page over (one spatial turn in every page, never a cut). The app turns the page's frame a
 * quarter away, the page changes face (bridge 'flip') while it stands edge-on, and the frame comes round the last quarter
 * from the other side. The frame's own transform (its place on the line) is kept under the turn.
 */
export const TURN_MS = 210;
const PERSPECTIVE = 'perspective(1400px)';

type Frames = { transform: string }[];
export function turnFrames(base: string): [Frames, Frames] {
  // A page lying flat has no transform of its own ('none', turning.ts), and none is no part of a list of transforms.
  const own = base === 'none' ? '' : base;
  const at = (deg: number): { transform: string } => ({ transform: `${own} ${PERSPECTIVE} rotateY(${deg}deg)`.trim() });
  return [[at(0), at(90)], [at(-90), at(0)]];
}

/** What turnOver needs of the frame (its tests run without a DOM). */
type Turnable = { style: { transform: string }; animate?: (k: Frames, o: { duration: number; easing: string }) => { finished: Promise<unknown> } };
/**
 * Turns `el` over, telling the page to change face at the edge-on moment. Without motion (reduced), it only tells.
 * The promise ends when the frame has come round, so a caller can hold the next turn until this one is done.
 */
export function turnOver(el: Turnable | null | undefined, change: () => void): Promise<void> {
  if (!el?.animate || (globalThis as { matchMedia?: (q: string) => { matches: boolean } }).matchMedia?.('(prefers-reduced-motion: reduce)').matches !== false) { change(); return Promise.resolve(); }
  const [away, back] = turnFrames(el.style.transform);
  const animate = el.animate.bind(el);
  return new Promise((done) => {
    animate(away, { duration: TURN_MS, easing: 'cubic-bezier(.55,0,.75,.2)' }).finished.then(() => {
      change();
      const round = animate(back, { duration: TURN_MS + 60, easing: 'cubic-bezier(.16,1,.3,1)' });
      (round?.finished ?? Promise.resolve()).then(() => done(), () => done());
    }, () => { change(); done(); });
  });
}

/**
 * What Turn over's aria-pressed says (#469): the face the page last said, held at what it was while a turn is in the air,
 * so it changes once the page has come round and said its new face, never at the tap.
 */
export const pressedOf = (face: boolean | undefined, held: boolean | null): boolean => held ?? face === true;

/**
 * Turns asked while one is in the air wait for it: each ask is its own turn, so ten taps are ten turns, never two flips that meet
 * at the edge and cancel (QA 12-12: Turn over did not turn on the second tap). `drop` forgets what waits, as when the page changes.
 */
export function inTurn(turn: () => Promise<void>): { ask(): void; drop(): void } {
  let asked = 0, going = false;
  return {
    ask() {
      asked++;
      if (going) return;
      going = true;
      void (async () => { while (asked > 0) { asked--; await turn().catch(() => undefined); } going = false; })();
    },
    drop() { asked = 0; },
  };
}
