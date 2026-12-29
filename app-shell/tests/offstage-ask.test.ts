import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

/*
 * #570 ③: a page beside the stage that asked tiffin (tiffin.action) was never answered and waited out 15 s, again and again.
 * An ask is answered for the frame that asked, at once off the stage; the bridge waits 8 s at most and says why with a code;
 * the app's hold stops a page's own loop. The real browser walk is tests/offstage-ask.e2e.mjs.
 */
const pages = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
const bridge = readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8');
type Post = { postMessage: (m: unknown, o: string) => void };
const { refuse } = (await import(/* @vite-ignore */ new URL('../web/src/Pages.tsx', import.meta.url).href)) as { refuse: (m: { tiffin: string; n?: number }, to: Post, e: string) => void };

describe('an ask from a page off the stage', () => {
  it('is answered at once, not left to wait', () => {
    const to = { postMessage: vi.fn() };
    refuse({ tiffin: 'ask', n: 7 }, to, 'OFF_STAGE');
    expect(to.postMessage).toHaveBeenCalledWith({ tiffin: 'answer', n: 7, ok: false, body: { error: 'OFF_STAGE' } }, '*');
  });
  it('is answered for the frame that asked, never for the page on stage', () => {
    expect(pages).not.toMatch(/answer\(current\.id, m/);
    expect(pages).toMatch(/if \(e\.source === win\(\)\) void answer\(id, m, e\.source as Window, keys\.current\[id\]\);/);
    // The ask is handled before the gate that drops what pages off the stage say.
    expect(pages.indexOf("if (m.tiffin === 'ask' && typeof m.n === 'number')")).toBeLessThan(pages.indexOf("if (e.source !== win()) return;\n      if (m.tiffin === 'touch')"));
  });
  it('from the page a turn brings on waits for it at most 3 s, and one taken off is answered LEFT', () => {
    expect(pages).toMatch(/export const ASK_WAIT = 3000;/);
    expect(pages).toMatch(/if \(current\) settleAsks\(current\.id, 'answer'\);/);
    // A frame taken off the stage is let go by its ref (askframe.ts), which tells what waited on its page LEFT.
    expect(pages).toMatch(/frameGone\.current = \(id: string\): void => \{ settleAsks\(id, 'LEFT'\); delete srcs\.current\[id\]; \};/);
  });
});

describe('the bridge', () => {
  it('waits 8 s at most, and says why an ask failed as Error#code', () => {
    expect(bridge).toMatch(/fail\(failed\("TIMEOUT", "tiffin did not answer"\)\); \}\s*\}, 8e3\);/);
    expect(bridge).not.toMatch(/15e3/);
    expect(bridge).toMatch(/a\[1\]\(failed\(d\.body && d\.body\.error \|\| "refused"\)\)/);
  });
  it('tells the page whether it is on the stage, and answers nothing itself', () => {
    expect(bridge).toMatch(/window\.tiffinOnStage = e\.data\.on === true;\s*dispatchEvent\(new CustomEvent\("tiffinstage"/);
    expect(pages).toMatch(/postMessage\(\{ tiffin: 'stage', on: id === current\?\.id, turns: axis \}/);
  });
  it('holds a drawn page\'s own frames and animations while the app holds it, in focus only under the pause menu', () => {
    expect(bridge).toMatch(/return still \|\| \(drewOnce && typeof L === "object" && L\.paused && !inside\(\)\) \|\| \(easing && unseen && drewOnce\);/);
    expect(bridge).toMatch(/if \(gate\(\)\) gated\.push\(\[id = -\(\+\+gid\), f\]\);/);
    expect(bridge).toMatch(/if \(!gate\(\)\) ungate\(\);/);
    expect(bridge).toMatch(/animation-play-state:paused!important/);
  });
});
