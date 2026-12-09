import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Light mode (owner 12-09). The app follows the phone's own setting: no switch to find, nothing to say. Colours are
 * tokens; the light set replaces them under prefers-color-scheme. What sits over a page or a camera (the header, the
 * notice, the player) is made for dark whatever the phone says, so those keep the dark set.
 */
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../web/index.html', import.meta.url), 'utf8');
const light = css.match(/@media \(prefers-color-scheme: light\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
const darkRule = css.match(/^([^{}\n]*)\{[^}]*--deep: #0f0f10[^}]*\}/m)?.[1] ?? '';

describe('light mode', () => {
  it('replaces the surface and ink tokens when the phone is light', () => {
    for (const t of ['--deep', '--page', '--card', '--raised', '--t1', '--t2', '--t3', '--ink', '--on-t1', '--accent', '--line', '--knob', '--well', '--red']) {
      expect(light, t).toMatch(new RegExp(`${t}:`));
    }
    expect(light).toMatch(/color-scheme: light/);
  });

  it('keeps raw greys out of the rules: they are tokens', () => {
    const rules = css.replace(/\{[^}]*--deep: #0f0f10[^}]*\}/, '').replace(light, '');
    for (const raw of ['#141414', '#2a2a2d', '#3a3a3e', '#ff8f80', '#d6d8dd', 'rgba(237, 237, 237']) {
      expect(rules, raw).not.toContain(raw);
    }
  });

  it('keeps what sits over a page, a clip or a camera on the dark set', () => {
    for (const sel of ['.header', '.notice', '.pcurtain', '.visual']) expect(darkRule, sel).toContain(sel);
  });

  it('paints the opening and the status bar for both', () => {
    expect(html).toMatch(/<meta name="theme-color" content="#0f0f10" media="\(prefers-color-scheme: dark\)">/);
    expect(html).toMatch(/<meta name="theme-color" content="#[0-9a-f]{6}" media="\(prefers-color-scheme: light\)">/);
    expect(html).toMatch(/@media \(prefers-color-scheme: light\)[^}]*#opening/);
  });

  it('is Apple\'s grouped light: system grey ground, white groups', () => {
    expect(light).toMatch(/--deep: #f2f2f7/);
    expect(light).toMatch(/--card: #fff/);
  });

  it('gives the switch a white knob that casts a shadow, not an ink one', () => {
    expect(css).toMatch(/\.switch::after[^}]*background: var\(--knob\)/);
    expect(css).toMatch(/\.pf-switch i[^}]*background: var\(--knob\)/);
    expect(light).toMatch(/\.switch::after, \.pf-switch i \{ box-shadow/);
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
    expect(css).toMatch(/\.say\.typing i \{[^}]*background: var\(--say-ink\)/);
  });
});
