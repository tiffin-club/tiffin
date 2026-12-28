/** What a screen covers whole is not drawn under it either (signin.css, data-covered): a work rests there, and goes on where it was once it is seen again. The answer lifts it. */
export function cover(after: number): () => void {
  const t = setTimeout(() => document.body.toggleAttribute('data-covered', true), after);
  return () => { clearTimeout(t); document.body.removeAttribute('data-covered'); };
}
