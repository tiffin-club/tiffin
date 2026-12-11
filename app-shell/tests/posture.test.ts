import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXPANDED_FROM, PANEL, STAGE, inTalk, keyDoes, postureOf, stageOf, turnsPage } from '../web/src/posture.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const curtainSrc = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');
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
  const k = (key: string, over: Partial<{ mod: boolean; editing: boolean; line: boolean }> = {}) => ({ key, mod: false, editing: false, line: true, ...over });
  const dock = PANEL.expanded;
  it('Escape folds an open talk, in the curtain or the panel, with or without a mouse', () => {
    expect(keyDoes(k('Escape'), 'open', 0, false)).toBe('fold');
    expect(keyDoes(k('Escape'), 'open', dock, true)).toBe('fold');
    expect(keyDoes(k('Escape'), 'peek', dock, true)).toBe('fold');
    expect(keyDoes(k('Escape'), 'closed', dock, true)).toBeNull();
  });
  // Owner 12-11: a first visit keeps the talk leaning in until it is opened once, so a slash that only opened a folded
  // talk never worked for a newcomer.
  it('a slash opens the docked talk, folded or leaning in; typing while it is open goes to its line', () => {
    expect(keyDoes(k('/'), 'closed', dock, true)).toBe('open');
    expect(keyDoes(k('/'), 'peek', dock, true)).toBe('open');
    expect(keyDoes(k('/'), 'open', dock, true)).toBe('type');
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

describe('the arrows go two ways: pages up and down, the line left and right', () => {
  const k = (key: string, over: Partial<{ mod: boolean; editing: boolean; line: boolean }> = {}) => ({ key, mod: false, editing: false, line: true, ...over });
  const dock = PANEL.medium;
  it('left and right step along the line (Lounge, then the tiffins), with a panel docked, with or without a mouse', () => {
    expect(keyDoes(k('ArrowLeft'), 'closed', dock, false)).toBe('previous');
    expect(keyDoes(k('ArrowRight'), 'open', dock, true)).toBe('next');
  });
  it('up and down are the page’s own: not this one’s', () => {
    expect(keyDoes(k('ArrowUp'), 'closed', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowDown'), 'closed', dock, true)).toBeNull();
  });
  // Owner 12-11: the keys follow the finger, which turns the cube at any width; only a curtain over the stage takes them.
  it('in the curtain’s width too, while the stage shows', () => {
    expect(keyDoes(k('ArrowRight'), 'closed', 0, true)).toBe('next');
    expect(keyDoes(k('ArrowLeft'), 'peek', 0, false)).toBe('previous');
  });
  it('from inside a page too: a key the page turn does not take goes on to the app', () => {
    expect(readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8')).toContain("dispatchEvent(new KeyboardEvent('keydown', { key: m.key }))");
  });
  it('not under an open curtain, not where a tab has no line, not in a field, not with a shortcut', () => {
    expect(keyDoes(k('ArrowRight'), 'open', 0, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { line: false }), 'closed', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { editing: true }), 'open', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { mod: true }), 'closed', dock, true)).toBeNull();
  });
  it('the rail stands upright in the left bar where the panel docks, and the stage starts beside it', () => {
    expect(css).toMatch(/data-posture='medium'\] \.tiffins[^{]*\{[^}]*flex-direction: column[^}]*\}/);
    expect(css).toMatch(/data-posture='medium'\] \.tiffins[^{]*\{[^}]*overflow-y: auto/);
    expect(css).toMatch(/data-posture='medium'\] \.stage[^{]*\{[^}]*left: 92px/);
    expect(app).toContain('moveOf(tab, tiffinsOf(all), shown,');
  });
});

describe('beside the stage, the talk is not a button: its folded edge stays hanging under the header', () => {
  const docked = "html\\[data-posture='medium'\\] \\.curtain\\[data-state='closed'\\]";
  it('closed, the panel leaves its lip in the header’s row, and the stage is not pushed for a lean-in', () => {
    expect(css).toMatch(new RegExp(docked + "[^{]*\\{[^}]*translateY\\(calc\\(-100% \\+ var\\(--safe-top\\) \\+ \\d+px\\)\\)"));
    expect(app).toMatch(/curtain === 'peek' && panel === 0/);
  });
  // Owner 12-10: the lip sat in the middle of the column, off the header's row and off its edge; it goes beside the profile, on the row of the tabs and the avatar.
  it('the lip sits beside the profile: on the header’s row (4px + 44px under the safe top), 4px short of the avatar that is 12px + 44px from the edge', () => {
    const lip = css.match(/data-posture='medium'\] \.curtain:not\(\[data-state='open'\]\)[^{]*\{[^}]*clip-path: inset\(calc\(100% - 44px\) (\d+)px 0 calc\(100% - (\d+)px\) round 22px\)/);
    expect(lip).not.toBeNull();
    expect(Number(lip![1])).toBe(12 + 44 + 4);
    const hit = css.match(/data-posture='medium'\] \.curtain:not\(\[data-state='open'\]\) \.peek-hit[^{]*\{[^}]*left: calc\(100% - (\d+)px\); right: (\d+)px/);
    expect(hit).not.toBeNull();
    expect([hit![1], hit![2]]).toEqual([lip![2], lip![1]]);
    expect(css).toMatch(new RegExp(docked + "[^{]*\\{[^}]*translateY\\(calc\\(-100% \\+ var\\(--safe-top\\) \\+ 48px\\)\\)"));
  });
  it('steps aside while the lit umbrella, which would stand where it is, is the way in', () => {
    expect(css).toMatch(/\.app:has\(\.header \[data-lit\]\) \.curtain:not\(\[data-state='open'\]\)[^{]*\{[^}]*visibility: hidden/);
  });
  it('the lip breathes in the accent as a lean-in does, and a tap on it opens the panel', () => {
    expect(css).toMatch(new RegExp(docked + " \\.grip i[^{]*\\{[^}]*animation: breathe"));
    expect(css).toMatch(new RegExp(docked + " \\.peek-hit[^{]*\\{[^}]*pointer-events: auto"));
    expect(curtainSrc).toMatch(/\(state === 'peek' \|\| \(docked && state === 'closed'\)\) && <button className="peek-hit"/);
    expect(app).toContain('docked={panel > 0}');
  });
  it('the umbrella in the header is for what waits (lit) only; the lip is the way in otherwise', () => {
    expect(header).toContain("data-lit={waiting ? '' : undefined}");
    expect(css).toMatch(/data-posture='medium'\] \.header \[aria-label='Talk to your tiffin agent'\]:not\(\[data-lit\]\)[^{]*\{[^}]*display: none/);
  });
});

// A key meant for what is being written, or for the browser, is not the stage's (a text area turned the page under the typing).
describe('a key turns the page only when nothing else is its', () => {
  const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
  const e = (target: unknown, over: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean }> = {}) => ({ target, ctrlKey: false, metaKey: false, altKey: false, ...over });
  it('not while writing: a field, a text area, a list or an editable block', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) expect(turnsPage(e({ tagName }))).toBe(false);
    expect(turnsPage(e({ tagName: 'DIV', isContentEditable: true }))).toBe(false);
  });
  it('not with a modifier: Alt and the left arrow is the browser going back', () => {
    for (const m of ['ctrlKey', 'metaKey', 'altKey'] as const) expect(turnsPage(e({ tagName: 'BODY' }, { [m]: true }))).toBe(false);
  });
  it('anywhere else on the stage it does', () => {
    expect(turnsPage(e({ tagName: 'BODY' }))).toBe(true);
    expect(turnsPage(e(null))).toBe(true);
  });
  it('the pages ask it', () => {
    expect(pages).toContain('turnsPage(e)');
  });
});

// Owner 12-11: the side clicked last has the arrows. A click in the talk gives it the keys, and it scrolls; the stage stays.
describe('a click in the talk gives it the arrows', () => {
  const inside = { tagName: 'DIV', closest: (q: string) => (q === '.curtain' ? {} : null) };
  const outside = { tagName: 'DIV', closest: () => null };
  const e = (target: unknown) => ({ target, ctrlKey: false, metaKey: false, altKey: false });
  const k = (key: string, talk: boolean) => ({ key, mod: false, editing: false, line: true, talk });
  it('a key in the talk is the talk’s', () => {
    expect(inTalk(inside)).toBe(true);
    expect(inTalk(outside)).toBe(false);
    expect(inTalk(null)).toBe(false);
  });
  it('the page does not turn under it, and the line does not step', () => {
    expect(turnsPage(e(inside))).toBe(false);
    expect(turnsPage(e(outside))).toBe(true);
    expect(keyDoes(k('ArrowRight', true), 'open', PANEL.expanded, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', false), 'open', PANEL.expanded, true)).toBe('next');
  });
  it('Escape still folds it from inside', () => {
    expect(keyDoes(k('Escape', true), 'open', PANEL.expanded, true)).toBe('fold');
  });
  it('the talk takes the keys when clicked, and the app asks where the key landed', () => {
    expect(curtainSrc).toMatch(/className="talk col" ref=\{talk\} tabIndex=\{-1\}/);
    expect(app).toContain('talk: inTalk(e.target)');
  });
});
