// How far the lean-in presses the app down, and how: the scene moves down by the push and shrinks by as much, so its
// bottom stays on the screen's edge. A bare move cut the last PEEK_PUSH px (a bottom bar, a page's foot) for the lean-in.
export const PEEK_PUSH = 40;

export function peekPush(height: number): string {
  // Rounded down, so that the bottom can only fall short of the edge, never pass it.
  const s = height > PEEK_PUSH ? Math.floor((1 - PEEK_PUSH / height) * 1e4) / 1e4 : 1;
  return `translateY(${PEEK_PUSH}px) scale(${s})`;
}
