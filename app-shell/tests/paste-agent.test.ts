import { parseHTML } from 'linkedom';
import { act, createElement, type ReactNode } from 'react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/*
 * Paste to any agent (web/src/PasteAgent.tsx), the one component of Profile > AI apps and of Connect your agents. A tap,
 * and only a tap, makes a code; the line stands on screen whole; what it runs is let go when it is out of sight.
 */
const CODE = 'tf_pair_' + 'a'.repeat(43), LINE = `Read https://staging.tiffin.club/mcp/skill first, connect.\nPairing code: ${CODE}`;
// The tests are typed without a browser's own types: what is used of an element.
interface El { querySelector(q: string): (El & { textContent: string | null; click(): void }) | null }
type Props = { on?: boolean; onPaired?: () => void; children?: ReactNode };
let root: Root, box: El, PasteAgent: (p: Props) => null, calls: string[], waiting: boolean, answer: () => Promise<Response>;
const made = (): number => calls.filter((c) => c === 'POST').length, asked = (): number => calls.filter((c) => c === 'GET').length;
const show = (p: Props = {}): Promise<void> => act(async () => root.render(createElement(PasteAgent, p, createElement('i', { id: 'dial' }))));
const tap = (): Promise<void> => act(async () => { box.querySelector('.pair')!.click(); await vi.advanceTimersByTimeAsync(0); });
const pass = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const line = (): string | undefined => box.querySelector('.pair-line')?.textContent ?? undefined, status = (): string => box.querySelector('[role=status]')!.textContent!;

beforeEach(async () => {
  vi.useFakeTimers();
  const { window, document } = parseHTML('<!doctype html><html><body><div id="r"></div></body></html>');
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  // The timers are the test's own, wherever the component reaches for them.
  const w = new Proxy(window, { get: (t, k) => (/^(set|clear)(Timeout|Interval)$/.test(String(k)) ? Reflect.get(globalThis, k) : Reflect.get(t, k)) });
  vi.stubGlobal('window', w); vi.stubGlobal('document', document); vi.stubGlobal('HTMLElement', window.HTMLElement); vi.stubGlobal('HTMLIFrameElement', class {});
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // A browser that refuses the copy: the line on screen is all an agent has.
  vi.stubGlobal('navigator', { userAgent: 'test', clipboard: { writeText: async () => { throw new Error('refused'); } } });
  calls = []; waiting = true; answer = async () => Response.json({ code: CODE, expires_at: 0, prompt: LINE });
  vi.stubGlobal('fetch', vi.fn(async (path: string, o?: RequestInit) => {
    if (path !== '/api/connectors/pair') throw new Error('not expected: ' + path);
    calls.push(o?.method ?? 'GET');
    return o?.method === 'POST' ? answer() : Response.json({ waits: waiting });
  }));
  PasteAgent = ((await import(/* @vite-ignore */ new URL('../web/src/PasteAgent.tsx', import.meta.url).href)) as { PasteAgent: typeof PasteAgent }).PasteAgent;
  const { createRoot } = await import('react-dom/client');
  const r = document.getElementById('r')!; box = r as unknown as El; root = createRoot(r as never);
});
afterEach(async () => { await act(async () => root.unmount()); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('paste to any agent', () => {
  it('makes no code by being shown: one tap makes one, and another tap copies the same', async () => {
    await show(); await pass(20_000);
    expect(calls).toEqual([]);
    expect(box.querySelector('.pair-name')!.textContent).toBe('Paste to any agentAdd · Edit · Comment');
    await tap(); await tap();
    expect(made()).toBe(1);
  });
  it('shows the whole line where the copy is refused, in the place of what stood under it, and counts its five minutes down', async () => {
    await show(); expect(box.querySelector('#dial')).not.toBeNull();
    await tap();
    expect(line()).toBe(LINE); expect(status()).toBe('Not copied');
    expect(box.querySelector('#dial')).toBeNull();
    expect(box.querySelector('time')!.textContent).toBe('5:00');
    await pass(61_000); expect(box.querySelector('time')!.textContent).toBe('3:59');
  });
  it('once an agent has taken it, says so, tells its place once, and makes a new one at the next tap', async () => {
    const onPaired = vi.fn();
    await show({ onPaired }); await tap();
    await pass(4000); expect(line()).toBe(LINE); expect(onPaired).not.toHaveBeenCalled();
    waiting = false; await pass(4000);
    expect(line()).toBeUndefined(); expect(box.querySelector('#dial')).not.toBeNull();
    expect(onPaired).toHaveBeenCalledTimes(1); expect(status()).toBe('Connected');
    const n = asked(); await pass(20_000); expect(asked()).toBe(n); expect(status()).toBe('Connected');
    waiting = true; await tap(); expect(made()).toBe(2); expect(line()).toBe(LINE);
  });
  it('out of time it goes, and is not said to be taken', async () => {
    const onPaired = vi.fn();
    await show({ onPaired }); await tap(); await pass(299_000); waiting = false;
    // The phone slept through the end: the server's "no longer waits" is about the time, not an agent.
    vi.setSystemTime(Date.now() + 60_000); await pass(8000);
    expect(line()).toBeUndefined(); expect(onPaired).not.toHaveBeenCalled(); expect(status()).toBe('');
  });
  it('folded away it lets go of the code and of every timer, though it stays mounted', async () => {
    await show({ on: true }); await tap(); expect(vi.getTimerCount()).toBeGreaterThan(0);
    await show({ on: false });
    expect(line()).toBeUndefined(); expect(vi.getTimerCount()).toBe(0);
    const n = calls.length; await pass(20_000); expect(calls.length).toBe(n);
    await show({ on: true }); expect(line()).toBeUndefined(); expect(status()).toBe('');
  });
  it('a code that comes back after it was folded is not shown', async () => {
    let come = (_: Response): void => undefined;
    answer = () => new Promise((r) => { come = r; });
    await show({ on: true }); await tap(); await show({ on: false });
    await act(async () => { come(Response.json({ prompt: LINE })); await vi.advanceTimersByTimeAsync(0); });
    expect(line()).toBeUndefined(); expect(vi.getTimerCount()).toBe(0);
  });
  it('a code refused, as when the sign-in has run out, shows no line and runs nothing', async () => {
    answer = async () => Response.json({ error: 'SIGN_IN' }, { status: 401 });
    await show(); await tap();
    expect(line()).toBeUndefined(); expect(status()).toBe('Not copied');
    await pass(20_000); expect(calls).toEqual(['POST']);
  });
  it('taken off the screen, it leaves no timer', async () => {
    await show(); await tap(); await act(async () => root.unmount());
    expect(vi.getTimerCount()).toBe(0);
  });
});
