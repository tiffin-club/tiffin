import { describe, expect, it } from 'vitest';
import { linkFromQr } from '../web/src/scan.js';

/*
 * Owner 12-09: "QR베이스로 가는거 아니야?" then "campsite QR촬영 레거시를 찾아서 가져와줘". The phone's own camera opens
 * Safari, not the home-screen app the person is signed in to, so the app reads the Hermes terminal's QR itself, as
 * Campsite's ScanCurtain did (next/web/src/ScanCurtain.tsx). Only this host's own link is taken.
 */
const ORIGIN = 'https://hermes.tiffin.club';
describe('reading a Hermes terminal\'s QR in the app', () => {
  it('takes the link id from this host\'s own link address', () => {
    expect(linkFromQr(`${ORIGIN}/?link=lk_abcdefghijklmnop`, ORIGIN)).toBe('lk_abcdefghijklmnop');
    expect(linkFromQr(`  ${ORIGIN}/?link=lk_abcdefghijklmnop\n`, ORIGIN)).toBe('lk_abcdefghijklmnop');
  });
  it('passes over another host, a malformed link and text that is no address', () => {
    expect(linkFromQr('https://evil.example/?link=lk_abcdefghijklmnop', ORIGIN)).toBe(null);
    expect(linkFromQr(`${ORIGIN}/?link=lk_short`, ORIGIN)).toBe(null);
    expect(linkFromQr(`${ORIGIN}/?p=abc`, ORIGIN)).toBe(null);
    expect(linkFromQr('hello', ORIGIN)).toBe(null);
  });
});
