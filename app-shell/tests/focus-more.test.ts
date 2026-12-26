import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-23: "마인에서 한번 포커스 되면 액션레일을 켜지를 못하겠는것". A page's own taps (a button, a game below its top
 * edge) are never said to the app, so on such a page nothing brought the rail back. A faint ⋯ beside the ✕ does, whatever
 * the page is; it is there only while the rail is not, just where the rail keeps its own ⋯ (owner 12-26).
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../web/src/App.tsx'), css = read('../web/src/styles.css');

describe('the ⋯ of Focus, for the rail', () => {
  it('brings the rail as a tap on the page does', () => {
    expect(app).toMatch(/<button className="focus-more tap" type="button" aria-label="Show actions" data-on=\{focus && page && !closed \? '' : undefined\}[^\n]*onClick=\{\(\) => \{ setCalled\(true\); setChrome\(true\); \}\}><i><Ellipsis \/><\/i><\/button>/);
  });
  it('is there only while the rail is away: hidden by default, faint when the chrome is off or a rail over words waits for a tap', () => {
    expect(css).toMatch(/^\.focus-more \{[^}]*width: 44px; height: 44px;[^}]*opacity: 0; visibility: hidden; pointer-events: none;/m);
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.focus-more\[data-on\], \.app\[data-focus\]:not\(\[data-called\]\):has\(\.rail\[data-over\]\):not\(:has\(\.place:not\(\[data-short='none'\]\)\)\) \.focus-more\[data-on\] \{ opacity: var\(--faint-mark\); visibility: visible; pointer-events: auto;/);
  });
  it('stands where the rail keeps its own ⋯, on a phone and on a wide screen, and goes under the pause menu, the More menu and a scene below', () => {
    expect(css).toMatch(/^\.focus-more \{[^}]*bottom: calc\(var\(--safe-bottom\) \+ 20px\); right: max\(14px, calc\(env\(safe-area-inset-right\) \+ 6px\)\);/m);
    // The rail is 48 wide and its last button 48 high: the middles are one.
    expect(css).toMatch(/^\.rail \{[^}]*right: max\(12px, calc\(env\(safe-area-inset-right\) \+ 4px\)\); bottom: calc\(var\(--safe-bottom\) \+ 18px\);/m);
    expect(css).toMatch(/@media \(min-width: 720px\) \{ \.focus-more \{ right: 18px; \} \.rail \{ right: 16px; bottom: calc\(var\(--safe-bottom\) \+ 14px\); padding: 4px 0;/);
    expect(css).toMatch(/\.app:has\(\.pause\) :is\(\.rail, \.place, \.focus-exit, \.focus-pause, \.focus-more, \.focus-say, \.focus-ask\) \{ opacity: 0 !important; pointer-events: none !important; \}/);
    expect(css).toMatch(/:root:has\(\.more-menu\) :is\(\.focus-more, \.focus-say, \.focus-ask\) \{ opacity: 0; pointer-events: none; \}/);
    expect(css).toMatch(/\.scene\[data-under\] :is\(\.rail, \.place, \.focus-exit, \.focus-pause, \.focus-more, \.focus-say, \.focus-ask\)/);
  });
  it('rises with the ✕ when the page has words at the foot, with what stands beside it, measured as one mark', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/w: e\.classList\.contains\('focus-exit'\) && end \? end - e\.offsetLeft : e\.offsetWidth/);
    expect(pages).toMatch(/if \(e\.classList\.contains\('focus-exit'\)\) for \(const m of \[mic, asks\]\) m\?\.style\.setProperty\('--foot-up', up\[i\] \+ 'px'\);/);
  });
});
