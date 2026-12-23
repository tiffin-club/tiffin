import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { AFTER, BEHIND, liveOf, reachOf, stagedOf } from '../web/src/inplace.js';

/*
 * Owner 12-23: "컨텐츠가 미리 좀 다운로드가 되어있어야하나 그리고 화면전환하면 바로 재생되게". The Lounge loads the next two works,
 * not only the next: a phone runs none of them until it is on screen.
 */
const leaves = readFileSync(new URL('../web/src/Leaves.tsx', import.meta.url), 'utf8');

describe('the next two works are loaded ahead', () => {
  it('holds the one two down on a phone, never running it, and the one behind only on a wide stage', () => {
    expect(stagedOf(0, 1, 'down')).toBe(1);
    expect(stagedOf(0, 2, 'down')).toBe(AFTER);
    expect(liveOf(AFTER, false, false, reachOf(false))).toBe('held');
    expect(liveOf(BEHIND, false, false, reachOf(false))).toBeNull();
    expect(liveOf(BEHIND, false, false, reachOf(true))).toBe('held');
  });
  it('draws its leaf unseen, so its page is there before the turn that brings it', () => {
    expect(leaves).toMatch(/for \(const rel of s < -1 \? \[-2, -1, 0, 1, 2\] : \[-1, 0, 1, 2\]\)/);
    expect(leaves).toMatch(/const pose = rel === 2 && !\(played === 'push' && s > 1\) \? null : leafPose\(played, rel, s, way, w, h\);/);
    expect(leaves).toMatch(/new Set\(\[-1, 0, 1, 2\]\.map/);
  });
});
