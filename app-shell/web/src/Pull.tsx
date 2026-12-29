import { forwardRef, useEffect, useImperativeHandle, useRef, type JSX } from 'react';
import { Brolly } from './Brolly.js';
import { listOn, pulls } from './pull.js';

/** What opens over a list pulled down (pull.ts), on the face that holds it. */
export const Pull = forwardRef<{ renew: () => boolean }, { /** The scroller, in this face (`listOn`). */ of: readonly string[]; onAgain: () => Promise<unknown> }>(function Pull({ of, onAgain }, ref): JSX.Element {
  const mark = useRef<HTMLElement>(null), again = useRef(onAgain), way = useRef<ReturnType<typeof pulls> | null>(null); again.current = onAgain;
  useImperativeHandle(ref, () => ({ renew: () => way.current?.renew() ?? false }), []);
  useEffect(() => { const face = mark.current!.parentElement!, p = pulls(face, mark.current!, () => listOn(face, of), () => again.current()); way.current = p; return p.off; }, [of]);
  return <i className="pull" ref={mark} aria-hidden="true"><Brolly /></i>;
});
