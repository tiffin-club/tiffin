import { describe, expect, it } from 'vitest';
import { outOf, playerSrc, playtimeOf, PLAYER_HOSTS, secondsOf } from '../web/src/out.js';
import { embeddable, youtube } from '../src/out/youtube.js';
import { SHELL_CSP } from '../src/shell.js';

describe('where a link from a page leads', () => {
  it('a YouTube video plays in the player, from where its address starts', () => {
    expect(outOf('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s')).toEqual({ kind: 'video', id: 'dQw4w9WgXcQ', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s', start: 90 });
    expect(outOf('https://youtu.be/dQw4w9WgXcQ')).toMatchObject({ kind: 'video', id: 'dQw4w9WgXcQ' });
    expect(outOf('https://m.youtube.com/shorts/abcdefghijk')).toMatchObject({ kind: 'video', id: 'abcdefghijk' });
    expect(secondsOf('5564s')).toBe(5564);
    expect(secondsOf('1h0m4s')).toBe(3604);
  });
  it('a playlist, Spotify and Apple Music play in the player too', () => {
    expect(outOf('https://www.youtube.com/playlist?list=PL1234567890ab')).toMatchObject({ kind: 'audio', from: 'youtube' });
    expect(outOf('https://open.spotify.com/episode/4rOoJ6Egrf8K2IrywzwOMk')).toMatchObject({ kind: 'audio', from: 'spotify', src: 'https://open.spotify.com/embed/episode/4rOoJ6Egrf8K2IrywzwOMk' });
    expect(outOf('https://music.apple.com/us/album/x/123?i=456')).toMatchObject({ kind: 'audio', from: 'apple', h: 175 });
  });
  it('every other https link opens in the in-app browser; anything else goes nowhere', () => {
    expect(outOf('https://m.yarn-a.com/product/1')).toEqual({ kind: 'link', url: 'https://m.yarn-a.com/product/1' });
    expect(outOf('https://www.youtube.com/@channel')).toMatchObject({ kind: 'link' });
    expect(outOf('http://example.com')).toBeNull();
    expect(outOf('javascript:alert(1)')).toBeNull();
    expect(outOf(undefined)).toBeNull();
  });
  it('a video starts at once, muted until the app unmutes it, with YouTube’s own full screen off', () => {
    const src = playerSrc({ kind: 'video', id: 'dQw4w9WgXcQ', url: '', start: 90 }, 'https://app.tiffin.club');
    expect(src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
    for (const p of ['autoplay=1', 'mute=1', 'playsinline=1', 'enablejsapi=1', 'fs=0', 'start=90', 'origin=https%3A%2F%2Fapp.tiffin.club']) expect(src).toContain(p);
  });
  it('the time is read only from the players’ own messages', () => {
    const yt = JSON.stringify({ event: 'infoDelivery', info: { currentTime: 12.5, playerState: 1 } });
    expect(playtimeOf('https://www.youtube-nocookie.com', yt)).toEqual({ t: 12.5, playing: true });
    expect(playtimeOf('https://evil.example', yt)).toBeNull();
    expect(playtimeOf('https://open.spotify.com', { type: 'playback_update', payload: { position: 3000, isPaused: true } })).toEqual({ t: 3, playing: false });
  });
  it('the app frames exactly the players it plays', () => {
    for (const h of PLAYER_HOSTS) expect(SHELL_CSP).toContain(h);
  });
});

describe('whether a video may play here', () => {
  const answering = (status: number): typeof fetch => (async () => new Response('{}', { status })) as typeof fetch;
  it('plays when its owner lets other sites embed it, and hands off to YouTube otherwise', async () => {
    expect(await embeddable('dQw4w9WgXcQ', answering(200))).toBe(true);
    expect(await embeddable('dQw4w9WgXcQ', answering(401))).toBe(false);
    expect(await embeddable('dQw4w9WgXcQ', (async () => { throw new Error('down'); }) as typeof fetch)).toBe(false);
    expect(await embeddable('bad id!', answering(200))).toBe(false);
  });
  it('is asked at /api/youtube/{id}', async () => {
    const r = await youtube(new Request('https://app.tiffin.club/api/youtube/dQw4w9WgXcQ'), answering(200));
    expect(await r!.json()).toEqual({ embeddable: true });
    expect(await youtube(new Request('https://app.tiffin.club/api/feed'))).toBeNull();
  });
});
