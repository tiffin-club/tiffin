import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

/*
 * 12-20, measured on staging in a link's landing (Chromium, 390x844): an <a href> tap opened at once, but a page's
 * window.open(...) did nothing, and location.href = ... left the frame blank, the work gone. Both now leave through the
 * app as a tapped link does: {tiffin:'open', url}. Only https; never a window back.
 */
const src = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
const leave = src.slice(src.indexOf('window.open = function'), src.indexOf('// Can anything under t scroll'));

function run(opts: { navigation?: boolean } = {}) {
  const said: unknown[] = [];
  let navigate: ((e: unknown) => void) | null = null;
  const win: Record<string, unknown> = {
    location: { href: 'https://staging.tiffin.club/play/pg_abc?k=1' },
    URL,
    say: (m: unknown) => said.push(m),
    ...(opts.navigation ? { navigation: { addEventListener: (_: string, f: (e: unknown) => void) => { navigate = f; } } } : {}),
  };
  win.window = win;
  runInNewContext(leave, win);
  return { win, said, navigate: (e: Record<string, unknown>) => { let held = false; navigate!({ cancelable: true, preventDefault: () => { held = true; }, ...e }); return held; } };
}

describe('a page leaving by script', () => {
  it('sends window.open to the app, https only, and gets no window back', () => {
    const { win, said } = run();
    expect((win.open as (u: string) => unknown)('https://www.ilovegohyang.go.kr/')).toBeNull();
    (win.open as (u: string) => unknown)('http://example.com/');
    (win.open as (u: string) => unknown)('javascript:alert(1)');
    expect(said).toEqual([{ tiffin: 'open', url: 'https://www.ilovegohyang.go.kr/' }]);
  });
  it('holds a navigation away from the page and sends it to the app', () => {
    const { said, navigate } = run({ navigation: true });
    expect(navigate({ destination: { url: 'https://www.lvmh.com/', sameDocument: false } })).toBe(true);
    expect(navigate({ destination: { url: 'http://example.com/', sameDocument: false } })).toBe(true);
    expect(said).toEqual([{ tiffin: 'open', url: 'https://www.lvmh.com/' }]);
  });
  it('leaves the page its own moves: a hash, the same document, its own reload', () => {
    const { said, navigate } = run({ navigation: true });
    expect(navigate({ destination: { url: 'https://staging.tiffin.club/play/pg_abc#two', sameDocument: true } })).toBe(false);
    expect(navigate({ hashChange: true, destination: { url: 'https://staging.tiffin.club/play/pg_abc#x', sameDocument: false } })).toBe(false);
    expect(navigate({ destination: { url: 'https://staging.tiffin.club/play/pg_abc?k=1', sameDocument: false } })).toBe(false);
    expect(said).toEqual([]);
  });
  it('is the bridge the worker serves', async () => {
    const { BRIDGE_CLIENT } = await import('../src/play/bridge.gen.js');
    expect(BRIDGE_CLIENT).toContain('window.open=function');
    expect(BRIDGE_CLIENT).toContain('"navigate"');
  });
});
