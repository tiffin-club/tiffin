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
    expect(app).toMatch(/<button className="focus-more held tap" type="button" aria-label="More" data-on=\{[^\n]*onClick=\{[^\n]*<i><Ellipsis \/><\/i><\/button>/);
  });
  it('is there whenever the work has the screen, and only then: hidden by default, gone once the work is set back and the rail stands there', () => {
    expect(css).toMatch(/^\.held \{[^}]*opacity: 0; visibility: hidden; pointer-events: none;/m);
    expect(css).toMatch(/\.held\[data-on\], \.focus-hand \{ opacity: 1; visibility: visible; pointer-events: auto;/);
    expect(css).toMatch(/\.app\[data-back\] :is\(\.focus-more, \.focus-hand\) \{ opacity: 0; visibility: hidden; pointer-events: none; \}/);
  });
  it('stands where the rail keeps its own ⋯, on a phone and on a wide screen, and goes under the pause menu, the More menu and a scene below', () => {
    expect(css).toMatch(/^\.focus-more \{ top: var\(--head-y\); right: 16px; width: 48px; height: 48px; \}/m);
    expect(css).toMatch(/\.app:has\(\.pause\) :is\(\.rail, \.place, \.vers, \.focus-exit, \.focus-hand, \.reel-name, \.focus-pause, \.focus-more, \.focus-say, \.focus-ask\) \{ opacity: 0 !important; pointer-events: none !important; \}/);
    expect(css).toMatch(/:root:has\(\.more-menu\) :is\(\.focus-exit, \.focus-pause, \.focus-hand, \.reel-name, \.focus-more, \.focus-say, \.focus-ask\) \{ opacity: 0; pointer-events: none; \}/);
    expect(css).toMatch(/\.scene\[data-under\] :is\(\.rail, \.place, \.vers, \.focus-exit, \.focus-hand, \.reel-name, \.focus-pause, \.focus-more, \.focus-say, \.focus-ask\)/);
  });
  it('the marks at the foot rise when the page has words there, the line with Pause and the hand as one mark', () => {
    const pages = read('../web/src/Pages.tsx');
    expect(pages).toMatch(/say\?\.style\.setProperty\('--foot-up', up\[1\] \+ 'px'\)/);
    expect(pages).toMatch(/for \(const e of left\) e\.style\.setProperty\('--foot-up', up\[0\] \+ 'px'\);/);
  });
});
