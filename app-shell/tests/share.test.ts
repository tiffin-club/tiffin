import { describe, expect, it } from 'vitest';
import { shareLink, xPost } from '../web/src/share.js';

/*
 * Share on a window that cannot share (audit 12-10, hermes.tiffin.club: the button did nothing). Only a closed share sheet
 * is silent; a share that is refused, or missing, falls to the clipboard, and what could not be done is said.
 */
const link = { title: 'YARN-A', url: 'https://hermes.tiffin.club/?p=t-yarn-a' };
const reject = (name: string) => () => Promise.reject(Object.assign(new Error(name), { name }));
const clip = (copied: string[]) => ({ writeText: async (t: string) => { copied.push(t); } });

describe('sharing a page', () => {
  it('opens the share sheet where there is one', async () => {
    const seen: unknown[] = [];
    expect(await shareLink({ share: async (d: unknown) => { seen.push(d); } }, link)).toBe('shared');
    expect(seen).toEqual([link]);
  });
  it('is silent when the person closes the sheet', async () => {
    expect(await shareLink({ share: reject('AbortError'), clipboard: clip([]) }, link)).toBe('cancelled');
  });
  it('copies the link where there is no share sheet', async () => {
    const copied: string[] = [];
    expect(await shareLink({ clipboard: clip(copied) }, link)).toBe('copied');
    expect(copied).toEqual([link.url]);
  });
  it('copies the link when the share is refused, as on a desktop window', async () => {
    const copied: string[] = [];
    expect(await shareLink({ share: reject('NotAllowedError'), clipboard: clip(copied) }, link)).toBe('copied');
    expect(copied).toEqual([link.url]);
  });
  it('says so when neither works', async () => {
    expect(await shareLink({}, link)).toBe('failed');
    expect(await shareLink({ share: reject('NotAllowedError'), clipboard: { writeText: reject('NotAllowedError') } }, link)).toBe('failed');
  });
});

describe('a work taken to X', () => {
  it('is its name and its link, whole, whatever is in them', () => {
    const url = 'https://tiffin.club/?p=pg_0123456789ab&k=a%2Bb', at = new URL(xPost('Tides & 밀물 #1 100%', url));
    expect(at.origin + at.pathname).toBe('https://x.com/intent/tweet');
    expect([...at.searchParams]).toEqual([['text', 'Tides & 밀물 #1 100%'], ['url', url]]);
  });
});
