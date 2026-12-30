const AGAIN = [800, 2400, 6000];
/** Asks until it has an answer: a little later each time, and then as the phone is on the net again or the app is looked at. Null is no answer. Ends with what it returns. */
export function keepAsking<T>(ask: () => Promise<T | null>, got: (r: T) => void, none?: () => void): () => void {
  let live = true, n = 0, busy = false, t: ReturnType<typeof setTimeout> | undefined;
  const go = (): void => {
    if (!live || busy) return; busy = true; clearTimeout(t);
    void ask().catch(() => null).then((r) => { busy = false; if (!live) return; if (r !== null) { off(); got(r); return; } none?.(); const ms = AGAIN[n++]; if (ms) t = setTimeout(go, ms); });
  };
  const back = (): void => { if (document.visibilityState === 'visible') go(); }, off = (): void => { live = false; clearTimeout(t); removeEventListener('online', back); document.removeEventListener('visibilitychange', back); };
  addEventListener('online', back); document.addEventListener('visibilitychange', back); go();
  return off;
}
