import { movingNow, onMoving } from './moving.js';

/*
 * What a work asks of the phone as it starts. On an iPhone the works start on the app's own thread, and one may hold it for seconds:
 * nothing of the app or of the work beside it moves then (12-30: turns that stood still for up to 12 s). What it weighs does not tell it
 * (sixty works timed), so it is timed as it starts, kept on the device, and told to tiffin for whoever plays it next (src/page/starts.ts). DOM-free but for `timed`.
 */
/** A start that holds the thread longer than this is seen by whoever has the phone in the hand (ms). */
export const HELD_MS = 160;
/** One that was never timed starts beside another only after the hand has been off this long (ms). */
export const CALM_MS = 2500;
/** The app's own start holds the thread too: a work put in before this long is not timed (ms). */
export const APP_STARTS_MS = 6000;
const KEPT = 'tiffin.starts', MOST = 300;
type Kept = [id: string, version: number, ms: number][];

type Store = Pick<Storage, 'getItem' | 'setItem'>;
let from: Store | null = null, had = new Map<string, [version: number, ms: number]>();
/** What the device keeps, read once. */
function kept(s: Store): typeof had {
  if (from !== s) { from = s; try { const v: unknown = JSON.parse(s.getItem(KEPT) ?? '[]'); had = new Map((Array.isArray(v) ? v as Kept : []).filter((k) => Array.isArray(k) && k.length === 3).map(([id, at, ms]) => [id, [at, ms]])); } catch { had = new Map(); } }
  return had;
}
type Work = { id: string; changed?: number };
/** How long it held the thread here, at this version; undefined where it has not started here. */
export const startHere = (p: Work, s: Store = localStorage): number | undefined => { const k = kept(s).get(p.id); return k && k[0] === (p.changed ?? 0) ? k[1] : undefined; };
/** The same, or else what tiffin was told of it. */
export const startOf = (p: Work & { start?: number }, s?: Store): number | undefined => startHere(p, s) ?? p.start;
export function keepStart(p: Work, ms: number, s: Store = localStorage): void {
  const all = kept(s); all.delete(p.id); all.set(p.id, [p.changed ?? 0, Math.round(ms)]);
  while (all.size > MOST) all.delete(all.keys().next().value!);
  try { s.setItem(KEPT, JSON.stringify([...all].map(([id, [at, n]]) => [id, at, n]))); } catch { /* a full phone keeps none */ }
}

/** When a work beside the screen may start: with the app still, once the hand has rested, or not before it is on the screen. */
export const besideWhen = (start: number | undefined): 'still' | 'calm' | 'never' => (start === undefined ? 'calm' : start > HELD_MS ? 'never' : 'still');

/** Once the app has been still for `ms`: a hand on it meanwhile begins the wait anew. */
export function onceCalm(f: () => void, ms = CALM_MS): () => void {
  let t: ReturnType<typeof setTimeout> | undefined;
  const end = (): void => { off(); clearTimeout(t); }, wait = (): void => { t = setTimeout(() => { end(); f(); }, ms); }, off = onMoving((on) => { clearTimeout(t); if (!on) wait(); });
  if (!movingNow()) wait();
  return end;
}

/** The longest the screen stands still from now until the end of it is asked for; null where it was not looked at all the while. */
export function timed(): () => number | null {
  let last = performance.now(), worst = 0, seen = !document.hidden, id = 0;
  const frame = (): void => { const now = performance.now(); worst = Math.max(worst, now - last); last = now; seen &&= !document.hidden; id = requestAnimationFrame(frame); };
  id = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(id); worst = Math.max(worst, performance.now() - last); return seen ? worst : null; };
}
