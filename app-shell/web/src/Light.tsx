/**
 * The light of a work, read off its own picture (glass.ts softOf): the wash its screen stands on, and what goes on to both sides of
 * an upright work on a wide screen.
 */
import { useEffect, useRef, type JSX } from 'react';
import { softOf } from './glass.js';
import { veilOf } from './sidework.js';

const read = new Map<string, Promise<HTMLImageElement | null>>();
const soft = (picture: string): Promise<HTMLImageElement | null> => {
  let q = read.get(picture);
  if (!q) { const img = new Image(); img.src = picture; read.set(picture, q = img.decode().then(() => img, () => null)); if (read.size > 40) read.delete(read.keys().next().value!); }
  return q;
};

/** The picture out of focus, by `n` (3 a little, 8 far), and through the veil where it is a ground to read on. */
function Soft({ picture, n, veil, className }: { picture: string; n: 3 | 8; veil?: 'light' | 'dark'; className?: string }): JSX.Element {
  const at = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let is = true;
    void soft(picture).then((img) => {
      const c = at.current; if (!is || !img || !c) return;
      let s: HTMLCanvasElement; try { s = softOf(img, n) as HTMLCanvasElement; } catch { return; /* a picture of another's place gives no pixels */ }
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

/** What stands on both sides: at the work's edge the very same picture turned over, then softer and darker. */
export const Wings = ({ picture }: { picture: string }): JSX.Element => <div className="wings" aria-hidden="true">
  {(['left', 'right'] as const).map((s) => <div key={s} data-side={s}><Soft picture={picture} n={8} /><Soft picture={picture} n={3} /><i style={{ backgroundImage: `url("${picture}")` }} /></div>)}
</div>;
