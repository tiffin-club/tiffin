import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cornerOf, DOUBLE_MS, footShrinks, isDouble, LIFT_MS, stillPress, tuckOf } from '../web/src/mini.js';

/*
 * The player as an app in the app (owner 2026-12-20: "유튜브 누르면 바로 재생되어야함 … 커튼 꽉차게 베젤없게 핸들 필요없음 …
 * 미니앱으로 플로팅"; and "닫혔을때 한줄 위에 남기때문에 … 경험이 안좋아 … 유튜브 앱인앱으로"): it plays at the tap, full width
 * with no bezel or grip, and closes into a small floating window that goes on playing, carried to any corner.
 * Owner 2026-12-26: a press on the page under it closes it upward; the small window has a ✕ at its top right that ends it; slid to
 * a side it is not ended but put away there.
 */
const read = (f: string): string => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
const player = read('Player.tsx'), css = read('styles.css');

describe('the small window', () => {
  it('goes to the corner nearest where it is let go', () => {
    expect(cornerOf(40, 100, 390, 844)).toBe('tl');
    expect(cornerOf(350, 100, 390, 844)).toBe('tr');
    expect(cornerOf(40, 700, 390, 844)).toBe('bl');
    expect(cornerOf(350, 700, 390, 844)).toBe('br');
  });
  it('is tucked away at a side it is slid more than about half past, and not ended', () => {
    expect(tuckOf({ left: 300, right: 476, width: 176 }, 390, 0)).toBe('r');
    expect(tuckOf({ left: -100, right: 76, width: 176 }, 390, 0)).toBe('l');
    expect(tuckOf({ left: 250, right: 426, width: 176 }, 390, 0)).toBeNull();
    // turned wide it reaches both sides nearly: the one it is past is the one
    expect(tuckOf({ left: 190, right: 556, width: 366 }, 390, 0)).toBe('r');
  });
  it('is tucked by a flick at the side it already reaches past, and by no other flick', () => {
    expect(tuckOf({ left: 240, right: 416, width: 176 }, 390, 0.6)).toBe('r');
    expect(tuckOf({ left: 240, right: 416, width: 176 }, 390, -0.6)).toBeNull();
    expect(tuckOf({ left: 120, right: 296, width: 176 }, 390, 0.9)).toBeNull();
  });
  it('tucked, comes out by a pull in or a flick in, and stays by less', () => {
    const at = (dx: number) => ({ left: 362 + dx, right: 538 + dx, width: 176 });
    expect(tuckOf(at(-30), 390, 0, { side: 'r', dx: -30 })).toBeNull();
    expect(tuckOf(at(-10), 390, -0.7, { side: 'r', dx: -10 })).toBeNull();
    expect(tuckOf(at(-10), 390, 0, { side: 'r', dx: -10 })).toBe('r');
    expect(tuckOf({ left: -120, right: 56, width: 176 }, 390, 0, { side: 'l', dx: 28 })).toBeNull();
    // carried across the whole screen and past the other side, it is tucked there
    expect(tuckOf({ left: -100, right: 76, width: 176 }, 390, 0, { side: 'r', dx: -462 })).toBe('l');
  });
  it('is ended by its ✕ alone: 44 px to the finger, at its top right, and a carry begun on it is no press of it', () => {
    expect(player.match(/setMedia\(null\)/g)).toHaveLength(1);   // the way out to YouTube, where its owner lets it play nowhere else
    expect(player).toMatch(/className="pc-end tap" type="button" aria-label=\{`Close the \$\{name\} player`\}/);
    expect(player).toMatch(/const end = \(\): void => \{\s+if \(carried\.current\) return;/);
    expect(css).toMatch(/\.pc-end \{ position: absolute; z-index: 4; top: 0; right: 0; width: 44px; height: 44px;/);
  });
  it('tucked, keeps 28 px in sight, takes a 44 px finger, and hides its ✕', () => {
    expect(css).toMatch(/\.pcurtain\[data-tuck='true'\] \{ translate: calc\(100% - 16px\) 0; \}/);   // its 12 px margin and 16 more: 28 stay
    expect(css).toMatch(/\.pcurtain\[data-tuck='true'\] \.pc-hit \{ left: -16px; width: calc\(100% \+ 32px\); \}/);
    expect(css).toMatch(/\.pcurtain\[data-tuck='true'\] \.pc-end \{ visibility: hidden; \}/);
  });
  it('a tap grows it back; a pull up on the curtain\'s foot closes it; Escape and the system\'s back close it too', () => {
    expect(player).toMatch(/tapT\.current = window\.setTimeout\(\(\) => \{ lastTap\.current = 0; setMini\(false\); \}, DOUBLE_MS\);/);
    expect(player).toMatch(/if \(footShrinks\(p\.dy, v, el\?\.offsetHeight \?\? 0, p\.moved\)\) lift\(\);/);
    expect(player).toMatch(/backCloses\(lift\)/);
  });
  it('keeps playing as it shrinks: the one frame stays, only its box changes', () => {
    expect(player.match(/<iframe /g)).toHaveLength(1);
    expect(css).toMatch(/\.pcurtain\[data-mini='true'\] \{ --out: [^;]+; left: auto; right: 12px; top: calc\(var\(--safe-top\) \+ 64px\); width: 176px;/);
  });
});

describe('a double tap on the small window (owner 2026-12-21: "double click … extend in the width … in the phone it can be maximum")', () => {
  it('is two taps within DOUBLE_MS; one tap alone grows the curtain back once that has passed', () => {
    expect(isDouble(1000, 1000 + DOUBLE_MS - 1)).toBe(true);
    expect(isDouble(1000, 1000 + DOUBLE_MS)).toBe(false);
    expect(isDouble(0, 5000)).toBe(false);
    expect(DOUBLE_MS).toBeLessThanOrEqual(300);
  });
  it('turns it wide and back: the phone\'s width less its margins, held to 480 px on a larger screen', () => {
    expect(player).toMatch(/if \(isDouble\(lastTap\.current, now\)\) \{ clearTimeout\(tapT\.current\); lastTap\.current = 0; setWide\(\(w\) => !w\); return; \}/);
    expect(css).toMatch(/\.pcurtain\[data-mini='true'\]\[data-wide='true'\] \{ width: min\(calc\(100vw - 24px\), 480px\); \}/);
  });
  it('has a key too: W turns it wide and back', () => {
    expect(player).toMatch(/\(e\.key === 'w' \|\| e\.key === 'W'\) && !tuck\) setWide\(\(w\) => !w\)/);
  });
});

describe('the curtain\'s foot (owner 2026-12-21: "touching the bottom joint … now it is not working")', () => {
  it('a tap on it shrinks the curtain', () => {
    expect(footShrinks(0, 0, 255, false)).toBe(true);
  });
  it('a quick flick up shrinks it, however short', () => {
    expect(footShrinks(-20, -0.8, 255, true)).toBe(true);
  });
  it('a slow pull up shrinks it once past a quarter of the curtain, and not before', () => {
    expect(footShrinks(-70, -0.1, 255, true)).toBe(true);
    expect(footShrinks(-30, -0.1, 255, true)).toBe(false);
  });
  it('a pull down leaves it', () => {
    expect(footShrinks(0, 0.9, 255, true)).toBe(false);
  });
  it('reads the pull from a ref, so a flick let go before the next draw still counts', () => {
    expect(player).not.toMatch(/const up = \(\): void => \{ if \(pull\.current === null\) return;/);
  });
  it('catches a thumb 44 px tall, hanging below the video over the app\'s top, so the frame and the app below do not take it', () => {
    expect(css).toMatch(/\.pc-pull \{ position: absolute; z-index: 1; left: 0; right: 0; top: 100%; height: min\(44px, calc\(var\(--safe-top\) \+ 4px\)\);/);
  });
  it('ends where the header begins, so the header\'s buttons under the video stay the header\'s on a screen with a short top', () => {
    // the header stands `--safe-top + 4px` below the scene's top, which the curtain steps down to the video's edge
    expect(css).toMatch(/\.header \{ position: absolute; z-index: 10; left: 12px; right: 12px; top: calc\(var\(--safe-top\) \+ 4px\);/);
  });
  it('draws no band of its own: the video\'s edge is the joint, and the app steps down by the video alone (owner 2026-12-21: "because of the bezel")', () => {
    expect(css).not.toMatch(/\.pc-pull \{[^}]*margin-bottom/);
  });
});

describe('the curtain', () => {
  it('plays at the tap: the frame is there at once, not after asking whether it may play elsewhere', () => {
    expect(player).toMatch(/const shown = media\.kind === 'audio' \|\| media\.embed !== false;/);
    expect(player).not.toMatch(/aria-label="Loading video"/);
  });
  it('is full width with no bezel and no grip', () => {
    expect(css).toMatch(/\.pcurtain \{ position: fixed; z-index: 70; left: 0; right: 0; top: 0; padding: var\(--safe-top\) 0 0; background: #000;/);
    expect(css).not.toMatch(/\.pc-grip|\.pc-catch|\.pc-tab|body\[data-ptab\]/);
    expect(player).not.toMatch(/pc-catch|pc-grip|pc-tab/);
  });
  it('closes upward, the app rising with it as one piece: the same time and ease', () => {
    expect(css).toContain(`body[data-player-lift] .scene { transition: translate ${LIFT_MS}ms var(--ease) !important; }`);
    expect(css).toMatch(/--ease: cubic-bezier\(\.22, 1, \.36, 1\);/);
    expect(player).toMatch(/\{ translate: '0 -100%' \}\], \{ duration: LIFT_MS, easing: EASE, fill: 'forwards' \}/);
    expect(player).toMatch(/const EASE = 'cubic-bezier\(\.22, 1, \.36, 1\)'/);
  });
  it('is closed by a still press on what is under it, and by no drag, scroll or hold', () => {
    expect(stillPress(80, 3, -4)).toBe(true);
    expect(stillPress(80, 0, 14)).toBe(false);
    expect(stillPress(700, 0, 0)).toBe(false);
  });
  it('steps the app down only while it is open', () => {
    expect(css).toMatch(/body\[data-player-open\] \.scene \{ translate: 0 var\(--player-h, 0px\);/);
  });
});
