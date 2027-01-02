import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Light mode. It starts from the phone's own setting and the profile's switch can change it (look.ts). Colours are
 * tokens; the light set replaces them under html[data-look='light']. What sits over a page or a camera (the header, the
 * notice, the player) is made for dark whatever the phone says, so those keep the dark set.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const light = css.match(/^:root\[data-look='light'\] \{[\s\S]*?\n\}\n(?::root\[data-look='light'\] [^\n]*\n)+/m)?.[0] ?? '';
const darkRule = css.match(/^([^{}\n]*)\{[^}]*--deep: #111112[^}]*\}/m)?.[1] ?? '';

describe('light mode', () => {
  it('replaces the surface and ink tokens when the look is light', () => {
    for (const t of ['--deep', '--page', '--card', '--raised', '--t1', '--t2', '--t3', '--ink', '--on-t1', '--accent', '--line', '--knob', '--well', '--red']) {
      expect(light, t).toMatch(new RegExp(`${t}:`));
    }
    expect(light).toMatch(/color-scheme: light/);
  });

  it('keeps raw greys out of the rules: they are tokens', () => {
    const rules = css.replace(/\{[^}]*--deep: #111112[^}]*\}/, '').replace(light, '');
    for (const raw of ['#141414', '#2a2a2d', '#3a3a3e', '#ff8f80', '#d6d8dd', 'rgba(237, 237, 237']) {
      expect(rules, raw).not.toContain(raw);
    }
  });

  it('keeps what sits over a page, a clip or a camera on the dark set', () => {
    for (const sel of ['.notice', '.pcurtain', '.visual']) expect(darkRule, sel).toContain(sel);
    // The header lies over no page and wears the ground's own, but over a link that does not open, which is dark in both.
    expect(darkRule.replace(".header:has(.tabs[data-tab='none'])", '')).not.toContain('.header');
  });

  it('paints the opening and the status bar for both', () => {
    expect(html).toMatch(/<meta name="theme-color" content="#111112">/);
    expect(readFileSync(new URL('../web/public/look.js', import.meta.url), 'utf8')).toMatch(/'#f6f6f4' : '#111112'/);
    expect(html).toMatch(/html\[data-look='light'\][^}]*#opening/);
  });

  it('is a warm near-white ground, white groups', () => {
    expect(light).toMatch(/--deep: #f6f6f4/);
    expect(light).toMatch(/--card: #fff/);
  });

  it('has one switch, a groove with a piece of glass in it, and no flat one of its own anywhere', () => {
    expect(css.match(/^\.switch \{/gm)).toHaveLength(1);
    expect(css).not.toMatch(/pf-switch|\.switch::after \{ box-shadow/);
    expect(css).toMatch(/\.switch i \{[^}]*background: var\(--knob-glass\); box-shadow: var\(--knob-edge\)/);
    // At rest too one sees through it, as far as the person set their glass. The slider's knob is the same piece.
    expect(css).toMatch(/\.switch, \.pf-slide \{ --knob-glass: rgb\(255 255 255 \/ calc\(\.34 \+ \.6 \* var\(--z, 0\)\)\)/);
    for (const f of ['Profile', 'Permissions', 'Connections']) expect(readFileSync(new URL(`../web/src/${f}.tsx`, import.meta.url), 'utf8'), f).toMatch(/<Switch \/>/);
  });

  it('draws every sheet of the same glass, whole where there is no blur', () => {
    for (const sel of ['.comments', '.may', '.pf-sheet', '.keep-sheet', '.share']) expect(css, sel).toMatch(new RegExp(`^\\${sel} \\{[^}]*background: var\\(--sheet-fill\\)[^}]*backdrop-filter: var\\(--sheet-filter\\)`, 'm'));
    expect(css).toContain('{ .comments, .may, .pf-sheet, .keep-sheet, .share { background: var(--card); } }');
  });

  it('turns the wordmark dark where it sits on a light card', () => {
    expect(light).toMatch(/\.curtain-top img[^}]*invert\(1\)/);
  });

  it('has no gold bubble: the person\'s line is light and the agent\'s graphite, the same in both modes', () => {
    expect(css).toMatch(/\.say\.me \{[^}]*background: var\(--me\); color: var\(--on-me\)/);
    expect(css).toMatch(/^\.say \{[^}]*background: var\(--say\)[^}]*color: var\(--say-ink\)/m);
    for (const t of ['--say', '--say-ink', '--me', '--on-me']) {
      expect(darkRule + css.match(/^:root, [^{]*\{([^}]*)\}/m)?.[1], t).toBeTruthy();
      expect(light, `${t} stays put in light`).not.toMatch(new RegExp(`${t}:`));
    }
    // the writing mark (the umbrella, once the dots) wears the bubble's own ink
    expect(css).toMatch(/\.brolly \.rib-out \{[^}]*fill: var\(--say-ink\)/);
  });

  it('a button in a corner is small to the eye, 40 px of glass, and hears a finger over 48', () => {
    for (const sel of ['.view-back, .view-more', '.about > .about-back']) expect(css).toContain(`${sel} {${sel.startsWith('.view') ? ' top: var(--head-y);' : ' left: var(--rim); top: var(--head-y);'} width: calc(48px * var(--q)); height: calc(48px * var(--q));`);
    const drawn = /:is\(\.view-back, \.view-more, \.about > \.about-back, \.pf-head \.pf-back\)::before \{[^}]*inset: ([\d.]+)%;[^}]*background: var\(--lg-fill\)/.exec(css);
    expect(Math.round(48 * (1 - 2 * Number(drawn?.[1]) / 100))).toBe(40);
  });
});
