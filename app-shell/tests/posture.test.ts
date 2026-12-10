import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXPANDED_FROM, PANEL, STAGE, keyDoes, neighbor, postureOf, stageOf } from '../web/src/posture.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const composer = readFileSync(new URL('../web/src/Composer.tsx', import.meta.url), 'utf8');

describe('the window decides where the talk lives, not the device', () => {
  it('the talk docks at the side only where the stage keeps a phone’s width beside it', () => {
    expect(postureOf(STAGE + PANEL.medium - 1)).toEqual({ posture: 'compact', panel: 0 });
    expect(postureOf(STAGE + PANEL.medium)).toEqual({ posture: 'medium', panel: PANEL.medium });
  });
  it('an iPhone, a folded phone and an iPad in a third of a split view keep the curtain from the top', () => {
    for (const w of [320, 393, 440, 507, 678]) expect(postureOf(w)).toEqual({ posture: 'compact', panel: 0 });
  });
  it('an iPad mini upright (744 pt) docks a panel and leaves the stage a phone’s width or more', () => {
    const { posture, panel } = postureOf(744);
    expect(posture).toBe('medium');
    expect(744 - panel).toBeGreaterThanOrEqual(STAGE);
  });
  it('an iPad mini on its side, a bigger iPad and a browser window get the wider panel', () => {
    for (const w of [EXPANDED_FROM, 1133, 1440, 2560]) expect(postureOf(w)).toEqual({ posture: 'expanded', panel: PANEL.expanded });
  });
  it('a width just under the wide step stays medium', () => {
    expect(postureOf(EXPANDED_FROM - 1)).toEqual({ posture: 'medium', panel: PANEL.medium });
  });
  it('the stage never gets narrower than a phone when a panel is docked', () => {
    for (let w = 300; w <= 3000; w += 7) { const p = postureOf(w); if (p.panel) expect(w - p.panel).toBeGreaterThanOrEqual(STAGE); }
  });
});

describe('an open talk moves the stage: down in the curtain, aside in the panel', () => {
  it('the curtain pushes the stage down and covers it; a docked panel leaves it beside, alive', () => {
    expect(stageOf('open', 0)).toBe('pushed');
    expect(stageOf('open', PANEL.medium)).toBe('beside');
    expect(stageOf('open', PANEL.expanded)).toBe('beside');
  });
  it('folded or leaning in, the stage is its own, wide or narrow', () => {
    for (const c of ['closed', 'peek'] as const) for (const panel of [0, PANEL.medium]) expect(stageOf(c, panel)).toBe('free');
  });
  it('the stage narrows to what the panel leaves, and the panel drops from the top of its own column', () => {
    expect(css).toMatch(/\.scene\[data-beside\]\s*\{[^}]*right: var\(--panel\)/);
    expect(css).toMatch(/data-posture[^{]*\.curtain\s*\{[^}]*width: var\(--panel\)[^}]*\}/);
    expect(app).toContain('stageOf(curtain, panel)');
  });
});

describe('a hardware keyboard talks to the panel without a tap', () => {
  const k = (key: string, over: Partial<{ mod: boolean; editing: boolean; mine: boolean }> = {}) => ({ key, mod: false, editing: false, mine: true, ...over });
  const dock = PANEL.expanded;
  it('Escape folds an open talk, in the curtain or the panel, with or without a mouse', () => {
    expect(keyDoes(k('Escape'), 'open', 0, false)).toBe('fold');
    expect(keyDoes(k('Escape'), 'open', dock, true)).toBe('fold');
    expect(keyDoes(k('Escape'), 'peek', dock, true)).toBe('fold');
    expect(keyDoes(k('Escape'), 'closed', dock, true)).toBeNull();
  });
  it('a slash opens the docked talk; typing while it is open goes to its line', () => {
    expect(keyDoes(k('/'), 'closed', dock, true)).toBe('open');
    expect(keyDoes(k('h'), 'open', dock, true)).toBe('type');
  });
  it('never takes a key from a field, a shortcut, a touch screen or the curtain', () => {
    expect(keyDoes(k('/', { editing: true }), 'closed', dock, true)).toBeNull();
    expect(keyDoes(k('h', { editing: true }), 'open', dock, true)).toBeNull();
    expect(keyDoes(k('r', { mod: true }), 'open', dock, true)).toBeNull();
    expect(keyDoes(k('/'), 'closed', dock, false)).toBeNull();
    expect(keyDoes(k('/'), 'closed', 0, true)).toBeNull();
    expect(keyDoes(k('Enter'), 'open', dock, true)).toBeNull();
    expect(keyDoes(k(' '), 'open', dock, true)).toBeNull();
  });
  it('the app asks keyDoes, and the line takes the cursor when a mouse opened the panel', () => {
    expect(app).toContain('keyDoes(');
    expect(composer).toContain('autoFocus');
  });
});

describe('beside the stage, the arrows go two ways: pages up and down, tiffins left and right', () => {
  const k = (key: string, over: Partial<{ mod: boolean; editing: boolean; mine: boolean }> = {}) => ({ key, mod: false, editing: false, mine: true, ...over });
  const dock = PANEL.medium;
  it('left and right step to the neighbouring tiffin in Mine, with a panel docked, with or without a mouse', () => {
    expect(keyDoes(k('ArrowLeft'), 'closed', dock, false)).toBe('previous');
    expect(keyDoes(k('ArrowRight'), 'open', dock, true)).toBe('next');
  });
  it('up and down are the page’s own: not this one’s', () => {
    expect(keyDoes(k('ArrowUp'), 'closed', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowDown'), 'closed', dock, true)).toBeNull();
  });
  it('not in the curtain’s width, not outside Mine, not in a field, not with a shortcut', () => {
    expect(keyDoes(k('ArrowRight'), 'closed', 0, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { mine: false }), 'closed', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { editing: true }), 'open', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { mod: true }), 'closed', dock, true)).toBeNull();
  });
  it('the neighbour is the next in the rail, all of them first; at either end the key stays', () => {
    const names = ['Knitting', 'Tides', 'Maps'];
    expect(neighbor(names, null, 1)).toBe('Knitting');
    expect(neighbor(names, 'Knitting', 1)).toBe('Tides');
    expect(neighbor(names, 'Tides', -1)).toBe('Knitting');
    expect(neighbor(names, 'Knitting', -1)).toBeNull();
    expect(neighbor(names, null, -1)).toBeUndefined();
    expect(neighbor(names, 'Maps', 1)).toBeUndefined();
    expect(neighbor([], null, 1)).toBeUndefined();
  });
  it('the rail stands upright at the stage’s left edge where the panel docks, and the title clears it', () => {
    expect(css).toMatch(/data-posture='medium'\] \.tiffins[^{]*\{[^}]*flex-direction: column[^}]*\}/);
    expect(css).toMatch(/data-posture='medium'\] \.tiffins[^{]*\{[^}]*overflow-y: auto/);
    expect(css).toMatch(/data-posture='medium'\] \.info[^{]*\{[^}]*left: 100px/);
    expect(app).toContain('neighbor(');
  });
});
