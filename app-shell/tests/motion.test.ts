import { describe, expect, it } from 'vitest';
import { transformSync } from 'esbuild';
import { briefPage } from '../src/make/brief.js';
import { MAKE } from '../src/make/maker.js';
import { MOTION_CSS, MOTION_JS } from '../src/make/motion.js';
import { REFERENCES, REFERENCE } from '../src/make/reference.js';
import { PLAYBOOK } from '../src/page/make.js';
import { SCRIPT_HOSTS } from '../src/play/serve.js';

/* tiffinMotion is plain JS inside a page: run it as the page does, with a window of our own. */
function motion(reduce = false) {
  const w: Record<string, unknown> = { matchMedia: () => ({ matches: reduce }) };
  new Function('window', MOTION_JS)(w);
  return w.tiffinMotion as {
    ease: Record<string, (p: number) => number>;
    track: (k: (number | string)[][]) => (t: number) => number;
    strike: (t: number, o?: object) => { v: number; squash: number; phase: string };
    reveal: (els: { style: Record<string, string> }[], t: number, o?: object) => void;
  };
}
const els = (n: number) => Array.from({ length: n }, () => ({ style: {} as Record<string, string> }));

describe('tiffinMotion: the motion every shell page gets without asking a model', () => {
  it('a strike is anticipation, a falling that speeds up, a hold on impact, and a settle that overshoots and dies out', () => {
    const { strike } = motion();
    expect(strike(-1).phase).toBe('rest');
    expect(strike(0.04).phase).toBe('anticipate');
    expect(strike(0.04).v).toBeLessThan(0);
    // The fall is monotonic and ends at the target.
    const fall = Array.from({ length: 9 }, (_, i) => strike(0.083 + (i + 1) * 0.02).v);
    expect(fall).toEqual([...fall].sort((a, b) => a - b));
    expect(strike(0.083 + 0.2 + 0.02)).toMatchObject({ phase: 'impact', v: 1, squash: 1 });
    // After the hold: past the target first, then back to rest, the squash gone.
    const after = Array.from({ length: 60 }, (_, i) => strike(0.333 + i * 0.01));
    expect(Math.max(...after.map((s) => s.v))).toBeGreaterThan(1.04);
    expect(strike(5).v).toBeCloseTo(1, 2);
    expect(strike(5).squash).toBeLessThan(0.01);
    // A pure function of time: scrubbing backwards gives the same.
    expect(strike(0.2)).toEqual(strike(0.2));
  });

  it('a track goes through its keys, each segment eased by the name on its end key, and holds outside them', () => {
    const { track, ease } = motion();
    const at = track([[0, 0], [1, 10, 'out'], [2, 10]]);
    expect(at(-1)).toBe(0);
    expect(at(1)).toBe(10);
    expect(at(9)).toBe(10);
    expect(at(0.5)).toBeCloseTo(10 * ease.out!(0.5), 5);
    expect(at(0.5)).toBeGreaterThan(5);
  });

  it('reveal staggers: each element starts one step after the one before, and the set is done by time, not by a class', () => {
    const { reveal } = motion(), list = els(3);
    reveal(list, 0, { start: 0, step: 0.05, dur: 0.5 });
    expect(list.map((e) => Number(e.style.opacity))).toEqual([0, 0, 0]);
    reveal(list, 0.2, { start: 0, step: 0.05, dur: 0.5 });
    const mid = list.map((e) => Number(e.style.opacity));
    expect(mid[0]).toBeGreaterThan(mid[1]!);
    expect(mid[1]).toBeGreaterThan(mid[2]!);
    reveal(list, 2, { start: 0, step: 0.05, dur: 0.5 });
    expect(list.map((e) => e.style.opacity)).toEqual(['1', '1', '1']);
    expect(list.map((e) => e.style.transform)).toEqual(['', '', '']);
    // Scrubbed back to the start it is hidden again.
    reveal(list, 0, { start: 0, step: 0.05, dur: 0.5 });
    expect(list.map((e) => Number(e.style.opacity))).toEqual([0, 0, 0]);
  });

  it('a person who asked for less motion gets the end state at once', () => {
    const list = els(2);
    motion(true).reveal(list, 0, { start: 0.3 });
    expect(list.map((e) => e.style.opacity)).toEqual(['1', '1']);
  });

  it('the brief page uses it: the cover sets in by time and the tokens are in its style', () => {
    const html = briefPage('Seoul', 'en');
    expect(html).toContain(MOTION_CSS.trim());
    expect(html).toContain(MOTION_JS.trim());
    expect(html).toContain('M.reveal(document.querySelectorAll');
    expect(html).not.toMatch(/transition: opacity \.6s ease var\(--d/);
    expect(html).not.toMatch(/\.45s ease/);
  });
});

/* The references a model copies and adapts. Each must run, and must move: a page that draws the same at every t is
   the fake motion these exist to prevent. */
type Handler = (e: { detail: { t: number } }) => void;
function page(code: string, extra: Record<string, unknown> = {}) {
  const handlers: Record<string, Handler> = {}, told: [number, number][] = [], log: string[] = [];
  const ctx = new Proxy({}, { get: (_t, k) => (k === 'canvas' ? {} : (...a: unknown[]) => { log.push(String(k) + JSON.stringify(a)); }), set: (_t, k, v) => { log.push(String(k) + '=' + String(v)); return true; } });
  const canvas = { width: 0, height: 0, style: {}, getContext: () => ctx, getBoundingClientRect: () => ({ width: 360, height: 640 }) };
  const win = { devicePixelRatio: 2, innerWidth: 360, innerHeight: 640, tiffinTime: (t: number, d: number) => told.push([t, d]), addEventListener: (n: string, h: Handler) => { handlers[n] = h; }, ...extra };
  const doc = { getElementById: () => canvas, body: { classList: { toggle() {}, add() {} } }, querySelectorAll: () => [] };
  new Function('window', 'document', 'requestAnimationFrame', 'addEventListener', 'performance', code)(win, doc, () => 0, win.addEventListener, { now: () => 0 });
  return { seek: (t: number) => { log.length = 0; handlers.tiffinseek!({ detail: { t } }); return log.join('|'); }, told, handlers };
}

describe('reference code for the pages a model writes', () => {
  const by = Object.fromEntries(REFERENCES.map((r) => [r.name, r.code]));

  it('there are five, and each is valid script', () => {
    expect(REFERENCES.map((r) => r.name)).toEqual(['canvas-pulse', 'three-touch', 'css-timeline', 'anime-timeline', 'back-spring']);
    for (const r of REFERENCES) expect(() => transformSync(r.code, { loader: 'js', format: 'esm' }), r.name).not.toThrow();
  });

  it('each front keeps the page\'s clock: tells tiffinTime, and answers hold, resume and seek', () => {
    for (const r of REFERENCES.filter((x) => !x.name.startsWith('back-'))) {
      expect(r.code, r.name).toMatch(/tiffinTime\(/);
      for (const e of ['tiffinhold', 'tiffinresume', 'tiffinseek']) expect(r.code, r.name).toContain(e);
    }
  });

  it('the canvas one draws something else at 0.4 s than at 2 s, and tells the app where it is', () => {
    const p = page(by['canvas-pulse']!);
    const a = p.seek(0.4), b = p.seek(2);
    expect(a.length).toBeGreaterThan(50);
    expect(a).not.toBe(b);
    expect(p.told.at(-1)![0]).toBe(2);
  });

  it('the css one scrubs real animations: every element is moved to t, staggered by its own delay', () => {
    const made: { currentTime: number; delay: number }[] = [], handlers: Record<string, Handler> = {};
    const node = (pop = false) => ({ hasAttribute: () => pop, animate: (_k: unknown, o: { delay: number }) => { const a = { currentTime: 0, delay: o.delay, pause() {} }; made.push(a); return a; } });
    const doc = { querySelectorAll: () => [node(), node(), node(true)], body: { classList: { toggle() {} } } };
    const win = { tiffinTime() {}, addEventListener: (n: string, h: Handler) => { handlers[n] = h; } };
    new Function('window', 'document', 'requestAnimationFrame', 'addEventListener', 'performance', by['css-timeline']!)(win, doc, () => 0, win.addEventListener, { now: () => 0 });
    expect(made.map((a) => a.delay)).toEqual([0, 50, 900]);
    handlers.tiffinseek!({ detail: { t: 1.5 } });
    expect(made.map((a) => a.currentTime)).toEqual([1500, 1500, 1500]);
  });

  // Owner 12-15: the motion libraries the pages may use, pinned, and used the one way a page can hold: moved by t on the front,
  // moved by the finger on the back. (Pinned: a page that loads "latest" changes under a person who did not ask.)
  it('the anime.js front moves one paused timeline by t, so a hold, a resume and a seek show the same frame', () => {
    const seeks: number[] = [], handlers: Record<string, Handler> = {};
    const tl = { add: () => tl, seek: (ms: number) => { seeks.push(ms); } };
    const anime = { createTimeline: (o: { autoplay: boolean }) => (o.autoplay === false ? tl : null), stagger: (n: number) => n };
    const win = { anime, tiffinTime() {}, addEventListener: (n: string, h: Handler) => { handlers[n] = h; } };
    new Function('window', 'document', 'requestAnimationFrame', 'addEventListener', 'performance', by['anime-timeline']!)(win, { body: { classList: { toggle() {} } } }, () => 0, win.addEventListener, { now: () => 0 });
    expect(seeks.at(-1)).toBe(0);
    handlers.tiffinseek!({ detail: { t: 1.5 } });
    expect(seeks.at(-1)).toBe(1500);
    handlers.tiffinseek!({ detail: { t: 0.3 } });
    expect(seeks.at(-1)).toBe(300);
  });

  it('the spring back face answers a touch with a spring from Motion, and belongs to no clock', () => {
    const code = by['back-spring']!;
    expect(code).toMatch(/import \{ animate \} from 'https:\/\/esm\.sh\/motion@15\.0\.2'/);
    expect(code).toMatch(/type: 'spring'/);
    expect(code).toMatch(/pointerdown/);
    expect(code).not.toMatch(/tiffinTime|tiffinseek/);
  });

  it('a library is loaded at one pinned version, never "latest"', () => {
    const versions = REFERENCES.flatMap((r) => [...r.code.matchAll(/https:\/\/[^\s'"]*?(?:three|animejs|motion)@([^\s/'"]+)/g)].map((m) => m[1]!));
    expect(versions.length).toBeGreaterThanOrEqual(2);
    for (const v of versions) expect(v).toMatch(/^\d+\.\d+\.\d+$/);
    // three is pinned by the server's import map (src/play/three.ts): the reference imports it by its bare name.
    expect(REFERENCES.find((r) => r.name === 'three-touch')!.code).toContain(`from 'three'`);
  });

  it('they load only from the hosts a page may load from', () => {
    const hosts = REFERENCES.flatMap((r) => [...r.code.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1]!));
    expect(hosts.length).toBeGreaterThan(0);
    for (const h of hosts) expect(SCRIPT_HOSTS as readonly string[], h).toContain(h);
  });

  it('both ways a model writes a page are given them, once', () => {
    for (const text of [MAKE, PLAYBOOK]) expect(text.split(REFERENCE).length - 1).toBe(1);
    expect(REFERENCE).toContain(REFERENCES[0]!.code);
  });
});
