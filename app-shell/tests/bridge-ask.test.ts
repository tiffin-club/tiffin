import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

/*
 * tiffin.ask(words, {label}) in the bridge (src/play/bridge.client.js): a button in a page proposes words for the person to
 * send to their own AI, in a tap while they play the page; the page never sends by itself. The app still decides (PageAsk.tsx).
 */
const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const ask = src.slice(src.indexOf('var ASK_MOST'), src.indexOf('// Devices: what a frame with no origin'));

function run(opts: { focused?: boolean; activation?: boolean | undefined } = {}) {
  const said: { op: string; body: unknown }[] = [], listeners: Record<string, (e: { isTrusted?: boolean }) => void> = {};
  let now = 1000;
  const win: Record<string, unknown> = {
    ADD: { call: (_w: unknown, k: string, f: (e: { isTrusted?: boolean }) => void) => { listeners[k] = f; } },
    window: {}, performance: { now: () => now },
    navigator: opts.activation === undefined ? {} : { userActivation: { isActive: opts.activation } },
    focused: opts.focused ?? true,
    failed: (code: string, message?: string) => Object.assign(new Error(message || code), { code }),
    ask: (op: string, body: unknown) => { said.push({ op, body }); return Promise.resolve({ ask: { id: 'ak_000000000001' } }); },
  };
  win.window = win;
  runInNewContext(`${ask}\nwindow.tiffinAsk = pageAsk;`, win);
  const call = win.tiffinAsk as (words: unknown, opts?: unknown) => Promise<unknown>;
  return { said, call, at: (t: number) => { now = t; }, gesture: (k = 'pointerdown') => listeners[k]!({ isTrusted: true }), now: () => now };
}

describe('tiffin.ask in the bridge', () => {
  it('refuses no words, or more than are read at a glance, before the app is told', async () => {
    const r = run({ activation: true });
    for (const words of [undefined, null, 7, '', '   \n ', 'x'.repeat(301)]) await expect(r.call(words)).rejects.toMatchObject({ code: 'BAD_WORDS' });
    expect(r.said).toEqual([]);
  });
  it('is asked only while the person plays the page, and in a tap by them', async () => {
    await expect(run({ focused: false, activation: true }).call('Angle A')).rejects.toMatchObject({ code: 'OFF_STAGE' });
    const r = run({ focused: true, activation: false });
    await expect(r.call('Angle A')).rejects.toMatchObject({ code: 'NO_GESTURE' });
    expect(r.said).toEqual([]);
    r.gesture(); // a trusted press, inside the last 1500 ms
    await expect(r.call('  Angle   A\nlike this ', { label: '  Angle   A ' })).resolves.toEqual({ ask: { id: 'ak_000000000001' } });
    expect(r.said).toEqual([{ op: 'ask', body: { words: 'Angle A like this', label: 'Angle A' } }]);
    r.at(r.now() + 1501);
    await expect(r.call('Angle B')).rejects.toMatchObject({ code: 'NO_GESTURE' });
    r.gesture('click'); // a click is a tap too
    await expect(r.call('Angle B', { label: 'x'.repeat(200) })).resolves.toBeTruthy();
    expect((r.said[1]!.body as { label: string }).label.length).toBe(60);
  });
  it('takes the browser’s own word for a recent tap where it has one', async () => {
    const r = run({ activation: true });
    await expect(r.call('Angle A')).resolves.toBeTruthy();
    expect(r.said).toMatchObject([{ op: 'ask', body: { words: 'Angle A' } }]);
  });
  it('is the ask the worker serves, and never posts itself', async () => {
    const { BRIDGE_CLIENT } = await import('../src/play/bridge.gen.js');
    expect(BRIDGE_CLIENT).toContain('userActivation');
    expect(BRIDGE_CLIENT).toContain('NO_GESTURE');
    expect(BRIDGE_CLIENT).toContain('BAD_WORDS');
    expect(BRIDGE_CLIENT).toMatch(/ask:[A-Za-z$_]+/);
    expect(ask).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon/);
  });
});

describe('how long an ask waits', () => {
  const calls = src.slice(src.indexOf('var asked = {}'), src.indexOf('// tiffin.ask(words, {label})'));
  const at = src.indexOf('var d = e.data;\n    if (e.source !== parent || !d || d.tiffin !== "answer"'), heard = src.slice(src.lastIndexOf('ADD.call(', at), src.indexOf('// Tone:', at));
  function live() {
    const said: { n: number }[] = [], parent = {}; let hear: (e: { source: unknown; data: unknown }) => void = () => undefined;
    const win: Record<string, unknown> = { ADD: { call: (_w: unknown, _k: string, f: typeof hear) => { hear = f; } }, parent, setTimeout, clearTimeout, say: (m: { n: number }) => said.push(m) };
    win.window = win; runInNewContext(`${calls}\n${heard}\nwindow.asks = ask;`, win);
    return { ask: win.asks as (op: string, body: unknown) => Promise<unknown>, answer: (m: object) => hear({ source: parent, data: { tiffin: 'answer', n: said.at(-1)!.n, ...m } }) };
  }
  it('is as long as the person reads: once the sheet is up, a Send 15 seconds later is heard', async () => {
    vi.useFakeTimers();
    try {
      const w = live(), sent = w.ask('ask', { words: 'Next' });
      vi.advanceTimersByTime(300); w.answer({ held: true }); vi.advanceTimersByTime(15_000);
      w.answer({ ok: true, body: { ask: { id: 'ak_1' } } }); await expect(sent).resolves.toEqual({ ask: { id: 'ak_1' } });
      const no = w.ask('ask', { words: 'Next' }); w.answer({ held: true }); vi.advanceTimersByTime(60_000); w.answer({ ok: false, body: { error: 'CANCELLED' } }); await expect(no).rejects.toMatchObject({ code: 'CANCELLED' });
    } finally { vi.useRealTimers(); }
  });
  it('is 8 seconds where no sheet came up', async () => {
    vi.useFakeTimers();
    try { const w = live(), none = w.ask('ask', { words: 'Next' }); vi.advanceTimersByTime(8000); await expect(none).rejects.toMatchObject({ code: 'TIMEOUT' }); } finally { vi.useRealTimers(); }
  });
});
