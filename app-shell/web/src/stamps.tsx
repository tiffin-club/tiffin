import type { JSX } from 'react';

/**
 * The stamps the agent can put on a line, drawn in the one hand the app's icons share (icons.tsx: 24 grid, 1.7 stroke,
 * round ends, the colour of the text it sits on). A soft fill of the same colour gives each its body; none is a face
 * from a phone's emoji set. Few on purpose: it uses one rarely.
 */
export const STAMPS = ['umbrella', 'check', 'spark', 'bookmark', 'heart', 'eyes', 'hmm', 'smile'] as const;
export type StampId = (typeof STAMPS)[number];

const BODY: Record<StampId, { fill: string; line: string }> = {
  umbrella: { fill: 'M3 12a9 9 0 0 1 18 0a3 3 0 0 0-6 0a3 3 0 0 0-6 0a3 3 0 0 0-6 0z', line: 'M12 3V2M12 12v6a2 2 0 0 1-4 0' },
  check: { fill: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z', line: 'M8 12.4l2.7 2.7L16 9.6' },
  spark: { fill: 'M12 3c.6 4.6 2.4 6.4 9 9-6.6 2.6-8.4 4.4-9 9-.6-4.6-2.4-6.4-9-9 6.6-2.6 8.4-4.4 9-9z', line: '' },
  bookmark: { fill: 'M7 4h10v16l-5-3.5L7 20z', line: '' },
  heart: { fill: 'M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z', line: '' },
  eyes: { fill: 'M2.5 12s3.4-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.4 5.5-9.5 5.5S2.5 12 2.5 12z', line: 'M12 9.6a2.4 2.4 0 1 0 0 4.8a2.4 2.4 0 0 0 0-4.8z' },
  hmm: { fill: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z', line: 'M9.6 9.8a2.4 2.4 0 1 1 3.4 2.2c-.7.4-1 .8-1 1.6M12 16.4h.01' },
  smile: { fill: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17z', line: 'M9 9.8h.01M15 9.8h.01M8.6 13.6c1 1.6 2.1 2.3 3.4 2.3s2.4-.7 3.4-2.3' },
};

export function Stamp({ id, size = 22 }: { id: StampId; size?: number }): JSX.Element {
  const b = BODY[id];
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" data-stamp={id}>
    <path d={b.fill} fill="currentColor" fillOpacity={0.16} />
    <path d={b.fill} />
    {b.line && <path d={b.line} />}
  </svg>;
}
