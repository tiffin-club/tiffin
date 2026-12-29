import { useRef, type JSX, type ReactNode } from 'react';

/**
 * What is drawn on a face of the box that is turned away: it stands as it was last drawn, and is drawn again only as one of `of` is another, or it comes
 * into sight. The whole app is drawn at each press, and a place of a hundred works that nobody sees is most of it.
 */
export function Rests({ on, of, children }: { /** It is in sight, or on its way there or out. */ on: boolean; of: readonly unknown[]; children: ReactNode }): JSX.Element {
  const was = useRef<{ on: boolean; of: readonly unknown[]; node: ReactNode } | null>(null), w = was.current;
  // Drawn once more as it leaves: what it holds hears that it is out of sight.
  if (!w || on || w.on || w.of.length !== of.length || w.of.some((x, i) => x !== of[i])) was.current = { on, of, node: children };
  return <>{was.current!.node}</>;
}
