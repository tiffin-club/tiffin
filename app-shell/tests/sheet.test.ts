import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { autoOnce } from '../web/src/once.js';

const curtain = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

/* Owner spec 12-13: the talk opens as a sheet over a page that keeps playing, never a page shrunk and pushed away. */
describe('the talk opens over a playing page', () => {
  it('the page under it keeps its size: no scale on the pushed scene', () => {
    expect(app).not.toMatch(/scale\(\.94\)/);
  });
  it('opens to at most 70% of the screen, so at least 30% of the page stays in sight, and a drag takes it to the whole', () => {
    expect(css).toMatch(/html\[data-posture='compact'\] \.curtain\[data-state='open'\]:not\(\[data-full\]\):not\(\[data-meet\]\) \.curtain-body \{ max-height: calc\(70dvh - 12px\); \}/);
    expect(curtain).toMatch(/data-full=/);
  });
  it('has one way to close: the grip (a tap or a swipe), and no Fold button at the top', () => {
    expect(curtain.match(/'Fold'|"Fold"/g)).toHaveLength(1);
    expect(curtain).toMatch(/className="grip"[^>]*aria-label="Fold"/);
  });
  it('comes in 280 ms and goes in 220 ms, and at once for someone who asked for less motion', () => {
    expect(css).toMatch(/\.curtain\[data-state='open'\] \{ transform: none; transition-duration: 280ms; \}/);
    expect(css).toMatch(/\.curtain\[data-state='closed'\] \{[^}]*transition-duration: 220ms;/);
    expect(css).toMatch(/prefers-reduced-motion[\s\S]*\.curtain, \.app, \.scene/);
  });
});

describe('the talk leans in by itself at most once a session', () => {
  it('says yes the first time and no after, kept for the session', () => {
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(autoOnce(store)).toBe(true);
    expect(autoOnce(store)).toBe(false);
  });
  it('every lean-in the app starts by itself asks it first', () => {
    const calls = [...app.matchAll(/leanNow\(LEAN_/g)];
    expect(calls.length).toBe(2);
    for (const m of calls) expect(app.slice(Math.max(0, m.index! - 160), m.index)).toMatch(/autoOnce\(\)/);
  });
});

/*
 * Owner spec 12-13: the sheet takes its tiffin's colour and moves with the page. Over a tiffin it is tinted with that
 * tiffin's colour, as the rail's disk is, and its chip mirrors the disk; at Home it stays neutral. A swipe across it
 * moves to the tiffin beside, page and talk together.
 */
describe('the sheet belongs to its tiffin', () => {
  it('a swipe across moves to the tiffin beside, and stops at either end', async () => {
    const { tiffinBeside } = await import('../web/src/reach.js');
    const names = ['Sea', 'Ramen', 'F1'];
    expect(tiffinBeside(names, 'Ramen', 1)).toBe('F1');
    expect(tiffinBeside(names, 'Ramen', -1)).toBe('Sea');
    expect(tiffinBeside(names, 'F1', 1)).toBeNull();
    expect(tiffinBeside(names, 'Sea', -1)).toBeNull();
    expect(tiffinBeside(names, null, 1)).toBeNull();
  });
  it('is tinted with the tiffin\'s colour, its chip as the rail\'s disk, and neutral at Home', () => {
    expect(curtain).toMatch(/data-tint=\{tint \? '' : undefined\}/);
    expect(css).toMatch(/\.curtain-body\[data-tint\] \{[^}]*color-mix\(in srgb, var\(--sheet\)/);
    expect(css).toMatch(/\.curtain-body\[data-tint\] \.scope b \{[^}]*background: var\(--sheet\); color: var\(--ink-on\)/);
    // The colour is the page's under it, only over a tiffin in Mine.
    expect(app).toMatch(/tint=\{room \? /);
  });
  it('the app moves page and talk together on a swipe across the sheet', () => {
    expect(curtain).toMatch(/onSwipe\?\.\(/);
    expect(app).toMatch(/onSwipe=\{\(step\) => \{ const next = tiffinBeside\(tiffinsOf\(all\), shown, step\); if \(next\) \{ setChannel\(next\); setAt\(0\); \} \}\}/);
  });
});
