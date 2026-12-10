import type { JSX } from 'react';

/**
 * The stamps the agent can put on a line, drawn in the one hand the app's icons share (icons.tsx: 24 grid, 1.7 stroke,
 * round ends, the colour of the text it sits on). A soft fill of the same colour gives each its body; none is a face
 * from a phone's emoji set. Warm ones, for a feeling the agent means; it uses one rarely.
 */
export const STAMPS = ['smile', 'grin', 'love', 'wink', 'wow', 'relief', 'thumbs', 'heart', 'spark'] as const;
export type StampId = (typeof STAMPS)[number];

const FACE = 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z';
const SMILE = 'M8.6 13.6c1 1.6 2.1 2.3 3.4 2.3s2.4-.7 3.4-2.3';
const BODY: Record<StampId, { fill: string; line: string }> = {
  smile: { fill: FACE, line: 'M9 9.8h.01M15 9.8h.01' + SMILE },
  grin: { fill: FACE, line: 'M7.8 10.6q1.2-1.6 2.4 0M13.8 10.6q1.2-1.6 2.4 0M7.7 13.2h8.6a4.3 4.3 0 0 1-8.6 0z' },
  love: { fill: FACE, line: 'M9 11.4s-1.9-1.1-1.9-2.5a1 1 0 0 1 1.9-.5 1 1 0 0 1 1.9.5c0 1.4-1.9 2.5-1.9 2.5zM15 11.4s-1.9-1.1-1.9-2.5a1 1 0 0 1 1.9-.5 1 1 0 0 1 1.9.5c0 1.4-1.9 2.5-1.9 2.5zM9.2 14c.8 1.3 1.7 1.9 2.8 1.9s2-.6 2.8-1.9' },
  wink: { fill: FACE, line: 'M9 9.8h.01M13.8 9.9h2.4M8.6 13.6c1 1.6 2.1 2.3 3.4 2.3s2.4-.7 3.4-2.3' },
  wow: { fill: FACE, line: 'M9 9.6h.01M15 9.6h.01M12 13.6a1.7 2 0 1 0 0 4a1.7 2 0 0 0 0-4z' },
  relief: { fill: FACE, line: 'M7.8 10.2q1.2 1.3 2.4 0M13.8 10.2q1.2 1.3 2.4 0M9.4 14.4q2.6 2 5.2 0' },
  thumbs: { fill: 'M7 11l3.4-6.2a1.8 1.8 0 0 1 3.3 1.5L13 9.5h5.1a2 2 0 0 1 2 2.4l-1.1 5.6a2 2 0 0 1-2 1.6H7z', line: 'M3.8 11H7v8H3.8z' },
  heart: { fill: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', line: '' },
  spark: { fill: 'M12 3c.6 4.6 2.4 6.4 9 9-6.6 2.6-8.4 4.4-9 9-.6-4.6-2.4-6.4-9-9 6.6-2.6 8.4-4.4 9-9z', line: '' },
};

export function Stamp({ id, size = 22 }: { id: StampId; size?: number }): JSX.Element {
  const b = BODY[id];
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" data-stamp={id}>
    <path d={b.fill} fill="currentColor" fillOpacity={0.16} />
    <path d={b.fill} />
    {b.line && <path d={b.line} />}
  </svg>;
}
