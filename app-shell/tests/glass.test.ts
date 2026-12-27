// The glass that bends what stands behind it (owner: it bends while a work plays too; one flat skin with one hair of light).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FRAG, GL } from '../web/src/glass.js';

const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('the bending glass', () => {
  it('draws nothing where no glass stands, so the work under it stays itself', () => {
    expect(FRAG).toContain('void main() {');
    const main = FRAG.slice(FRAG.indexOf('void main() {'));
    expect(main).toContain('vec4 o = vec4(0.);');
    expect(main).not.toContain('o = vec4(ground(p, 0.) * k, k)');
    expect(main).not.toContain('o.rgb *= 1.');
  });
  it('is one skin with one hair of light', () => { expect(FRAG.match(/single hair of light/g)).toHaveLength(1); expect(GL).toEqual({ z: 0, q: 1 }); });
  it('asks only for what is in sight, hears the work\'s frame alone, and gives up on a slow device', () => {
    const ts = read('../web/src/leadglass.ts');
    expect(ts).toContain("on = f && seen && !slow && !document.hidden ? f : null;");
    expect(ts).toContain('e.source !== work.contentWindow');
    expect(ts).toContain('>= 45');
    // One slow stretch while the app and the work are still loading is not a slow device.
    expect(ts).toContain('windows++ > 0'); expect(ts).toContain('++under >= 2');
    // A see-through canvas leaves no trail: the cover is laid again under each piece.
    expect(ts).toContain('g.clearRect(x, y, w, h)');
  });
  it('keeps the plain glass until a picture is drawn, and gives way to it again over a work that plays', () => {
    const css = read('../web/src/styles.css');
    expect(css).toContain('.slot[data-glass] .lead-play::before { display: none; }');
    // Waiting for the first piece, the glass over the cover stays: only a work that cannot be read gets the plain one.
    expect(css).not.toContain(':not([data-glass-live])');
    expect(css).toContain('.slot[data-glass-plain] .glass { display: none; }');
    expect(css).toContain('.slot[data-glass-plain] .lead-play::before { display: block; }');
    expect(css).toMatch(/\.glass \{[^}]*pointer-events: none/);
  });
});

describe("the first card as measured against the design", () => {
  const css = read('../web/src/styles.css');
  it("stands 8px further under the phone's status bar", () => { expect(css).toContain('.header { top: calc(var(--safe-top) + 8px); height: 0; grid-template-rows: 0; }'); expect(css).toContain('.app { --head: 60px; }'); });
  it('keeps its picture sharp on a wide screen, with its line set tight and its dots at 20', () => {
    expect(css).toContain('.work:first-child .slot[data-lead] > .card::before { content: none; }');
    expect(css).toContain('.work:first-child .work-line { letter-spacing: -.015em; }');
    expect(read('../web/src/icons.tsx')).toContain('export const LeadMore = (): JSX.Element => <svg width="20" height="20"');
  });
  it('has no second Comments button over itself', () => { expect(read('../web/src/App.tsx')).toContain('(beside || about.id !== leadId)'); });
});

describe('the plain glass, where bending is given up', () => {
  const ts = read('../web/src/leadglass.ts'), css = read('../web/src/styles.css');
  it('comes only when the device is slow or no piece has come in three seconds, and goes with the first that does', () => {
    expect(ts).toContain("slot.dataset.glassPlain = ''; }, 3000)");
    expect(ts).toContain("slow = true; meter = 0; slot.dataset.glassPlain = '';");
    expect(ts).toContain('clearTimeout(wait); delete slot.dataset.glassPlain;');
  });
  it('is the design\'s, in the light and in the dark', () => {
    expect(css).toMatch(/\.lead-play::before \{[^}]*background: rgb\(34 34 36 \/ \.62\);[^}]*backdrop-filter: blur\(8px\) saturate\(1\.8\)/);
    expect(css).toContain(":root[data-look='light'] .slot[data-glass-plain] .lead-play, :root[data-look='light'] .slot:not([data-glass]) .lead-play { color: #161614; }");
    expect(css).toContain(":root[data-look='light'] .lead-play::before { background: rgb(255 255 255 / .62); }");
  });
});
