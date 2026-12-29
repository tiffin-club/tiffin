import { useEffect, useLayoutEffect, useRef, useState, type JSX } from 'react';
import type { PageInfo } from '../api.js';
import { cardLook } from '../badge.js';
import { Back, GoogleG } from '../icons.js';
import { backCloses } from '../opener.js';
import { cover } from './cover.js';
import { Preview } from '../Preview.js';
import { titleParts } from '../titleparts.js';
import { BOX, NAME } from './name.js';
import { LINE, type Act } from './reach.js';
import { ring } from './ring.js';
import type { Way } from './SignIn.js';
import './signin.css';
import './reach.css';

/*
 * Signing in on the way to something at a work (reach.ts). The work they were at goes down into its card, the one its link is
 * sent as; the arcs leave the name on that card and are made into the sign-in's own ring, which goes round it (ring.ts). One
 * line says what is on the other side. Back, Escape, the system's back or a press on the card gives the work its screen again.
 */
const EASE = 'cubic-bezier(.22, 1, .36, 1)', IN = 440, OUT = 260;

/** Where the work stands on the screen: played, or as its card. */
const placeOf = (p: PageInfo): DOMRect | undefined => [...document.querySelectorAll<HTMLElement>('.stage iframe, .stage [data-page]')]
  .filter((e) => (e.dataset.page ?? '') === p.id || (e as HTMLIFrameElement).title === p.title).map((e) => e.getBoundingClientRect())
  .find((r) => r.width > 0 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight);

export default function Reach({ page, act, way, onTest, onClose }: { page: PageInfo; act: Act; way: Way; onTest: () => void; onClose: () => void }): JSX.Element {
  const room = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), stand = useRef<HTMLDivElement>(null), card = useRef<HTMLDivElement>(null), name = useRef<SVGSVGElement>(null), copy = useRef<HTMLDivElement>(null), title = useRef<HTMLHeadingElement>(null);
  const [leaving, setLeaving] = useState(false), left = useRef(false), done = useRef(onClose), still = useRef<(() => void) | null>(null), uncover = useRef<(() => void) | null>(null); done.current = onClose;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The card as large as the work, its picture where the work is. */
  const asWork = (): string | null => {
    const c = card.current!, p = c.firstElementChild as HTMLElement, { offsetLeft: x, offsetTop: y } = stand.current!, from = placeOf(page);
    if (!from || !p.offsetWidth) return null;
    const s = Math.max(from.width / p.offsetWidth, from.height / p.offsetHeight), cx = x + p.offsetLeft + p.offsetWidth / 2, cy = y + p.offsetTop + p.offsetHeight / 2;
    // The card's own middle is what it grows from.
    const dx = x + c.offsetWidth / 2 - cx, dy = y + c.offsetHeight / 2 - cy;
    return `translate(${from.x + from.width / 2 - cx - dx + dx * s}px, ${from.y + from.height / 2 - cy - dy + dy * s}px) scale(${s})`;
  };
  const close = (): void => {
    if (left.current) return;
    left.current = true;
    uncover.current?.();
    const at = calm ? null : asWork();
    still.current?.();
    if (!at) { done.current(); return; }
    setLeaving(true);
    void card.current!.animate([{ transform: 'none', opacity: 1 }, { opacity: 1, offset: .55 }, { transform: at, opacity: 0 }], { duration: OUT, easing: EASE, fill: 'forwards' }).finished.then(() => done.current(), () => done.current());
  };

  useLayoutEffect(() => {
    const made = ring({ page: room.current!, canvas: canvas.current!, name: name.current!, copy: copy.current!, title: title.current! }, { whole: false, round: stand.current!, ...(page.color ? { tint: page.color } : {}), onRound: () => close(), calm, onReady: () => undefined, onCue: () => undefined });
    still.current = made.still;
    const at = calm ? null : asWork();
    if (at) card.current!.animate([{ transform: at, opacity: 0 }, { opacity: 1, offset: .3 }, { transform: 'none', opacity: 1 }], { duration: IN, easing: EASE });
    uncover.current = cover(calm ? 0 : IN);
    return () => { uncover.current?.(); made.stop(); };
  }, []);
  useEffect(() => {
    const was = document.activeElement as HTMLElement | null, body = document.body;
    room.current?.focus({ preventScroll: true });
    body.toggleAttribute('data-signin', true);
    const key = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
    addEventListener('keydown', key, true);
    const undo = backCloses(() => close());
    return () => { undo(); removeEventListener('keydown', key, true); body.removeAttribute('data-signin'); was?.focus?.({ preventScroll: true }); };
  }, []);

  const said = titleParts(page.title).name;
  return <section ref={room} className="signin reach" role="dialog" aria-modal="true" aria-label="Sign in" tabIndex={-1} data-leaving={leaving ? '' : undefined} onKeyDown={(e) => e.stopPropagation()}>
    <div ref={stand} className="reach-stand"><div ref={card} className="reach-card">
      {/* A draft has no picture yet: the work itself plays in its card. */}
      <i style={cardLook(page)}>{page.draft && <Preview p={page} />}</i>
      <div><span><b>{said}</b>{page.maker && <small>{page.maker.name}</small>}</span>
        <svg ref={name} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} fill="currentColor" role="img" aria-label="tiffin"><path d={NAME} /></svg></div>
    </div></div>
    <canvas ref={canvas} aria-hidden="true" />
    <div ref={copy} className="signin-copy">
      <h1 ref={title}>{LINE[act]}</h1>
      {way.href ? <a className="signin-go" href={way.href}><i><GoogleG /></i>{way.label}</a>
        : <button className="signin-go" type="button" onClick={onTest}>{way.label}</button>}
    </div>
    <button className="reach-back" type="button" aria-label={`Back to ${said}`} onClick={close}><Back /></button>
  </section>;
}
