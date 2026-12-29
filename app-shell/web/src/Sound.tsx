import { useRef, type JSX } from 'react';
import { Heard } from './icons.js';
import { mute, useHeard } from './sound/heard.js';

/** The app's one switch for what works sound like, wherever a work that has something to be heard is on the screen: off here is off everywhere, and stays so. */
export function Sound({ className, on: shown }: { className: string; on?: boolean }): JSX.Element | null {
  const is = useHeard(), was = useRef(is);
  if (!is) return null;
  // As it stood when the press began: the press is itself the touch that lets works sound, and must not turn that off again.
  const hold = (): void => { was.current = is; };
  return <button className={`${className} sound tap`} type="button" aria-label="Sound" aria-pressed={is === 'on'} data-on={shown ? '' : undefined} onPointerDown={hold} onKeyDown={hold}
    onClick={(e) => { e.stopPropagation(); mute((e.detail ? was.current : is) === 'on'); }}><i><Heard on={is === 'on'} /></i></button>;
}
