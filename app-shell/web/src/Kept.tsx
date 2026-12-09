import type { JSX } from 'react';
import type { Track } from './api.js';
import { Dial } from './Connect.js';
import { ringOf } from './kept.js';

/*
 * What the agent keeps, as the dial the AI apps turn on (Connect.tsx; owner 12-09: not said in a sentence, a thing the
 * person turns and taps). The first tap lifts a tiffin to the middle, the second opens it.
 */
export function Kept({ tracks, onOpen }: { tracks: Track[]; onOpen: (t: Track) => void }): JSX.Element {
  const n = tracks.length;
  return <div className="mcp" aria-label="What I’m keeping">
    <Dial count={ringOf(n)}
      label={(i) => tracks[i % n]!.subject}
      item={(i) => { const t = tracks[i % n]!; return { id: t.id, on: false, hit: false, face: <span className="kept-face">{t.subject}</span> }; }}
      go={(i) => onOpen(tracks[i % n]!)} />
  </div>;
}
