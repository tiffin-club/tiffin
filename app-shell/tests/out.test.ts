import { describe, expect, it } from 'vitest';
import { outOf, playerSrc, playtimeOf, PLAYER_HOSTS, secondsOf, wayOf } from '../web/src/out.js';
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
  it('a SoundCloud track or set plays in the player, from the widget at once', () => {
    const t = outOf('https://soundcloud.com/forss/flickermood');
    expect(t).toMatchObject({ kind: 'audio', from: 'soundcloud', src: 'https://w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fforss%2Fflickermood' });
    expect(outOf('https://m.soundcloud.com/forss/sets/soulhack')).toMatchObject({ kind: 'audio', from: 'soundcloud', h: 450 });
    for (const p of ['auto_play=true', 'visual=false']) expect(playerSrc(t as never, 'https://app.tiffin.club')).toContain(p);
    for (const u of ['https://soundcloud.com/forss', 'https://soundcloud.com/forss/likes', 'https://soundcloud.com/discover', 'https://soundcloud.com/search/sounds'])
      expect(outOf(u)).toMatchObject({ kind: 'link' });
    const sc = JSON.stringify({ method: 'playProgress', value: { currentPosition: 4000, relativePosition: 0.1 } });
    expect(playtimeOf('https://w.soundcloud.com', sc)).toEqual({ t: 4, playing: true });
    expect(playtimeOf('https://w.soundcloud.com', JSON.stringify({ method: 'pause', value: { currentPosition: 5000 } }))).toEqual({ t: 5, playing: false });
    expect(playtimeOf('https://evil.example', sc)).toBeNull();
  });
  it('every other https link opens in the in-app browser; anything else goes nowhere', () => {
    expect(outOf('https://m.yarn-a.com/product/1')).toEqual({ kind: 'link', url: 'https://m.yarn-a.com/product/1' });
    expect(outOf('https://www.youtube.com/@channel')).toMatchObject({ kind: 'link' });
    expect(outOf('http://example.com')).toBeNull();
    expect(outOf('javascript:alert(1)')).toBeNull();
    expect(outOf(undefined)).toBeNull();
  });
  it('only https leads anywhere: javascript:, data: and http: go nowhere', () => {
    for (const u of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:text/html,<script>alert(1)</script>', 'http://example.com/track', 'blob:https://x/y', 'file:///etc/passwd', '//example.com'])
      expect(outOf(u)).toBeNull();
  });
  // A page anyone may have written asks for a link: the sheet names where it goes, and only the person's tap on Open
  // opens it. A link the app itself shows (the talk) is the person's tap already, and opens at once.
  it('a link a page asks for waits on the sheet; the app\'s own opens at once; a clip plays', () => {
    const link = outOf('https://track.example.com/x')!, clip = outOf('https://youtu.be/dQw4w9WgXcQ')!;
    expect(wayOf(link, true)).toBe('sheet');
    expect(wayOf(link, false)).toBe('browser');
    expect(wayOf(clip, true)).toBe('player');
    expect(wayOf(clip, false)).toBe('player');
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
