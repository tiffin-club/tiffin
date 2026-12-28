import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GREET_MS, mayGreet, nobodyIn } from '../web/src/opening/when.js';
import { splash } from '../web/src/splash.js';

const read = (f: string): string => readFileSync(new URL('../web/src/' + f, import.meta.url), 'utf8');
const app = read('App.tsx'), page = read('opening/SignIn.tsx'), ringed = read('opening/ring.ts'), css = read('opening/signin.css'), sounds = read('opening/notes.ts');

describe('when the sign-in is the first screen', () => {
  const fresh = { kept: false, link: false, errand: false, back: false };
  const out = { person: null, joining: null, age: null, google: true, test: false };
  it('may be, only on a device that has not opened tiffin, for whoever came by no link and for no errand', () => {
    expect(mayGreet(fresh)).toBe(true);
    for (const k of ['kept', 'link', 'errand', 'back'] as const) expect([k, mayGreet({ ...fresh, [k]: true })]).toEqual([k, false]);
  });
  it('is, only where nobody is signed in or half way in, and there is a way in', () => {
    expect(nobodyIn(out)).toBe(true);
    expect(nobodyIn({ ...out, google: false, test: true })).toBe(true);
    expect(nobodyIn({ ...out, person: { name: 'A', googleName: 'A', email: '', picture: '', topics: [] } })).toBe(false);
    // Back from Google, an account still to agree to: the birth date and the agreement are not covered.
    expect(nobodyIn({ ...out, joining: { name: 'A', email: '' } })).toBe(false);
    expect(nobodyIn({ ...out, asking: { email: '', state: 'asked' } })).toBe(false);
    expect(nobodyIn({ ...out, age: 'no' })).toBe(false);
    expect(nobodyIn({ ...out, google: false })).toBe(false);
  });
  it('asks what is kept, the link, the errand and what they come back from', () => {
    expect(app).toContain("mayGreet({ kept: keptOf(localStorage.getItem(LOUNGE)).length > 0 || localStorage.getItem(GREETED) !== null, link: sharedPage !== null || stoodAt !== null, errand: toAgents || linkHeld() !== null, back: Object.values(arrival).some(Boolean) })");
    expect(app).toMatch(/if \(mayBeFirst && nobodyIn\(m\)\)/);
  });
});

describe('the mark waits for what stands under it', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  it('held, it stays though the page is in and its time is up, and goes once the wait ends', async () => {
    const lift = vi.fn(), s = splash(lift);
    let known = (): void => undefined;
    s.hold(new Promise<void>((r) => { known = r; }));
    s.now(); vi.advanceTimersByTime(3000);
    expect(lift).not.toHaveBeenCalled(); expect(s.gone()).toBe(false);
    known(); await vi.advanceTimersByTimeAsync(0);
    expect(lift).toHaveBeenCalledTimes(1); expect(s.gone()).toBe(true);
  });
  it('a wait that ends first leaves the mark to the page', async () => {
    const lift = vi.fn(), s = splash(lift);
    s.hold(Promise.resolve()); await vi.advanceTimersByTimeAsync(0);
    expect(lift).not.toHaveBeenCalled();
    s.now(); expect(lift).toHaveBeenCalledTimes(1);
  });
  it('gives up in time, and the sign-in never takes the place of a Lounge that shows', () => {
    expect(GREET_MS).toBeLessThanOrEqual(4000);
    expect(app).toMatch(/window\.setTimeout\(\(\) => settle\.current\(\), GREET_MS\)/);
    expect(app).toMatch(/if \(!lift\.current\?\.gone\(\)\) setSigning\(\{ Page: x\.default, first: true \}\)/);
  });
});

describe('the sign-in screen', () => {
  it('is where whatever needs an account leads, with the page they came for kept, and the curtain where its code does not come', () => {
    expect(app).toMatch(/if \(step === 'hello' && \(me\?\.google \|\| me\?\.test\)\) signIn\(\); else setCurtain\('open'\)/);
    expect(app).toMatch(/setSigning\(\{ Page: m\.default, first: false \}\), \(\) => setCurtain\('open'\)\)/);
    expect(app).toMatch(/const way = steps\.hello!\.choices\?\.\[0\]/);
  });
  it('has the app under it at rest and out of reach, and no notice or reload over it', () => {
    expect(app).toMatch(/<div className="app" inert=\{Boolean\(signing && way \|\| joining\)\}/);
    expect(app).toMatch(/quiet=\{focus [^}]*\|\| signing !== null\}/);
    expect(app).toMatch(/const greets = Boolean\(me && !me\.person\) && .* && !unknown && !signing && /);
    expect(app).toMatch(/sheet: more \|\| said \|\| sheetOf \|\| signing !== null \}\);\n  useEffect/);
  });
  it('is left by its button, Escape or the system\'s back', () => {
    expect(page).toContain('aria-label="Close"');
    expect(page).toMatch(/e\.key === 'Escape'\) \{ e\.stopImmediatePropagation\(\); close\.current\(\); \}/);
    expect(page).toMatch(/backCloses\(\(\) => close\.current\(\)\)/);
  });
  it('says one line and one way in: no picture, no sentence', () => {
    expect(page).toContain('<h1 ref={title}>Make your artifact alive</h1>');
    expect(page).not.toMatch(/<img\b|<p\b|<small\b|<video\b/);
    expect(read('opening/draw.ts') + read('opening/objets.ts')).not.toMatch(/\.(png|jpe?g|webp|gif|mp4)\b|new Image|texImage2D/);
  });
  it('is quiet until a touch that is not on the way in or out, and one press turns it off', () => {
    expect(page).toMatch(/onPointerUp=\{\(e\) => \{ if \(!quiet && !\(e\.target as Element\)\.closest\('a, button'\)\) played\.current\?\.wake\(\); \}\}/);
    expect(page).toContain('aria-label="Sound"');
    // The file is asked for in that touch, never before it.
    expect(sounds.match(/fetch\(/g)).toHaveLength(1);
    expect(sounds.indexOf('fetch(')).toBeGreaterThan(sounds.indexOf('wake: () =>'));
  });
  it('has a sound of its own that ends with it: the app\'s is not woken (sound-off.test.ts)', () => {
    expect(page + sounds).not.toMatch(/from '\.\.\/sound\//);
    expect(sounds).toMatch(/stop: \(\) => \{[^\n]*was\.close\(\)/);
  });
  it('stands whole and still with less motion, and without its ring where nothing can draw it', () => {
    expect(page).toMatch(/calm: matchMedia\('\(prefers-reduced-motion: reduce\)'\)\.matches/);
    expect(ringed).toMatch(/if \(whole \|\| calm \|\| !S\) set\(\)/);
    expect(ringed).toMatch(/webglcontextlost/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
  it('gives back its frames, its listeners and its graphics when it goes', () => {
    expect(ringed).toMatch(/cancelAnimationFrame\(raf\); look\.disconnect\(\); fits\.disconnect\(\);.*s\?\.end\(\)/);
  });
  it('has targets of 44 px and more, and a finger stirs its water every way: only the pinch that brings the page near is the browser\'s', () => {
    expect(css).toMatch(/\.signin-end button \{ width: 44px; height: 44px;/);
    expect(css).toMatch(/\.signin-go \{[^}]*height: 56px;/);
    expect(css).toMatch(/\.signin > canvas \{[^}]*touch-action: pinch-zoom;/);
  });
  it('keeps clear of the sides a phone keeps for itself (iPhone Duo, a phone turned), the name and its line still in the middle', () => {
    expect(css).toMatch(/\.signin-copy \{ --side: max\(24px, calc\(env\(safe-area-inset-left\) \+ 8px\), calc\(env\(safe-area-inset-right\) \+ 8px\)\);[^}]*left: var\(--side\); right: var\(--side\);/);
    expect(css).toMatch(/\.signin-end \{[^}]*right: max\(12px, calc\(env\(safe-area-inset-right\) \+ 4px\)\);/);
  });
  it('puts the name where the header\'s mark is, and level with the ✕ over a work, whose header is hidden', () => {
    expect(page).toMatch(/if \(!its\.checkVisibility\?\.\(\{ opacityProperty: true, visibilityProperty: true \}\)\) at\.y = end\.y \+ \(end\.height - at\.height\) \/ 2;/);
    // Asked again whenever the screen changes its size.
    expect(ringed).toContain('top: top?.() ?? { s: hw / BOX.w, x: 24, y: Math.max(8, safe) + 26 - hw * BOX.h / BOX.w / 2 }');
  });
});
