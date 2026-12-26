import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * Owner 12-23: "마인에서 한번 포커스 되면 액션레일을 켜지를 못하겠는것". A page's own taps (a button, a game below its top
 * edge) are never said to the app, so on such a page nothing brought the rail back. A faint ⋯ beside the ✕ does, whatever
 * the page is; it is there only while the rail is not.
 */
const read = (p: string): string => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../web/src/App.tsx'), css = read('../web/src/styles.css');

describe('the ⋯ beside Focus’s ✕', () => {
  it('brings the rail as a tap on the page does', () => {
    expect(app).toMatch(/<button className="focus-more tap" type="button" aria-label="Show actions" data-on=\{focus && page && !closed \? '' : undefined\}[^\n]*onClick=\{\(\) => \{ setCalled\(true\); setChrome\(true\); \}\}><i><Ellipsis \/><\/i><\/button>/);
  });
  it('is there only while the rail is away: hidden by default, faint when the chrome is off or a rail over words waits for a tap', () => {
    expect(css).toMatch(/^\.focus-more \{[^}]*width: 44px; height: 44px;[^}]*opacity: 0; visibility: hidden; pointer-events: none;/m);
    expect(css).toMatch(/\.app\[data-chrome='off'\] \.focus-more\[data-on\], \.app\[data-focus\]:not\(\[data-called\]\):has\(\.rail\[data-over\]\):not\(:has\(\.place:not\(\[data-short='none'\]\)\)\) \.focus-more\[data-on\] \{ opacity: var\(--faint-mark\); visibility: visible; pointer-events: auto;/);
  });
  it('stands beside the ✕, and goes with it under the pause menu, the More menu and a scene below', () => {
    expect(css).toMatch(/^\.focus-more \{[^}]*bottom: calc\(var\(--safe-bottom\) \+ 20px\); left: calc\(max\(12px, calc\(env\(safe-area-inset-left\) \+ 4px\)\) \+ 44px\);/m);
    expect(css).toMatch(/\.app:has\(\.pause\) :is\(\.rail, \.place, \.focus-exit, \.focus-pause, \.focus-more, \.focus-say, \.focus-ask\) \{ opacity: 0 !important; pointer-events: none !important; \}/);
    expect(css).toMatch(/:root:has\(\.more-menu\) :is\(\.focus-more, \.focus-say, \.focus-ask\) \{ opacity: 0; pointer-events: none; \}/);
    expect(css).toMatch(/\.scene\[data-under\] :is\(\.rail, \.place, \.focus-exit, \.focus-pause, \.focus-more, \.focus-say, \.focus-ask, \.focus-grip\)/);
  });
  it('rises with the ✕ when the page has words at the foot, with what stands beside it, measured as one mark', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/w: \(end && e\.classList\.contains\('focus-exit'\) \? end\.offsetLeft \+ end\.offsetWidth - e\.offsetLeft : e\.offsetWidth\)/);
    expect(pages).toMatch(/if \(e\.classList\.contains\('focus-exit'\)\) for \(const m of \[more, says\]\) m\?\.style\.setProperty\('--foot-up', up\[i\] \+ 'px'\);/);
  });
});
