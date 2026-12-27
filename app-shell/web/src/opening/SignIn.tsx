import { useEffect, useRef, useState, type JSX } from 'react';
import { Close, GoogleG } from '../icons.js';
import { backCloses } from '../opener.js';
import { notes, type Notes } from './notes.js';
import { BOX, inPicture, ring } from './ring.js';
import './signin.css';

/*
 * Signing in. The arc of the name leaves it, and each arc becomes something made (ring.ts); under the ring, what tiffin is for
 * in one line, and the one way in. It is the first screen of a device that has not opened tiffin before (when.ts), and the
 * screen of whatever needs an account later on, then with its ring whole. The app is under it: the ✕, Escape or the system's
 * back goes there.
 */
const NAME = [
  'M50 105.9H88Q89.6 105.9 89.6 107.5V153.8H125.7Q127.3 153.8 127.3 155.4V185.2Q127.3 186.8 125.7 186.8H89.7V252C89.7 266 96 273 109.6 273C115.6 273 120.4 272.1 124.8 270.9Q126.5 270.4 126.6 272.2L128.2 301.6Q128.3 303.4 126.6 304C118 307 107 308.6 97.5 308.6C64 308.6 47.8 292 47.8 260V186.8H22.2Q20.6 186.8 20.6 185.2V155.4Q20.6 153.8 22.2 153.8H47.8L48.4 107.5Q48.4 105.9 50 105.9Z',
  'M155.8 109.8A23.8 23.8 0 1 1 203.4 109.8A23.8 23.8 0 1 1 155.8 109.8Z',
  'M160 153.8H198.8Q200.3 153.8 200.3 155.3V304.5Q200.3 306 198.8 306H160Q158.5 306 158.5 304.5V155.3Q158.5 153.8 160 153.8Z',
  'M232 153.8H257.4V147C257.4 110 276 91.4 309 91.4C319.5 91.4 327.8 92.6 334.2 94.6Q335.8 95.1 335.8 96.8L335.4 126.7Q335.4 128.4 333.6 128C328 126.8 323.4 126.1 319 126.1C305.6 126.1 299.8 132.6 299.8 147V153.8H333.7Q335.3 153.8 335.3 155.4V185.2Q335.3 186.8 333.7 186.8H299.8V304.5Q299.8 306 298.3 306H258.9Q257.4 306 257.4 304.5V186.8H232Q230.4 186.8 230.4 185.2V155.4Q230.4 153.8 232 153.8Z',
  'M487.4 113.2A23.1 23.1 0 1 1 533.6 113.2A23.1 23.1 0 1 1 487.4 113.2Z',
  'M491.3 153.8H529.7Q531.2 153.8 531.2 155.3V304.5Q531.2 306 529.7 306H491.3Q489.8 306 489.8 304.5V155.3Q489.8 153.8 491.3 153.8Z',
  'M563.4 153.8H601.2Q602.8 153.8 602.8 155.4V175.1C613.5 159.5 629.5 150 650.5 150C686 150 705.2 172 705.2 210V304.5Q705.2 306 703.7 306H665.1Q663.6 306 663.6 304.5V217C663.6 196.5 654.5 185.4 636.5 185.4C615.5 185.4 603.8 199 603.8 222V304.5Q603.8 306 602.3 306H563.4Q561.9 306 561.9 304.5V155.4Q561.9 153.8 563.4 153.8Z',
  'M303.3 80.2A150.6 150.6 0 0 1 543.5 80.6C512 77 478 79.6 455 87.2C429 96 421.1 118 421.1 153.8H456.2Q457.9 153.8 457.9 155.5V185.1Q457.9 186.8 456.2 186.8H421.1V304.6Q421.1 306 419.7 306H379.3Q377.9 306 377.9 304.6V186.8H352.5Q350.8 186.8 350.8 185.1V155.5Q350.8 153.8 352.5 153.8H377.9C377.9 125 383 103 392 89.3C358 76.5 318 78.4 303.3 80.2Z',
].join('');

const Speaker = ({ on }: { on: boolean }): JSX.Element =>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4.5 9.5v5h3l4 3.5v-12l-4 3.5z" /><path d={on ? 'M15 9.2a4 4 0 0 1 0 5.6M17.6 6.8a7.4 7.4 0 0 1 0 10.4' : 'M15.5 10l4 4M19.5 10l-4 4'} /></svg>;

/** Turned off once, it stays off while the app is open. */
let hushed = false;

export interface Way { label: string; /** Google's start; without one, `onTest` lets a test person in. */ href?: string }

export default function SignIn({ way, first, onReady, onTest, onClose }: { way: Way; /** The app opens on it: the whole opening is played. */ first: boolean; /** What it shows first is drawn. */ onReady: () => void; onTest: () => void; onClose: () => void }): JSX.Element {
  const page = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), name = useRef<SVGSVGElement>(null), copy = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const played = useRef<Notes | null>(null), [quiet, setQuiet] = useState(hushed);

  useEffect(() => {
    const mark = document.querySelector('#opening:not(.gone) img');
    // The name goes where the header's mark is; over a work, whose header is hidden and stands elsewhere, as large, and level with the ✕.
    const top = (): ReturnType<typeof inPicture> | undefined => {
      const its = document.querySelector('.header .mark img'), at = its?.getBoundingClientRect(), end = page.current!.querySelector('.signin-end')!.getBoundingClientRect();
      if (!its || !at) return undefined;
      if (!its.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) at.y = end.y + (end.height - at.height) / 2;
      return inPicture(at);
    };
    const { stop, isWhole } = ring({ page: page.current!, canvas: canvas.current!, name: name.current!, copy: copy.current!, title: title.current! }, {
      whole: !first, from: first && mark ? inPicture(mark.getBoundingClientRect()) : undefined, top,
      calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
      onReady,
      onCue: (c, volume) => played.current?.play(c, volume),
    });
    // Come late, the notes begin with the ring whole; else with the next arc that leaves the name.
    played.current = notes(() => (isWhole() ? ['home', .7] : null));
    return () => { stop(); played.current?.stop(); };
  }, []);

  /** Off, nothing is asked for. */
  const hear = (on: boolean): void => { hushed = !on; setQuiet(!on); played.current?.hush(!on); if (on) played.current?.wake(); };

  const close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null, body = document.body;
    page.current?.focus({ preventScroll: true });
    body.toggleAttribute('data-signin', true);
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close.current(); } };
    addEventListener('keydown', key, true);
    const undo = backCloses(() => close.current());
    return () => { undo(); removeEventListener('keydown', key, true); body.removeAttribute('data-signin'); was?.focus?.({ preventScroll: true }); };
  }, []);

  return <section ref={page} className="signin" role="dialog" aria-modal="true" aria-label="Sign in" tabIndex={-1} data-first={first ? '' : undefined} onKeyDown={(e) => e.stopPropagation()} onPointerUp={(e) => { if (!quiet && !(e.target as Element).closest('a, button')) played.current?.wake(); }}>
    <canvas ref={canvas} aria-hidden="true" />
    <svg ref={name} className="signin-name" width={BOX.w} height={BOX.h} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} fill="currentColor" role="img" aria-label="tiffin"><path d={NAME} /></svg>
    <div ref={copy} className="signin-copy">
      <h1 ref={title}>Make your artifact alive</h1>
      {way.href ? <a className="signin-go" href={way.href} data-sound="none" onClick={() => played.current?.play('yes', .75)}><i><GoogleG /></i>{way.label}</a>
        : <button className="signin-go" type="button" data-sound="none" onClick={onTest}>{way.label}</button>}
    </div>
    <div className="signin-end">
      <button className="round" type="button" aria-label="Sound" aria-pressed={!quiet} data-sound="none" onClick={() => hear(quiet)}><Speaker on={!quiet} /></button>
      <button className="round" type="button" aria-label="Close" data-sound="none" onClick={onClose}><Close /></button>
    </div>
  </section>;
}
