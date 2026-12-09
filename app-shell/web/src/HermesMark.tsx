import type { JSX } from 'react';

/** Hermes Agent's own picture (public/hermes.png), black on white: it sits on a white tile in either look. */
export function HermesMark({ size = 56 }: { size?: number }): JSX.Element {
  return <img className="hermes-mark" src="/hermes.png" alt="Hermes" width={size} height={size} style={{ width: size, height: size }} />;
}
