import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Beside the stage (posture.ts) the folded panel left a breathing "Agents" pill in the header's row, the brightest thing on a
 * computer, and its one way to close was a grip at the foot with the same word (owner 12-22: "에이전트 기능 ... 메인은 아닌데",
 * "항상 저 창은 열려있나요?"). The agents are a button as on a phone now, and the panel is closed at its head.
 */
const read = (p: string): string => readFileSync(new URL(`../web/src/${p}`, import.meta.url), 'utf8');
const css = read('styles.css'), curtain = read('Curtain.tsx');

describe('the agents\' panel beside the stage', () => {
  it('is gone while it is folded: nothing hangs, breathes or takes a touch', () => {
    expect(css).not.toMatch(/data-posture='(medium|expanded)'\][^{]*\.curtain(\[data-state='closed'\]|:not\(\[data-state='open'\]\))/);
    expect(curtain).toMatch(/\{state === 'peek' && <button className="peek-hit"/);
    expect(curtain).toMatch(/aria-hidden=\{state === 'closed'\}/);
  });
  it('is opened by the header\'s button at every width', () => {
    expect(css).not.toMatch(/\[aria-label='Connect your agents'\][^{]*\{[^}]*display: none/);
  });
  it('says its name and closes at its head, and has no grip', () => {
    expect(curtain).toMatch(/\{docked \? <button className="round tap" type="button" data-sound="none" aria-label="Close" onClick=\{\(\) => onState\('closed'\)\}><Close \/><\/button> : <span className="spacer" \/>\}/);
    expect(curtain).toMatch(/docked && last\?\.step === 'home' \? <b>\{chromeWords\(ko\)\.ask\}<\/b>/);
    expect(css).toMatch(/html\[data-posture='medium'\] \.grip, html\[data-posture='expanded'\] \.grip \{ display: none; \}/);
  });
  it('is as tall as what it holds, as the comments beside it are, and never past the foot of the screen', () => {
    const body = /html\[data-posture='expanded'\] \.curtain-body \{([^}]*)\}/.exec(css)?.[1] ?? '', say = /^\.comments\[data-docked\] \{([^}]*)\}/m.exec(css)?.[1] ?? '', most = 'max-height: calc(100dvh - var(--safe-top) - var(--safe-bottom) - 16px);';
    for (const r of [body, say]) { expect(r).toContain(most); expect(r).toContain('border-radius: var(--r-l);'); expect(r).not.toMatch(/(?<!max-)height: 100%/); }
    expect(css).toMatch(/^\.comments\[data-docked\] \.c-list \{ flex: 0 1 auto;/m);
  });
  // On an upright tablet the wordmark sat to the left of the dial under it: the row undid its column's own centring.
  it('keeps its head in the middle of its column', () => {
    expect(css).toMatch(/^\.curtain-top \{[^}]*padding: 0 calc\(var\(--gutter\) - 12px\); \}/m);
    expect(css).not.toMatch(/\.curtain-top \{[^}]*margin-left/);
  });
});
