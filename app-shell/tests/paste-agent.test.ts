import { parseHTML } from 'linkedom';
import { act, createElement, type ReactNode } from 'react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The cloth itself is drawn in a browser (tests/paste-agent.e2e.mjs): here it is a place to write on, up at once.
vi.mock('../web/src/cloth.js', () => {
  let inner: unknown = null; const doc = (): { createElement(t: string): unknown; body: { append(e: unknown): void } } => (globalThis as unknown as { document: never }).document;
  return { clothLit: () => undefined, cloth: () => ({ get inner() { if (!inner || (inner as { ownerDocument: unknown }).ownerDocument !== doc()) { inner = doc().createElement('div'); doc().body.append(inner); } return inner; },
    take: (_: unknown, done?: () => void) => done?.(), fit: () => undefined, dye: () => undefined, drop: (_: unknown, __: number, done?: () => void) => done?.() }) };
});

/*
 * Paste to any agent (web/src/PasteAgent.tsx), the one component of Profile > AI apps and of Connect your agents. A tap,
 * and only a tap, makes a code; the line stands on the cloth whole; what it runs is let go when it is out of sight.
 */
const CODE = 'K7QM-3XWD-9FTR', LINE = `Read https://staging.tiffin.club/mcp/skill first, connect.\nPairing code: ${CODE}`;
// The tests are typed without a browser's own types: what is used of an element.
interface El { querySelector(q: string): (El & { textContent: string | null; click(): void }) | null }
type Props = { on?: boolean; onPaired?: () => void; children?: ReactNode };
let root: Root, box: El, PasteAgent: (p: Props) => null, calls: string[], waiting: boolean, answer: () => Promise<Response>;
const made = (): number => calls.filter((c) => c === 'POST').length, asked = (): number => calls.filter((c) => c === 'GET').length;
const show = (p: Props = {}): Promise<void> => act(async () => root.render(createElement(PasteAgent, p, createElement('i', { id: 'dial' }))));
const tap = (): Promise<void> => act(async () => { box.querySelector('.pair')!.click(); await vi.advanceTimersByTimeAsync(0); });
const pass = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const page = (): El => (globalThis as unknown as { document: El }).document;
const line = (): string | undefined => page().querySelector('.cl-line')?.textContent ?? undefined;
const says = (): string => page().querySelector('.cl-paste [role=status]')!.textContent!, status = (): string => box.querySelector('[role=status]')!.textContent!;

// Each on another day: a line is kept while it lives.
let day = 0;
beforeEach(async () => {
  vi.useFakeTimers(); vi.setSystemTime(Date.now() + ++day * 86_400_000);
  const { window, document } = parseHTML('<!doctype html><html><body><div id="r"></div></body></html>');
  Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
  Object.assign(window, { history: { state: null, pushState() {}, replaceState() {}, go() {} } }); vi.stubGlobal('history', (window as unknown as { history: unknown }).history); vi.stubGlobal('addEventListener', () => undefined); vi.stubGlobal('removeEventListener', () => undefined); vi.stubGlobal('innerHeight', 844);
  // The timers are the test's own, wherever the component reaches for them.
  const w = new Proxy(window, { get: (t, k) => (/^(set|clear)(Timeout|Interval)$/.test(String(k)) ? Reflect.get(globalThis, k) : Reflect.get(t, k)) });
  vi.stubGlobal('window', w); vi.stubGlobal('document', document); vi.stubGlobal('HTMLElement', window.HTMLElement); vi.stubGlobal('HTMLIFrameElement', class {});
  vi.stubGlobal('requestAnimationFrame', () => 0); vi.stubGlobal('cancelAnimationFrame', () => undefined); vi.stubGlobal('innerHeight', 844); vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  // A browser that refuses the copy: the line on screen is all an agent has.
  vi.stubGlobal('navigator', { userAgent: 'test', clipboard: { writeText: async () => { throw new Error('refused'); } } });
  calls = []; waiting = true; answer = async () => Response.json({ code: CODE, expires_at: 0, prompt: LINE });
  vi.stubGlobal('fetch', vi.fn(async (path: string, o?: RequestInit) => {
    if (path !== '/api/connectors/pair') throw new Error('not expected: ' + path);
    calls.push(o?.method ?? 'GET');
    return o?.method === 'POST' ? answer() : Response.json({ waits: waiting, ...(waiting ? {} : { by: 'Pickle' }) });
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
  it('shows the whole line where the copy is refused, says so on its button for a moment, and counts its five minutes down', async () => {
    await show(); await tap();
    expect(line()).toBe(LINE); expect(says()).toBe('Not copied'); expect(box.querySelector('#dial')).not.toBeNull();
    await pass(3000); expect(says()).toBe(''); expect(page().querySelector('time')!.textContent).toBe('4:57');
    await pass(58_000); expect(page().querySelector('time')!.textContent).toBe('3:59');
  });
  it('goes to the AI that is pressed: the line is copied, the place to paste it stands there, and then that AI opens in a tab of its own', async () => {
    const copies: string[] = [], opened: string[] = []; vi.stubGlobal('navigator', { userAgent: 'test', clipboard: { writeText: async (t: string) => { copies.push(t); } } });
    (globalThis as unknown as { window: { open: unknown } }).window.open = (to: string) => { opened.push(to); return {}; };
    await show(); await tap(); const title = (): string => page().querySelector('.cl-paste h2')!.textContent!; expect(title()).toBe('Paste to any agent');
    await act(async () => { page().querySelector('[data-goes=codex]')!.click(); await vi.advanceTimersByTimeAsync(0); });
    expect([title(), opened, copies]).toEqual(['Paste it in Codex', [], [LINE, LINE]]); expect(page().querySelector('.cl-typed')!.textContent).toBe(LINE);
    await pass(819); expect(opened).toEqual([]); await pass(1); expect(opened).toEqual(['https://chatgpt.com/codex']); expect(made()).toBe(1);
    // Its own button only goes, at once; Back is the choice again, and what was on its way goes no more.
    await act(async () => { page().querySelector('.cl-goes')!.click(); }); expect(opened).toHaveLength(2);
    await act(async () => { page().querySelector('.cl-back')!.click(); }); expect(title()).toBe('Paste to any agent');
    await act(async () => { page().querySelector('[data-goes=grok]')!.click(); await vi.advanceTimersByTimeAsync(500); page().querySelector('.cl-back')!.click(); }); await pass(3000); expect(opened).toHaveLength(2);
  });
  it('where the copy is refused at a face, no place is shown and nothing opens: the line is there to be chosen by hand', async () => {
    const opened: string[] = []; (globalThis as unknown as { window: { open: unknown } }).window.open = (to: string) => { opened.push(to); return {}; };
    await show(); await tap(); await act(async () => { page().querySelector('[data-goes=claude]')!.click(); await vi.advanceTimersByTimeAsync(0); }); await pass(2000);
    expect([page().querySelector('.cl-paste h2')!.textContent, opened, line()]).toEqual(['Paste to any agent', [], LINE]);
  });
  it('closed and opened again it is the same line: a new code would end the one already pasted', async () => {
    await show(); await tap();
    await act(async () => { page().querySelector('.cl-back')!.click(); }); expect(line()).toBeUndefined();
    await tap(); expect(line()).toBe(LINE); expect(made()).toBe(1);
  });
  it('once an agent has taken it, says so, tells its place once, goes by itself, and makes a new one at the next tap', async () => {
    const onPaired = vi.fn();
    await show({ onPaired }); await tap();
    await pass(4000); expect(line()).toBe(LINE); expect(onPaired).not.toHaveBeenCalled();
    waiting = false; await pass(4000);
    expect(onPaired).toHaveBeenCalledTimes(1); expect(says()).toBe('Pickle is here');
    await pass(1700); expect(line()).toBeUndefined();
    const n = asked(); await pass(20_000); expect(asked()).toBe(n);
    waiting = true; await tap(); expect(made()).toBe(2); expect(line()).toBe(LINE);
  });
  it('out of time it offers a new one, and is not said to be taken', async () => {
    const onPaired = vi.fn();
    await show({ onPaired }); await tap(); await pass(299_000); waiting = false;
    // The phone slept through the end: the server's "no longer waits" is about the time, not an agent.
    vi.setSystemTime(Date.now() + 60_000); await pass(8000);
    expect(onPaired).not.toHaveBeenCalled(); expect(says()).toBe('Expired');
    waiting = true; await act(async () => { page().querySelector('.cl-copy')!.click(); await vi.advanceTimersByTimeAsync(0); });
    expect(made()).toBe(2); await pass(3000); expect(page().querySelector('time')!.textContent).toBe('4:57');
  });
  it('folded away it goes and lets go of every timer, though it stays mounted', async () => {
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
