import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Pause, stepOf } from '../web/src/Pause.js';

/*
 * Escape in Focus opens a menu, as in a game (owner 12-23: "EXC를 누르면은 뭔가 그 메뉴가 뜬다거나 일반적인 게임의 문법"): the work
 * really stops, and goes on from the very moment it stood at. The bridge's part runs here on a clock of the test's own.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const bridge = read('../src/play/bridge.client.js'), app = read('../web/src/App.tsx'), pages = read('../web/src/Pages.tsx'), css = read('../web/src/styles.css');
const code = bridge.slice(bridge.indexOf('// The pause menu ('), bridge.indexOf('// Held, the page\'s CSS animations stand too'));

function page() {
  let t = 1000, n = 0, each = 0;
  let frames: [number, (t: number) => void][] = [];
  const timers = new Map<number, () => void>(), on: Record<string, ((e: unknown) => void)[]> = {}, heard: string[] = [], attrs = new Set<string>();
  const parent = {}, audio = { state: 'running', addEventListener() {}, suspend() { this.state = 'suspended'; return Promise.resolve(); }, resume() { this.state = 'running'; return Promise.resolve(); } };
  const film = { paused: false, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); } };
  const song = { paused: true, pause() { this.paused = true; }, play() { this.paused = false; return Promise.resolve(); } };
  const win: Record<string, unknown> = {
    parent, L: { paused: false }, inside: () => true, focused: true, Reflect, Proxy, Promise, Set, Map, Array, console,
    performance: { now: () => (t += each) }, CustomEvent: function (type: string) { return { type }; }, dispatchEvent: () => true, requestAnimationFrame: (f: (t: number) => void) => { frames.push([++n, f]); return n; }, cancelAnimationFrame: (i: number) => { frames = frames.filter((x) => x[0] !== i); },
    setTimeout: (f: () => void) => { timers.set(++n, f); return n; }, setInterval: (f: () => void) => { timers.set(++n, f); return n; }, clearTimeout: (i: number) => { timers.delete(i); }, clearInterval: (i: number) => { timers.delete(i); },
    AudioContext: function () { return audio; }, HTMLMediaElement: { prototype: { play() { return Promise.resolve(); } } },
    KeyboardEvent: function (type: string, o: { key: string }) { return { type, ...o }; },
    addEventListener: (k: string, f: (e: unknown) => void) => { (on[k] ??= []).push(f); },
    document: { addEventListener() {}, documentElement: { setAttribute: (k: string) => attrs.add(k), removeAttribute: (k: string) => attrs.delete(k) }, querySelectorAll: () => [film, song], getAnimations: () => [], activeElement: { dispatchEvent: (e: { type: string; key: string }) => heard.push(`${e.type} ${e.key}`) } },
  };
  win.window = win;
  runInNewContext(code, win);
  const fire = (k: string, e: Record<string, unknown>): void => { for (const f of on[k] ?? []) f(e); };
  return {
    win: win as { requestAnimationFrame: (f: (t: number) => void) => number; cancelAnimationFrame: (i: number) => void; performance: { now: () => number }; setTimeout: (f: () => void, ms: number) => number; setInterval: (f: () => void, ms: number) => number; clearTimeout: (i: number) => void; AudioContext: new () => unknown },
    film, song, audio, attrs, heard, fire,
    still: (yes: boolean) => fire('message', { source: parent, data: { tiffin: 'still', on: yes } }),
    /** Each reading of the clock takes this long. */
    tick: (ms: number) => { each = ms; },
    pass: (ms: number) => { t += ms; const q = frames; frames = []; for (const [, f] of q) f(t); },
    ring: () => { for (const f of [...timers.values()]) f(); },
  };
}

describe('the menu holds the work, in Focus too', () => {
  it('stops its frames, and it goes on from the moment it stood at, with no jump', () => {
    const p = page(), seen: number[] = [], clock: number[] = [];
    const loop = (t: number): void => { seen.push(t); clock.push(p.win.performance.now()); p.win.requestAnimationFrame(loop); };
    p.win.requestAnimationFrame(loop);
    p.pass(16); p.pass(16);
    p.still(true);
    p.pass(16); p.pass(5000); p.pass(5000);
    expect(seen).toEqual([1016, 1032]);
    expect(p.win.performance.now()).toBe(1032);
    p.still(false);
    p.pass(16); p.pass(16);
    expect(seen).toEqual([1016, 1032, 1048, 1064]);
    expect(clock).toEqual(seen);
  });
  it('drawn once at another size as it stands, a page that works for some milliseconds a frame is done, and its clock goes on from there', () => {
    const p = page(), took: number[] = []; let turns = 0;
    const loop = (): void => { const from = p.win.performance.now(); turns = 0; while (p.win.performance.now() - from < 8 && ++turns < 1000); took.push(turns); p.win.requestAnimationFrame(loop); };
    p.win.requestAnimationFrame(loop); p.still(true); p.pass(16); p.tick(1);
    p.fire('resize', {}); p.pass(16);
    expect(took).toEqual([7]);
    p.tick(0); const stood = p.win.performance.now(); p.pass(5000); expect(p.win.performance.now()).toBe(stood);
    p.still(false); p.pass(16); expect(p.win.performance.now()).toBeCloseTo(stood + 16, 5);
  });
  it('a frame it called off while held is not run', () => {
    const p = page(); let ran = 0;
    const id = p.win.requestAnimationFrame(() => { ran++; });
    p.still(true); p.pass(16); p.win.cancelAnimationFrame(id); p.still(false); p.pass(16);
    expect(ran).toBe(0);
  });
  it('holds its timers: one that ran out is run as it goes on, a beat is skipped, one called off is gone', () => {
    const p = page(), ran: string[] = [];
    p.win.setTimeout(() => ran.push('once'), 100); p.win.setInterval(() => ran.push('beat'), 100);
    const off = p.win.setTimeout(() => ran.push('off'), 100);
    p.still(true); p.ring(); p.win.clearTimeout(off);
    expect(ran).toEqual([]);
    p.still(false);
    expect(ran).toEqual(['once']);
  });
  it('holds what sounds, and lets only that go on', () => {
    const p = page(); new p.win.AudioContext();
    p.still(true);
    expect([p.audio.state, p.film.paused, p.song.paused]).toEqual(['suspended', true, true]);
    p.still(false);
    expect([p.audio.state, p.film.paused, p.song.paused]).toEqual(['running', false, true]);
  });
  it('a key held down as it stopped is let go, so nothing runs on by itself after', () => {
    const p = page();
    p.fire('keydown', { key: 'ArrowRight', code: 'ArrowRight' }); p.fire('keydown', { key: 'a', code: 'KeyA' }); p.fire('keyup', { key: 'a', code: 'KeyA' });
    p.still(true);
    expect(p.heard).toEqual(['keyup ArrowRight']);
  });
  it('told twice, it holds once', () => {
    const p = page(); p.still(true); p.pass(1000); p.still(true); p.pass(1000); p.still(false);
    expect(p.win.performance.now()).toBe(1000);
  });
  it('stands its CSS motion', () => {
    const p = page(); p.still(true); expect([...p.attrs]).toEqual(['data-tf-still']); p.still(false); expect([...p.attrs]).toEqual([]);
    expect(bridge).toMatch(/html\[data-tf-still\] \*/);
  });
});

describe('the menu', () => {
  const html = renderToStaticMarkup(createElement(Pause, { onResume: () => {}, onRestart: () => {}, onLeave: () => {} }));
  it('is a game\'s: a button each, the first one chosen', () => {
    expect([...html.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map((m) => m[1])).toEqual(['Play', 'From the start', 'Back']);
    expect(html.match(/data-at/g)).toHaveLength(1);
    expect(html).toContain('role="dialog"');
  });
  it('arrows and Tab go round it', () => {
    expect(stepOf('ArrowDown', false, 0, 3)).toBe(1); expect(stepOf('ArrowUp', false, 0, 3)).toBe(2); expect(stepOf('ArrowDown', false, 2, 3)).toBe(0);
    expect(stepOf('Tab', false, 2, 3)).toBe(0); expect(stepOf('Tab', true, 0, 3)).toBe(2); expect(stepOf('a', false, 0, 3)).toBeNull();
  });
  it('the page hears it, and a page loaded again in Focus is told where it stands', () => {
    expect(pages).toMatch(/tell\(\{ tiffin: 'still', on: paused && !looked \}\)/);
    expect(pages).toMatch(/if \(m\.tiffin === 'ready'\)[\s\S]{0,700}tellSafe\(/);
  });
});
