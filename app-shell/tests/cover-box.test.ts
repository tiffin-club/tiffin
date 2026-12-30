import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOCUS_BOX, inFocusBox, shotByTiffin } from '../src/page/covers.js';

/*
 * The card's picture is the work as Focus first shows it (owner 12-20, from his recording: "왜 화면이 전채에서 작아지는가"; plan
 * item 5: "썸네일은 업로드 때 첫 화면을 찍어 만듭니다").
 */
describe('the card\'s picture', () => {
  it('is shot told the Focus box: island on top, the way out at the foot, and the whole width', () => {
    expect(FOCUS_BOX).toEqual({ top: 59, right: 0, bottom: 110, left: 0 });
    expect(inFocusBox('<html><head><title>x</title></head></html>')).toMatch(/^<html><head><style data-tiffin="box">:root\{--tf-safe-top:59px;--tf-safe-right:0px;--tf-safe-bottom:110px;--tf-safe-left:0px;--tf-top:59px\}<\/style><title>/);
  });
  it('and a card of Mine that plays is told the same box as its picture', () => {
    expect(readFileSync(new URL('../web/src/Preview.tsx', import.meta.url), 'utf8')).toContain(`const SHOT_BOX = { top: ${FOCUS_BOX.top}, right: ${FOCUS_BOX.right}, bottom: ${FOCUS_BOX.bottom}, left: ${FOCUS_BOX.left} };`);
  });
  it('is the shot its look took, or shot right after upload where nothing is to play it later, and older covers are shot again in the box', () => {
    expect(readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8')).toMatch(/if \(!pic && !shot && !asks && !unplayed && wait && env\.CSIDE\) wait\(coverNow\(/);
    expect(readFileSync(new URL('../src/page/covers.ts', import.meta.url), 'utf8')).toMatch(/WHERE \(p\.cover IS NULL OR p\.cover IN \(\?, \?\) OR/);
  });
  // Exploded Fab, staging 12-22: v1's tiffin shot (front-focus.jpg) stood as the card of v2 and flashed the old work before
  // the new one drew: an update kept a cover tiffin had shot under an older name, as if the uploader had chosen it.
  it('is shot again when the page changes, whatever name tiffin shot it under; a name the uploader chose stays', () => {
    for (const c of [null, 'tiffin-front.jpg', 'front-focus.jpg', 'look-front.jpg']) expect(shotByTiffin(c)).toBe(true);
    for (const c of ['cover.jpg', 'web-1.jpg', 'poster.jpg']) expect(shotByTiffin(c)).toBe(false);
    expect(readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8')).toMatch(/const ours = !u\.coverGiven && shotByTiffin\(u\.cover\);/);
  });
});
