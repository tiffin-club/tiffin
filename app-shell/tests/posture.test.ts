import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { EXPANDED_FROM, PANEL, STAGE, across, inTalk, keyDoes, postureOf, stageOf, turnsPage } from '../web/src/posture.js';

const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const curtainSrc = readFileSync(new URL('../web/src/Curtain.tsx', import.meta.url), 'utf8');
const header = readFileSync(new URL('../web/src/Header.tsx', import.meta.url), 'utf8');
const viewport = readFileSync(new URL('../web/src/viewport.ts', import.meta.url), 'utf8');
const composer = readFileSync(new URL('../web/src/Composer.tsx', import.meta.url), 'utf8');

describe('the window decides where the talk lives, not the device', () => {
  it('the talk docks at the side only where the stage keeps a phone’s width beside it', () => {
    expect(postureOf(STAGE + PANEL.medium - 1, 600)).toEqual({ posture: 'compact', panel: 0 });
    expect(postureOf(STAGE + PANEL.medium, 600)).toEqual({ posture: 'medium', panel: PANEL.medium });
  });
  it('an iPhone, a folded phone and an iPad in a third of a split view keep the curtain from the top', () => {
    for (const w of [320, 393, 440, 507, 678]) expect(postureOf(w, 900)).toEqual({ posture: 'compact', panel: 0 });
  });
  it('a tablet held upright keeps the curtain, as a phone does: an iPad mini, an iPad Air, the Duo opened upright', () => {
    for (const [w, h] of [[744, 1133], [820, 1180], [834, 1194], [669, 951]] as const) expect(postureOf(w, h), `${w}x${h}`).toEqual({ posture: 'compact', panel: 0 });
  });
  it('the same tablet on its side docks the talk beside the page', () => {
    expect(postureOf(951, 669)).toEqual({ posture: 'medium', panel: PANEL.medium });
    for (const [w, h] of [[1133, 744], [1180, 820]] as const) expect(postureOf(w, h)).toEqual({ posture: 'expanded', panel: PANEL.expanded });
  });
  it('an iPad mini on its side, a bigger iPad and a browser window get the wider panel, upright or not', () => {
    for (const w of [EXPANDED_FROM, 1133, 1440, 2560]) expect(postureOf(w, 800)).toEqual({ posture: 'expanded', panel: PANEL.expanded });
    expect(postureOf(1024, 1366)).toEqual({ posture: 'expanded', panel: PANEL.expanded });
  });
  it('a width just under the wide step stays medium on its side', () => {
    expect(postureOf(EXPANDED_FROM - 1, 700)).toEqual({ posture: 'medium', panel: PANEL.medium });
  });
  it('the stage never gets narrower than a phone when a panel is docked', () => {
    for (let w = 300; w <= 3000; w += 7) for (const h of [500, 1200]) { const p = postureOf(w, h); if (p.panel) expect(w - p.panel).toBeGreaterThanOrEqual(STAGE); }
  });
  it('the app asks again when the window turns or is resized', () => {
    expect(viewport).toMatch(/postureOf\(innerWidth, innerHeight\)/);
    expect(viewport).toMatch(/addEventListener\('resize', set\)/);
  });
});

describe('in Focus the page has the whole screen', () => {
  it('the folded lip and the standing lean-in pill step back with the header and the rail; an open talk stays', () => {
    expect(css).toMatch(/html\[data-posture='medium'\] \.app\[data-focus\] \.curtain:not\(\[data-state='open'\]\), html\[data-posture='expanded'\] \.app\[data-focus\] \.curtain:not\(\[data-state='open'\]\) \{ opacity: 0; visibility: hidden; pointer-events: none;/);
    expect(app).toMatch(/c === 'closed' && !focusNow\.current \? 'peek' : c/);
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

describe('the arrows stay inside the tiffin; Ctrl or Cmd with them steps Mine and the Lounge (owner 12-15)', () => {
  const k = (key: string, over: Partial<{ mod: boolean; across: boolean; ground: boolean; editing: boolean; line: boolean }> = {}) => ({ key, mod: false, editing: false, line: true, ...over });
  const ctrl = (key: string, over: Partial<{ ground: boolean; editing: boolean; line: boolean }> = {}) => k(key, { mod: true, across: true, ...over });
  const dock = PANEL.medium;
  it('plain left and right on a page are the page turn\'s, never the line\'s: right does not leave for the Lounge', () => {
    for (const key of ['ArrowLeft', 'ArrowRight']) for (const c of ['closed', 'peek'] as const) for (const panel of [0, dock]) {
      expect(keyDoes(k(key), c, panel, true)).toBeNull();
      expect(keyDoes(k(key), c, panel, false)).toBeNull();
    }
  });
  it('Ctrl or Cmd with left and right steps the line (Mine\'s gallery, its page, the Lounge), with a panel docked or not', () => {
    expect(keyDoes(ctrl('ArrowLeft'), 'closed', dock, false)).toBe('previous');
    expect(keyDoes(ctrl('ArrowRight'), 'open', dock, true)).toBe('next');
    expect(keyDoes(ctrl('ArrowRight'), 'closed', 0, true)).toBe('next');
    expect(keyDoes(ctrl('ArrowLeft'), 'peek', 0, false)).toBe('previous');
  });
  it('who counts as across: Ctrl or Cmd alone, not Alt (the browser\'s back) and not Shift', () => {
    const e = (o: Partial<{ ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }>) => ({ ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...o });
    expect(across(e({ ctrlKey: true }))).toBe(true);
    expect(across(e({ metaKey: true }))).toBe(true);
    expect(across(e({}))).toBe(false);
    expect(across(e({ altKey: true }))).toBe(false);
    expect(across(e({ ctrlKey: true, altKey: true }))).toBe(false);
    expect(across(e({ metaKey: true, shiftKey: true }))).toBe(false);
    expect(keyDoes(k('ArrowLeft', { mod: true }), 'closed', dock, true)).toBeNull();
  });
  it('on Mine\'s gallery, where no page is open, plain right opens the page; plain left does nothing', () => {
    expect(keyDoes(k('ArrowRight', { ground: true }), 'closed', dock, true)).toBe('next');
    expect(keyDoes(k('ArrowLeft', { ground: true }), 'closed', dock, true)).toBeNull();
    expect(keyDoes(ctrl('ArrowLeft', { ground: true }), 'closed', dock, true)).toBe('previous');
  });
  it('up and down are the page\'s own: not this one\'s, Ctrl or not', () => {
    expect(keyDoes(k('ArrowUp'), 'closed', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowDown'), 'closed', dock, true)).toBeNull();
    expect(keyDoes(ctrl('ArrowDown'), 'closed', dock, true)).toBeNull();
  });
  it('from inside a page too: Ctrl or Cmd with an arrow goes on to the app, held as it was', () => {
    const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(pages).toContain("dispatchEvent(new KeyboardEvent('keydown', { key: m.key, ctrlKey: m.across === true }))");
    const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
    expect(bridge).toContain('say({ tiffin: "key", key: k, across: true })');
    expect(app).toContain('across: across(e)');
    expect(app).toContain("ground: floor === 'gallery'");
  });
  it('not under an open curtain, not where a tab has no line, not in a field', () => {
    expect(keyDoes(ctrl('ArrowRight'), 'open', 0, true)).toBeNull();
    expect(keyDoes(ctrl('ArrowRight', { line: false }), 'closed', dock, true)).toBeNull();
    expect(keyDoes(ctrl('ArrowRight', { editing: true }), 'open', dock, true)).toBeNull();
    expect(keyDoes(k('ArrowRight', { ground: true, editing: true }), 'closed', dock, true)).toBeNull();
  });
  it('the rail stands upright where the panel docks, floating over a stage that keeps the whole width', () => {
    expect(css).toMatch(/data-posture='medium'\] \.tiffins[^{]*\{[^}]*flex-direction: column[^}]*\}/);
    expect(css).toMatch(/data-posture='medium'\] \.tiffins[^{]*\{[^}]*overflow-y: auto/);
    expect(css).not.toMatch(/data-posture='[a-z]+'\] \.stage[^{]*\{[^}]*left:/);
    expect(app).toMatch(/moveOf\(tab, floor/);
  });
});

describe('beside the stage, the talk is not a button: its folded edge stays hanging under the header', () => {
  const docked = "html\\[data-posture='medium'\\] \\.curtain\\[data-state='closed'\\]";
  it('closed, the panel leaves its lip in the header’s row, and the stage is not pushed for a lean-in', () => {
    expect(css).toMatch(new RegExp(docked + "[^{]*\\{[^}]*translateY\\(calc\\(-100% \\+ var\\(--safe-top\\) \\+ \\d+px\\)\\)"));
    expect(app).not.toMatch(/curtain === 'peek' && panel === 0/);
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
  const k = (key: string, talk: boolean) => ({ key, mod: true, across: true, editing: false, line: true, talk });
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
