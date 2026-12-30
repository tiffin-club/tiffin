/*
 * What a person came for comes first: the work that plays. What nobody sees yet (the pictures in a drawer that is shut) waits until it plays and the
 * phone has a moment, so that neither its net nor its hands are taken from it.
 */
/** How often it is looked for, how long after it plays the rest may come, and how long is waited for one that never does, ms. */
const LOOKS = 300, AFTER = 900, MOST = 8000;

/** Calls a moment after a work plays on the screen, or once none has for as long as anyone waits. Ends with what it returns. */
export function afterFirst(go: () => void, /** Whether one plays. */ on: () => boolean, now: () => number = () => performance.now()): () => void {
  const until = now() + MOST; let t: ReturnType<typeof setTimeout>;
  const look = (): void => { t = on() || now() >= until ? setTimeout(go, AFTER) : setTimeout(look, LOOKS); };
  t = setTimeout(look, LOOKS);
  return () => clearTimeout(t);
}

/** What a first screen is made of, asked for ahead of whoever needs it. It is given once: whoever comes after asks anew. */
export function ahead<T>(ask: () => T): { start: () => void; take: () => T | null } {
  let had: T | null = null;
  return { start: () => { had ??= ask(); }, take: () => { const was = had; had = null; return was; } };
}
