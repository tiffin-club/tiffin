import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FOCUS_BOX, inFocusBox } from '../src/page/covers.js';

/*
 * The card's picture is the work as Focus first shows it (owner 12-20, from his recording: "왜 화면이 전채에서 작아지는가"; plan
 * item 5: "썸네일은 업로드 때 첫 화면을 찍어 만듭니다").
 */
describe('the card\'s picture', () => {
  it('is shot told the Focus box: island on top, the rail on the right, the way out at the foot', () => {
    expect(FOCUS_BOX).toEqual({ top: 59, right: 56, bottom: 98, left: 0 });
    expect(inFocusBox('<html><head><title>x</title></head></html>')).toMatch(/^<html><head><style data-tiffin="box">:root\{--tf-safe-top:59px;--tf-safe-right:56px;--tf-safe-bottom:98px;--tf-safe-left:0px;--tf-top:59px\}<\/style><title>/);
  });
  it('is the shot the upload check took, or shot right after upload where no check played it, and older covers are shot again in the box', () => {
    expect(readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8')).toMatch(/if \(!pic && !shot && wait && env\.CSIDE\) wait\(coverNow\(/);
    expect(readFileSync(new URL('../src/page/covers.ts', import.meta.url), 'utf8')).toMatch(/WHERE \(p\.cover IS NULL OR p\.cover IN \(\?, \?\)\)/);
  });
});
