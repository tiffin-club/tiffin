import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { featOf } from '../src/page/feat.js';
import { bandOf, faded, FADE, orderLounge, rememberedOf, signalAfter, stayOf, type Feat } from '../web/src/rank.js';
import type { Sigs } from '../web/src/signals.js';

/*
 * Owner 2026-12-20, Phase 3 item 13: the Lounge is ordered for each person by plain code on their own device, from their own
 * signals and what each work is like (read once at upload), with no agent and no model at serve time. One slot in four
 * stays newest-first; only the public Lounge is reordered; Mine shows what is remembered, and a drag forgets it.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const NOW = 1797750000000, H = 3600_000;
const f = (kind: Feat['kind'], hue = 8, motion: Feat['motion'] = 2): Feat => ({ kind, hue, dark: true, motion });
const pages = [
  { id: 'n1', feat: f('text', 0, 0) }, { id: 'n2', feat: f('text', 0, 0) }, { id: 'n3', feat: f('scene') },
  { id: 'n4', feat: f('text', 0, 0) }, { id: 'n5', feat: f('scene') }, { id: 'n6', feat: f('scene') },
];
const sig = (page: string, w: number, h = 21, at = NOW - H): Sigs[string] => ({ page, read_at: null, used: null, w, w_at: at, h, left_at: null, done: false });

describe('features, read once at upload', () => {
  it('reads kind, hue and motion from the page itself', () => {
    expect(featOf('<canvas></canvas><script>requestAnimationFrame(d)</script>', '#0a110e')).toEqual({ kind: 'canvas', hue: 5, dark: true, motion: 2 });
    expect(featOf('<script type="module">import * as THREE from "three"</script>', '#070b16')).toMatchObject({ kind: 'scene', hue: 7 });
    expect(featOf('<h1>Hi</h1><style>h1{transition: color 1s}</style>', '#f4f1ea')).toEqual({ kind: 'text', hue: 1, dark: false, motion: 1 });
    expect(featOf('<svg></svg>', '#777777')).toEqual({ kind: 'svg', hue: -1, dark: false, motion: 0 });
  });
  it('is kept with the page at upload and served with the Lounge, filled once for older pages', () => {
    const b = read('../src/page/bundle.ts');
    expect(b).toMatch(/place, feat(, datasets)?\) VALUES[\s\S]*?JSON\.stringify\(featOf\(html, color, about\)\)/);
    expect(b).toMatch(/featRead\(r\.feat\) \? \{ feat: featRead\(r\.feat\)! \}/);
    expect(read('../src/store/routes.ts')).toMatch(/if \(!mine\) await fillFeats\(/);
  });
});

describe('the Lounge in the person\'s own order', () => {
  it('with no signals, is the newest-first Lounge, unread before read', () => {
    expect(orderLounge(pages, {}, { n2: NOW }, 9, NOW).map((p) => p.id)).toEqual(['n1', 'n3', 'n4', 'n5', 'n6', 'n2']);
  });
  it('a work stayed with lifts works like it, and every fourth slot stays the newest not yet placed', () => {
    const out = orderLounge(pages, { n6: sig('n6', 4) }, {}, 21, NOW).map((p) => p.id);
    expect(out.slice(0, 3)).toEqual(['n6', 'n3', 'n5']);
    expect(out[3]).toBe('n1');
  });
  it('a quick skip takes a work down', () => {
    expect(stayOf(800)).toBeLessThan(0);
    expect(stayOf(5000)).toBe(0);
    expect(stayOf(10_000)).toBeGreaterThan(1);
    expect(stayOf(40_000)).toBeGreaterThan(stayOf(10_000) + 1.9);
    const out = orderLounge(pages, { n1: sig('n1', stayOf(800)) }, {}, 9, NOW).map((p) => p.id);
    expect(out.indexOf('n1')).toBeGreaterThan(0);
  });
  it('fades with time and weighs the hour a signal was given', () => {
    expect(faded({ w: 3, w_at: NOW - FADE }, NOW)).toBeCloseTo(3 / Math.E);
    expect([bandOf(3), bandOf(8), bandOf(13), bandOf(20)]).toEqual([0, 1, 2, 3]);
    // Text liked in the morning, scenes liked in the evening: the morning leads with text, the evening with a scene.
    const s: Sigs = { n4: sig('n4', 2, 8), n5: sig('n5', 2, 20) };
    const rest = [{ id: 'a', feat: f('text', 0, 0) }, { id: 'b', feat: f('scene') }, { id: 'n4', feat: f('text', 0, 0) }, { id: 'n5', feat: f('scene') }];
    const read = { n4: NOW, n5: NOW };
    expect(orderLounge(rest, s, read, 8, NOW)[0]!.id).toBe('a');
    expect(orderLounge(rest, s, read, 20, NOW)[0]!.id).toBe('b');
  });
  it('a stay, a save or a like adds to the faded weight, at the hour it was given', () => {
    const once = signalAfter(undefined, 'n1', 2, NOW, 21, { done: true });
    expect(once).toMatchObject({ page: 'n1', w: 2, w_at: NOW, h: 21, left_at: NOW, done: true });
    expect(signalAfter(once, 'n1', 1, NOW + FADE, 7).w).toBeCloseTo(2 / Math.E + 1, 2);
  });
  it('is worked out on the device once a load, and orders only the Lounge', () => {
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/ordered = orderLounge\(l \?\? \[\], mine_, readThen\.current, new Date\(now\)\.getHours\(\), now\)/);
    expect(app).toMatch(/setMine\(stand\(m \?\? \[\], true\)\); setLounge\(stand\(ordered, false\)\)/);
    expect(read('../web/src/rank.ts')).not.toMatch(/fetch\(|api\./);
  });
});

describe('Mine shows what is remembered, and a drag forgets it', () => {
  it('lists works whose signal still counts, the strongest first', () => {
    const s: Sigs = { n1: sig('n1', 0.1), n2: sig('n2', -2), n3: sig('n3', 4) };
    expect(rememberedOf(pages, s, NOW).map((p) => p.id)).toEqual(['n3', 'n2']);
  });
  it('drags a remembered card sideways past the line to forget it, here and on the server', () => {
    const strip = read('../web/src/Strip.tsx');
    expect(strip).toMatch(/export const AWAY = 96;/);
    expect(strip).toMatch(/q\.shelf === 'remembered'[\s\S]*?drag\.current = \{/);
    expect(strip).toMatch(/Math\.abs\(g\.dx\) >= AWAY && onForget[\s\S]*?onForget\(g\.id\)/);
    const app = read('../web/src/App.tsx');
    expect(app).toMatch(/\{ id: 'remembered', label: 'Remembered', pages: rememberedOf\(line, sigs, Date\.now\(\)\) \}/);
    expect(app).toMatch(/const forget = \(id: string\): void => \{[\s\S]*?api\.forgetSignal\(id\)/);
    // Mine shows the person's tiffins as covers now (owner 12-20); the remembered works stay forgettable where a strip lists them.
    expect(app).toMatch(/<MineCovers covers=\{covers\}/);
  });
});
