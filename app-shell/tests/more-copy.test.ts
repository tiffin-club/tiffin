import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const src = readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/src/styles.css', import.meta.url), 'utf8');

/*
 * Owner 12-13, Copy link reviewed: it closed the menu and dropped a banner across the top (an empty square, "Link copied",
 * the title), far from the finger. The row that was tapped answers in its own place, by shape: its mark becomes a check,
 * then the menu goes. A banner is left only for a failure, where the address must be shown to be copied by hand.
 */
describe('Copy link answers where it was tapped', () => {
  it('the row turns into a check and the menu closes after a beat', () => {
    expect(src).toMatch(/onCopy: \(\) => Promise<boolean>/);
    expect(src).toMatch(/if \(await onCopy\(\)\) \{ setCopied\(true\); setTimeout\(onClose, COPIED_FOR\); \}/);
    expect(src).toMatch(/data-copied=\{copied \|\| undefined\}[\s\S]*?\{copied \? <Check \/> : <Copy \/>\}<\/span>\{copied \? 'Copied' : 'Copy link'\}/);
    expect(css).toMatch(/\.more-menu \.row\[data-copied\] \.row-mark \{[^}]*animation: copied/);
  });
  it('no banner when it worked; the banner, with the address, only when it did not', () => {
    const on = app.match(/onCopy=\{[\s\S]*?\}\}\n/)?.[0] ?? '';
    expect(on).not.toMatch(/'Link copied'/);
    expect(on).toMatch(/if \(!ok\) \{ setMore\(false\); notify\(\{ title: 'Link not copied', line: url/);
  });
});
