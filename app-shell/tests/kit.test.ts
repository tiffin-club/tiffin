import { readFileSync, statSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { kitModule } from '../scripts/build-kit.mjs';
import { forLook } from '../src/make/critic.js';
import { PLAYBOOK } from '../src/page/make.js';
import { KIT_CSS_PATH, KIT_JS_PATH, KIT_NOTE, withKitInline } from '../src/play/microkit.js';
import { playHeaders } from '../src/play/serve.js';
import { handle } from '../src/worker.js';
import { ASSETS } from './assets.js';

const file = (n: string) => new URL('../web/public/assets/' + n, import.meta.url);
const JS = readFileSync(file('tiffin-kit.js'), 'utf8');
const ORIGIN = 'https://staging.tiffin.club';

/** A page's window, as far as the kit touches it: a clock the test turns by hand, events, a body, and the app's time. */
function stage() {
  let clock = 0, frames: ((t: number) => void)[] = [];
  const events = new Map<string, ((e: unknown) => void)[]>();
  const classes = new Set<string>();
  const told: [number, number][] = [];
  const win: Record<string, unknown> = {
    requestAnimationFrame: (f: (t: number) => void) => { frames.push(f); return frames.length; },
    addEventListener: (n: string, f: (e: unknown) => void) => events.set(n, [...(events.get(n) ?? []), f]),
    tiffinTime: (t: number, d: number) => told.push([t, d]),
  };
  win.window = win;
  const ctx = { window: win, performance: { now: () => clock * 1000 }, Math, document: { body: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } }, addEventListener: () => {} } };
  runInNewContext(JS, ctx);
  return {
    tk: win.tk as { spring: { (o: object, on?: (v: number) => void): { to(x: number): unknown; value: number }; at(t: number, o: object): number }; flip(el: unknown, to?: boolean): boolean; scrub(d: number, draw: (t: number) => void, o?: object): { seek(t: number): void; t: number } },
    /** Moves time on by `s` seconds in frames of 1/60. */
    run(s: number) { for (let i = 0; i < Math.round(s * 60); i++) { clock += 1 / 60; const f = frames; frames = []; f.forEach((x) => x(clock)); } },
    fire: (n: string, detail?: unknown) => (events.get(n) ?? []).forEach((f) => f({ detail })),
    classes, told,
  };
}

describe('the page kit: small, opt-in, and the page keeps its own look', () => {
  it('is two files, each under 10 KB, and the worker holds the same text', () => {
    expect(statSync(file('tiffin-kit.js')).size).toBeLessThan(10_240);
    expect(statSync(file('tiffin-kit.css')).size).toBeLessThan(10_240);
    expect(readFileSync(new URL('../src/play/kit.gen.ts', import.meta.url), 'utf8')).toBe(kitModule());
  });

  it('a spring at time t starts at rest, overshoots when it is loose, and settles on its target', () => {
    const { tk } = stage();
    const o = { from: 0, to: 100, k: 170, c: 10 };
    expect(tk.spring.at(0, o)).toBe(0);
    expect(Math.max(...Array.from({ length: 200 }, (_, i) => tk.spring.at(i / 100, o)))).toBeGreaterThan(100);
    expect(tk.spring.at(5, o)).toBeCloseTo(100, 3);
    // Held tight (critical and over damped) it never passes its target, and is the same from the same t.
    for (const c of [2 * Math.sqrt(170), 40]) expect(Math.max(...Array.from({ length: 300 }, (_, i) => tk.spring.at(i / 100, { ...o, c })))).toBeLessThanOrEqual(100.0001);
    expect(tk.spring.at(0.4, o)).toBe(tk.spring.at(0.4, o));
  });

  it('a live spring moves on every frame toward where it is sent, and stops when it rests', () => {
    const { tk, run } = stage();
    const seen: number[] = [];
    const s = tk.spring({ from: 0 }, (v) => seen.push(v));
    s.to(10);
    run(0.1);
    expect(s.value).toBeGreaterThan(0);
    run(4);
    expect(s.value).toBe(10);
    const n = seen.length;
    run(1);
    expect(seen.length).toBe(n);
  });

  it('scrub runs the page\'s clock to its end, tells the app the time, and turns the body at the end', () => {
    const { tk, run, classes, told } = stage();
    const drew: number[] = [];
    const clock = tk.scrub(2, (t) => drew.push(t));
    expect(drew[0]).toBe(0);
    run(1);
    expect(clock.t).toBeGreaterThan(0.9);
    expect(classes.has('turned')).toBe(false);
    run(1.5);
    expect(clock.t).toBe(2);
    expect(classes.has('turned')).toBe(true);
    expect(told.at(-1)).toEqual([2, 2]);
    expect(drew.every((t) => t >= 0 && t <= 2)).toBe(true);
  });

  it('scrub obeys the app: hold stops it, seek jumps and draws there, resume goes on, and a seek past the end turns it', () => {
    const { tk, run, fire, classes } = stage();
    const clock = tk.scrub(10, () => {});
    run(1);
    fire('tiffinhold');
    const at = clock.t;
    run(1);
    expect(clock.t).toBe(at);
    fire('tiffinseek', { t: 6 });
    expect(clock.t).toBe(6);
    run(1);
    expect(clock.t).toBe(6);
    fire('tiffinresume', { t: 6 });
    run(1);
    expect(clock.t).toBeGreaterThan(6.9);
    fire('tiffinseek', { t: 10.01 });
    expect(clock.t).toBe(10);
    expect(classes.has('turned')).toBe(true);
    fire('tiffinseek', { t: 3 });
    expect(classes.has('turned')).toBe(false);
  });

  it('flip turns an element over on a spring and back, and says which side faces', () => {
    const { tk, run } = stage();
    const set: Record<string, string> = {}, el = { style: { setProperty: (k: string, v: string) => (set[k] = v) }, dataset: {} as Record<string, string> };
    expect(tk.flip(el)).toBe(true);
    run(3);
    expect(parseFloat(set['--tk-a']!)).toBeCloseTo(180, 0);
    expect(el.dataset.tkSide).toBe('back');
    expect(tk.flip(el)).toBe(false);
    run(3);
    expect(parseFloat(set['--tk-a']!)).toBeCloseTo(0, 0);
    expect(el.dataset.tkSide).toBe('front');
  });

  it('has the three surfaces and the flip, and tint is a custom property a page can set', () => {
    const css = readFileSync(file('tiffin-kit.css'), 'utf8');
    for (const c of ['.tk-brick', '.tk-steel', '.tk-glass', '.tk-flip', '--tk-tint', 'backface-visibility']) expect(css).toContain(c);
  });

  it('is named so the app does not take a page for a 3D one', () => {
    expect(JS).not.toMatch(/window\.tiffinKit\s*=/);
    expect(JS).toContain('window.tk =');
  });

  it('is allowed to load into a page, and nothing else of the app is', () => {
    const csp = playHeaders(ORIGIN).get('content-security-policy')!;
    expect(csp).toMatch(new RegExp(`script-src [^;]*${ORIGIN}${KIT_JS_PATH}`));
    expect(csp).toMatch(new RegExp(`style-src [^;]*${ORIGIN}${KIT_CSS_PATH}`));
    expect(csp).not.toMatch(new RegExp(`script-src [^;]*${ORIGIN}/assets/(?!tiffin-kit)`));
  });

  it('is kept an hour, not a year, since its name is not hashed', async () => {
    const r = await handle(new Request(ORIGIN + KIT_JS_PATH), { ASSETS } as never);
    expect(r.headers.get('cache-control')).toBe('public, max-age=3600');
  });

  it('is put inline where the look plays a page, which has no address to load it from', () => {
    const page = `<!doctype html><html><head><link rel="stylesheet" href="${KIT_CSS_PATH}"><script src="${KIT_JS_PATH}"></script></head><body></body></html>`;
    const out = withKitInline(page);
    expect(out).not.toContain('src="/assets');
    expect(out).toContain('window.tk =');
    expect(out).toContain('.tk-glass');
    expect(forLook(page)).toContain('window.tk =');
    const own = '<html><head><script src="https://cdn.jsdelivr.net/npm/gsap"></script></head></html>';
    expect(withKitInline(own)).toBe(own);
  });

  it('is told to every agent that makes a page, in a few lines, as optional', () => {
    expect(KIT_NOTE.length).toBeLessThan(1200);
    expect(KIT_NOTE).toContain('never required');
    for (const t of [PLAYBOOK, readFileSync(new URL('../../plugins/tiffin/skills/make-page/SKILL.md', import.meta.url), 'utf8'), readFileSync(new URL('../src/make/maker.ts', import.meta.url), 'utf8')]) expect(t).toMatch(/tiffin-kit|KIT_NOTE/);
  });
});
