import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TONES, TONE_KEY, TONE_NAMES, toneOf } from '../web/src/tone.js';

/*
 * The tone (owner 12-09): "what dark tone would people like?" Dark as in a furnished room (walnut, forest, bordeaux, petrol), colour you can see, not near-black. The four are all offered, right after the yes
 * that starts a person's tiffin, and later in their profile. A tap recolours the app at once, so the choice is seen.
 */
const read = (f: string): string => readFileSync(new URL(`../web/${f}`, import.meta.url), 'utf8');
const css = read('src/styles.css'), html = read('index.html'), app = read('src/App.tsx'), profile = read('src/Profile.tsx');
const VARS = ['--deep', '--page', '--card', '--raised'] as const;
const tone = (name: string): Record<string, string> => {
  const body = css.match(new RegExp(`^\\[data-tone='${name}'\\] \\{([^}]*)\\}`, 'm'))?.[1] ?? '';
  return Object.fromEntries([...body.matchAll(/(--[a-z]+): (#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
};
const root = (): Record<string, string> => Object.fromEntries([...(css.match(/^:root \{([^}]*)\}/m)?.[1] ?? '').matchAll(/(--[a-z0-9]+): (#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
const lum = (hex: string): number => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};
const contrast = (a: string, b: string): number => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05); };

describe('the tones', () => {
  it('are four, each a name for a screen reader and a full set of surfaces', () => {
    expect(TONES).toEqual(['walnut', 'forest', 'bordeaux', 'petrol']);
    for (const t of TONES) {
      expect(TONE_NAMES[t]).toBeTruthy();
      expect(Object.keys(tone(t)).sort()).toEqual([...VARS].sort());
    }
  });

  it('make walnut the default the app starts in, and anything unknown falls back to it', () => {
    for (const v of VARS) expect(tone('walnut')[v]).toBe(root()[v]);
    expect(toneOf('forest')).toBe('forest');
    expect(toneOf('hotpink')).toBe('walnut');
    expect(toneOf(null)).toBe('walnut');
  });

  it('keep the text readable on their bubbles and cards', () => {
    const { '--t1': t1, '--t2': t2, '--t3': t3 } = root();
    for (const t of TONES) {
      const s = tone(t);
      expect(contrast(t1!, s['--raised']!), `${t} t1 on bubble`).toBeGreaterThan(7);
      expect(contrast(t2!, s['--raised']!), `${t} t2 on bubble`).toBeGreaterThan(4.5);
      expect(contrast(t3!, s['--card']!), `${t} t3 on card`).toBeGreaterThan(3.5);
    }
  });

  it('step up in light from the deepest to the bubble, in every tone', () => {
    for (const t of TONES) { const s = tone(t); const l = VARS.map((v) => lum(s[v]!)); expect(l).toEqual([...l].sort((a, b) => a - b)); }
  });

  it('are set before the page paints, from the key the app saves them under', () => {
    expect(html).toContain(`localStorage.getItem('${TONE_KEY}')`);
    expect(html).toContain('document.documentElement.dataset.tone');
  });
});

describe('where a person chooses', () => {
  it('right after the yes that starts their tiffin, before what they want more of', () => {
    expect(app).toMatch(/advance\('Agreed', 'tone'\)/);
    expect(app).toMatch(/tone: \{[^\n]*body: <Tones \/>[^\n]*go: 'about'/);
  });
  it('and again in their profile', () => {
    expect(profile).toMatch(/<Tones \/>/);
  });
  it('as swatches of three steps of colour, ringed in white when chosen (the accent would cover the colour), with no words on them', () => {
    expect(css).toMatch(/^\.tones button\[aria-checked='true'\] \{[^}]*outline-color: var\(--t1\)/m);
    expect(read('src/Tones.tsx')).not.toMatch(/>[A-Za-z]+<\/button>/);
  });
});
