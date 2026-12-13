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
    for (const m of app.matchAll(/setCurtain\('peek'\)/g)) expect(app.slice(Math.max(0, m.index! - 160), m.index)).toMatch(/autoOnce\(\)/);
  });
});
