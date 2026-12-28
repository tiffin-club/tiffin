import { useEffect, useRef, useState, type JSX } from 'react';
import { Close, GoogleG } from '../icons.js';
import { backCloses } from '../opener.js';
import { cover } from './cover.js';
import { BOX, NAME } from './name.js';
import { notes, type Notes } from './notes.js';
import { inPicture, ring } from './ring.js';
import './signin.css';

/*
 * Signing in. The arc of the name leaves it, and each arc becomes something made (ring.ts); under the ring, what tiffin is for
 * in one line, and the one way in. It is the first screen of a device that has not opened tiffin before (when.ts), and the
 * screen of whatever needs an account later on, then with its ring whole. The app is under it: the ✕, Escape or the system's
 * back goes there.
 */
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
    // The first screen of all has the Lounge come in under it meanwhile.
    const uncover = first ? () => undefined : cover(400);
    return () => { uncover(); stop(); played.current?.stop(); };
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
