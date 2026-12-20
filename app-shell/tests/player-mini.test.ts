import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cornerOf, thrownOff } from '../web/src/mini.js';

/*
 * The player as an app in the app (owner 2026-12-20: "유튜브 누르면 바로 재생되어야함 … 커튼 꽉차게 베젤없게 핸들 필요없음 …
 * 미니앱으로 플로팅"; and "닫혔을때 한줄 위에 남기때문에 … 경험이 안좋아 … 유튜브 앱인앱으로"): it plays at the tap, full width
 * with no bezel or grip, and shrinks to a small floating window that goes on playing, carried to any corner, thrown off to end.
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
  it('ends when thrown more than about half off a side', () => {
    expect(thrownOff({ left: 300, right: 476, width: 176 }, 390)).toBe(true);
    expect(thrownOff({ left: -100, right: 76, width: 176 }, 390)).toBe(true);
    expect(thrownOff({ left: 250, right: 426, width: 176 }, 390)).toBe(false);
  });
  it('a tap grows it back; a pull up on the curtain\'s foot shrinks it; Escape and the system\'s back shrink it too', () => {
    expect(player).toMatch(/if \(!c\.moved\) \{ setMove2\(null\); setMini\(false\); return; \}/);
    expect(player).toMatch(/if \(drag < -36\) setMini\(true\);/);
    expect(player).toMatch(/backCloses\(\(\) => \{ setFull\(false\); setMini\(true\); \}\)/);
  });
  it('keeps playing as it shrinks: the one frame stays, only its box changes', () => {
    expect(player.match(/<iframe /g)).toHaveLength(1);
    expect(css).toMatch(/\.pcurtain\[data-mini='true'\] \{ left: auto; right: 12px; top: calc\(var\(--safe-top\) \+ 64px\); width: 176px;/);
  });
});

describe('the curtain', () => {
  it('plays at the tap: the frame is there at once, not after asking whether it may play elsewhere', () => {
    expect(player).toMatch(/const shown = media\.kind === 'audio' \|\| media\.embed !== false;/);
    expect(player).not.toMatch(/aria-label="Loading video"/);
  });
  it('is full width with no bezel and no grip, and a tap on the app below does nothing to it', () => {
    expect(css).toMatch(/\.pcurtain \{ position: fixed; z-index: 70; left: 0; right: 0; top: 0; padding: var\(--safe-top\) 0 0; background: #000;/);
    expect(css).not.toMatch(/\.pc-grip|\.pc-catch|\.pc-tab|body\[data-ptab\]/);
    expect(player).not.toMatch(/pc-catch|pc-grip|pc-tab/);
  });
  it('steps the app down only while it is open', () => {
    expect(css).toMatch(/body\[data-player-open\] \.scene \{ translate: 0 var\(--player-h, 0px\);/);
  });
});
