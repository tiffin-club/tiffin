/**
 * The light of a work, read off its own picture (glass.ts softOf): the wash its screen stands on, and what goes on to both sides of
 * an upright work on a wide screen.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type JSX } from 'react';
import { softOf } from './glass.js';
import { veilOf } from './sidework.js';

const read = new Map<string, Promise<HTMLImageElement | null>>();
const soft = (picture: string): Promise<HTMLImageElement | null> => {
  let q = read.get(picture);
  if (!q) { const img = new Image(); img.src = picture; read.set(picture, q = img.decode().then(() => img, () => null)); if (read.size > 40) read.delete(read.keys().next().value!); }
  return q;
};

/** Its soft copies, made once: several places ask for the same. */
const copies = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement>>();
const copyOf = (img: HTMLImageElement, n: number): HTMLCanvasElement => { const m = copies.get(img) ?? new Map<number, HTMLCanvasElement>(); copies.set(img, m); let c = m.get(n); if (!c) m.set(n, c = softOf(img, n) as HTMLCanvasElement); return c; };

/** The picture out of focus, by `n` (3 a little, 8 far), and through the veil where it is a ground to read on. */
export function Soft({ picture, n, veil, className }: { picture: string; n: 3 | 8; veil?: 'light' | 'dark'; className?: string }): JSX.Element {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let is = true;
    void soft(picture).then((img) => {
      const c = at.current; if (!is || !img || !c) return;
      let s: HTMLCanvasElement; try { s = copyOf(img, n); } catch { return; /* a picture of another's place gives no pixels */ }
      c.width = s.width; c.height = s.height; const x = c.getContext('2d')!, d = s.getContext('2d')!.getImageData(0, 0, s.width, s.height);
      if (veil) veilOf(d.data, veil === 'light');
      x.putImageData(d, 0, 0); c.toggleAttribute('data-here', true);
    });
    return () => { is = false; };
  }, [picture, n, veil]);
  return <canvas ref={at} className={className} aria-hidden="true" />;
}

/** The ground of the work's screen: its picture far out of focus, light in the light app and dark in the dark one. */
export const Wash = ({ picture, light }: { picture: string; light: boolean }): JSX.Element => <Soft className="view-wash" picture={picture} n={8} veil={light ? 'light' : 'dark'} />;

/** One work's light: its picture far out of focus, or its own colour where it has none. */
type Lit = { id: string; picture?: string | undefined; color: string };
/** How long one comes in over the other; the one under it is taken away after. */
const TURNS = 900;
/**
 * The ground of the Lounge: the light of the work that stands still there, over the app's own. The next comes in over the one before, so the
 * ground is never dark between the two; it is asked for once the scroll rests (Strip.tsx), and the top of the screen stays the app's.
 */
export function Ambient({ of, light }: { of: Lit | undefined; light: boolean }): JSX.Element {
  const [lit, setLit] = useState<Lit[]>([]), id = of ? `${of.id} ${of.picture ?? ''} ${light}` : '';
  useEffect(() => {
    if (!of) return;
    setLit((was) => [...was.filter((x) => x.id !== id).slice(-1), { ...of, id }]);
    const t = setTimeout(() => setLit((was) => was.slice(-1)), TURNS + 600); return () => clearTimeout(t);
  }, [id]);
  return <div className="ambient" aria-hidden="true">{lit.map((x) => (x.picture ? <Soft key={x.id} picture={x.picture} n={8} veil={light ? 'light' : 'dark'} /> : <i key={x.id} style={{ backgroundColor: x.color }} />))}</div>;
}

/** Where a work stands upright with room beside it, as styles.css has it. */
export const SIDES = '(min-width: 900px) and (min-height: 600px) and (min-aspect-ratio: 1/1)';
const onSides = (f: () => void): (() => void) => { const m = matchMedia(SIDES); m.addEventListener('change', f); return () => m.removeEventListener('change', f); };

/** What stands on both sides: at the work's edge the very same picture turned over, then softer and darker. */
export function Wings({ picture }: { picture: string }): JSX.Element | null {
  // A phone has no sides to fill (styles.css .wings): there the picture is not even read.
  if (!useSyncExternalStore(onSides, () => matchMedia(SIDES).matches)) return null;
  return <div className="wings" aria-hidden="true">
    {(['left', 'right'] as const).map((s) => <div key={s} data-side={s}><Soft picture={picture} n={8} /><Soft picture={picture} n={3} /><i style={{ backgroundImage: `url("${picture}")` }} /></div>)}
  </div>;
}
