import { useEffect, useRef, type JSX, type ReactNode } from 'react';
import { BOX, NAME } from './name.js';
import './signin.css';
import './room.css';

/*
 * What follows the sign-in stands where it stood: the same floor, the same ring, a line and one thing to do. The ring says how
 * it is. Made, it is open to them; as lines, something is waited for: an answer, or an agent. When that comes, the lines are
 * made one after another, and the way goes on. The words do not wait for the ring, which is code of its own (ring.ts).
 */
/** How long the ring takes to be made, before what comes next takes its place (ms); with less motion it is made at once. */
export const making = (): number => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1500);

export function Room({ title, made, end, children }: { title: string; made: boolean; /** At the top right: a way out, or their own page. */ end?: ReactNode; children: ReactNode }): JSX.Element {
  const page = useRef<HTMLElement>(null), canvas = useRef<HTMLCanvasElement>(null), name = useRef<SVGSVGElement>(null), copy = useRef<HTMLDivElement>(null), line = useRef<HTMLHeadingElement>(null);
  const is = useRef(made); is.current = made;
  useEffect(() => {
    let live = true, stop = (): void => undefined;
    document.body.toggleAttribute('data-signin', true);
    page.current?.focus({ preventScroll: true });
    void import('./ring.js').then(({ ring }) => {
      if (!live) return;
      stop = ring({ page: page.current!, canvas: canvas.current!, name: name.current!, copy: copy.current!, title: line.current! }, {
        whole: true, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, made: () => is.current,
        onReady: () => { page.current?.toggleAttribute('data-ring', true); }, onCue: () => undefined,
      }).stop;
    }, () => undefined);
    return () => { live = false; stop(); document.body.removeAttribute('data-signin'); };
  }, []);
  return <section ref={page} className="signin room" aria-label={title} tabIndex={-1}>
    <canvas ref={canvas} aria-hidden="true" />
    <svg ref={name} className="signin-name" width={BOX.w} height={BOX.h} viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} fill="currentColor" role="img" aria-label="tiffin"><path d={NAME} /></svg>
    <div ref={copy} className="signin-copy"><h1 ref={line}>{title}</h1>{children}</div>
    {end && <div className="signin-end">{end}</div>}
  </section>;
}
