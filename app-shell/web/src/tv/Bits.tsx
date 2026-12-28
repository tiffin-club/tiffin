import type { JSX, ReactNode } from 'react';

/** A remote button drawn as a key cap in the hints under the stage, the shelf and the gate. */
export function Kbd({ children, wide }: { children: ReactNode; wide?: boolean }): JSX.Element {
  return <kbd className="tv-kbd" data-wide={wide ? '' : undefined}>{children}</kbd>;
}

/** The small line over a heading: a warm dot and the TV's name. */
export function Kicker({ children }: { children: ReactNode }): JSX.Element {
  return <div className="tv-kicker"><i aria-hidden="true" />{children}</div>;
}

/** The microphone, drawn: an emoji would come out as a box on a set without one, and the pill must always read. */
export function MicIcon({ size = 28 }: { size?: number }): JSX.Element {
  return (
    <svg className="tv-mic-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2.5" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0" />
      <path d="M12 17.5V21" />
      <path d="M8.5 21h7" />
    </svg>
  );
}

/** The remote's ⏯, drawn for the same reason. */
export function PlayPauseIcon({ size = 22 }: { size?: number }): JSX.Element {
  return (
    <svg className="tv-pp-icon" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M4 5.5v13l9-6.5z" />
      <rect x="15" y="5.5" width="2.6" height="13" rx="1" />
      <rect x="19" y="5.5" width="2.6" height="13" rx="1" />
    </svg>
  );
}
