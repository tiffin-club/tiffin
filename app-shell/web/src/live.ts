/*
 * Live (CONTEXT.md, src/page/live.ts), the app's half: a page says it moves with its API (the bridge's 'live', from
 * tiffin.live), and while it is the page on the stage, the app is seen and the person was here in the last IDLE_MS, the app
 * asks for its values and hands them to it. Owner 2026-12-21, no endless traffic ("무한 통신 … 사전 차단"):
 * - never faster than FLOOR_MS, whatever the server says; at the server's own `every` otherwise;
 * - nothing for a page off the stage, a hidden app, or a person who left it running and went away (a touch brings it back);
 * - after a failure twice as long each time, never sooner than the server says (`retry_after_s`), MOST_MS at most, and not again after GIVE_UP failures in a row;
 * - never again for a page that answers it is not live (NOT_LIVE, also the server's off switch).
 */
export const FLOOR_MS = 30_000, IDLE_MS = 10 * 60_000, MOST_MS = 5 * 60_000, GIVE_UP = 6;

type Answer = { status: number; body: unknown } | null;
export interface LiveDeps {
  ask: (id: string, key?: string) => Promise<Answer>;
  send: (id: string, set: unknown, at?: number) => void;
  now: () => number;
  later: (fn: () => void, ms: number) => number;
  cancel: (t: number) => void;
}
export interface Shown { id: string; key?: string }

export function liveLoop(d: LiveDeps): { want: (id: string) => void; show: (p: Shown | null) => void; touch: () => void } {
  const wanted = new Set<string>(), gone = new Set<string>();
  let shown: Shown | null = null, timer = 0, gen = 0, fails = 0, every = FLOOR_MS, touched = d.now();
  const stop = (): void => { if (timer) d.cancel(timer); timer = 0; };
  const due = (): boolean => !!shown && wanted.has(shown.id) && d.now() - touched < IDLE_MS;
  const schedule = (ms: number): void => { stop(); const g = gen; timer = d.later(() => { timer = 0; void tick(g); }, ms); };
  async function tick(g: number): Promise<void> {
    if (g !== gen || !due()) return;
    const id = shown!.id;
    const r = await d.ask(id, shown!.key).catch(() => null);
    if (g !== gen) return;
    if (r?.status === 200) {
      const b = (r.body ?? {}) as { set?: unknown; every?: unknown; at?: unknown };
      fails = 0;
      every = Math.max(FLOOR_MS, typeof b.every === 'number' && Number.isFinite(b.every) ? b.every * 1000 : FLOOR_MS);
      d.send(id, b.set ?? {}, typeof b.at === 'number' ? b.at : undefined);
      schedule(every);
      return;
    }
    if (r?.status === 404) { wanted.delete(id); gone.add(id); return; }
    if (++fails >= GIVE_UP) { wanted.delete(id); return; }
    const after = Number((r?.body as { retry_after_s?: unknown } | null | undefined)?.retry_after_s) || 0;
    schedule(Math.min(MOST_MS, Math.max(after * 1000, every * 2 ** fails)));
  }
  return {
    want(id) {
      if (gone.has(id) || wanted.has(id)) return;
      wanted.add(id);
      if (shown?.id === id) { touched = d.now(); schedule(0); }
    },
    show(p) {
      if (p && shown && p.id === shown.id && p.key === shown.key && timer) return;
      gen++; stop(); fails = 0; every = FLOOR_MS; shown = p;
      if (p && wanted.has(p.id)) { touched = d.now(); schedule(0); }
    },
    touch() {
      const resting = d.now() - touched >= IDLE_MS;
      touched = d.now();
      if (resting && due() && !timer) { gen++; schedule(0); }
    },
  };
}
