import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SILENT, SOUND_CLIENT, withSound } from '../src/play/sound.js';
import { pageHears, pageSound } from '../web/src/sound/session.js';

/*
 * A page's own sound on an iPhone (2026-12-21). iOS mutes Web Audio with the ring/silent switch, and not <audio>/<video>.
 * A page that sounds (an AudioContext made or resumed) gets a looped silent <audio> started in the same tap, which moves
 * the session to playback; the app on stage is told, and sets navigator.audioSession to playback for the whole page.
 * A page that makes no AudioContext is left alone: it never takes over the person's music.
 */
type Clip = { attrs: Record<string, string>; loop?: boolean; src?: string; disableRemotePlayback?: boolean; play: () => Promise<void>; pause: () => void; paused: boolean; setAttribute: (k: string, v: string) => void };

function frame(opts: { play?: 'ok' | 'refused'; session?: boolean } = {}) {
  const clips: Clip[] = [];
  let refuse = opts.play === 'refused';
  const posts: unknown[] = [];
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    createElement: (tag: string): Clip => {
      expect(tag).toBe('audio');
      const c: Clip = {
        attrs: {}, paused: true,
        setAttribute(k, v) { this.attrs[k] = v; },
        play() { if (refuse) return Promise.reject(new Error('NotAllowedError')); this.paused = false; return Promise.resolve(); },
        pause() { this.paused = true; },
      };
      clips.push(c);
      return c;
    },
  });
  class Native { static made = 0; state = 'suspended'; constructor(public o?: unknown) { Native.made++; } resume(): Promise<void> { this.state = 'running'; return Promise.resolve(); } suspend(): Promise<void> { this.state = 'suspended'; return Promise.resolve(); } }
  const nav: { audioSession?: { type: string } } = opts.session ? { audioSession: { type: 'auto' } } : {};
  const w = Object.assign(new EventTarget(), {
    document: doc, navigator: nav, AudioContext: Native as unknown, webkitAudioContext: undefined as unknown,
    parent: { postMessage: (m: unknown) => posts.push(m) }, tiffinOnStage: undefined as boolean | undefined,
  });
  new Function('window', SOUND_CLIENT)(w);
  return { w, doc, nav, clips, posts, Native, allow: () => { refuse = false; } };
}
const tick = () => new Promise((r) => setTimeout(r));

describe('a page that sounds, on an iPhone with the switch on', () => {
  it('leaves a page that makes no AudioContext alone', async () => {
    const f = frame();
    f.w.dispatchEvent(new Event('touchend'));
    f.w.dispatchEvent(new Event('click'));
    await tick();
    expect(f.clips).toHaveLength(0);
    expect(f.posts).toHaveLength(0);
  });

  it('starts one looped silent clip in the tap that made the AudioContext, and tells the app once', async () => {
    const f = frame({ session: true });
    const C = f.w.AudioContext as new (o?: unknown) => { state: string; resume(): Promise<void> };
    const a = new C({ latencyHint: 'interactive' });
    expect(a).toBeInstanceOf(f.Native);
    expect((a as unknown as { o: unknown }).o).toEqual({ latencyHint: 'interactive' });
    new C();
    await a.resume();
    await tick();
    expect(f.clips).toHaveLength(1);
    const c = f.clips[0]!;
    expect(c.paused).toBe(false);
    expect(c.loop).toBe(true);
    expect(c.src).toBe(SILENT);
    expect(c.attrs['x-webkit-airplay']).toBe('deny');
    expect(c.disableRemotePlayback).toBe(true);
    expect(f.posts).toEqual([{ tiffin: 'audio' }]);
    expect(f.nav.audioSession!.type).toBe('playback');
  });

  it('starts the clip at the next tap when the AudioContext was made without one', async () => {
    const f = frame({ play: 'refused' });
    new (f.w.AudioContext as new () => object)();
    await tick();
    expect(f.clips[0]!.paused).toBe(true);
    f.allow();
    f.w.dispatchEvent(new Event('touchend'));
    await tick();
    expect(f.clips[0]!.paused).toBe(false);
  });

  // Owner 12-23: a page that made its sound as it loaded stayed silent until its own sound button was found.
  it('sounds from the first tap: a context made without one, never yet running, is resumed by it', async () => {
    const f = frame();
    const a = new (f.w.AudioContext as new () => { state: string })();
    await tick();
    expect(a.state).toBe('suspended');
    f.w.dispatchEvent(new Event('touchend'));
    expect(a.state).toBe('running');
  });

  it('leaves a context the page itself holds, and every context off the stage, as they are', async () => {
    const f = frame();
    const C = f.w.AudioContext as new () => { state: string; suspend(): Promise<void>; resume(): Promise<void> };
    const held = new C();
    await held.suspend();
    const off = new C();
    f.w.tiffinOnStage = false;
    f.w.dispatchEvent(new Event('touchend'));
    expect([held.state, off.state]).toEqual(['suspended', 'suspended']);
    f.w.tiffinOnStage = true;
    f.w.dispatchEvent(new Event('touchend'));
    expect([held.state, off.state]).toEqual(['suspended', 'running']);
  });

  it('stops the clip when the page leaves the stage or the screen, and starts it again on its return', async () => {
    const f = frame();
    new (f.w.AudioContext as new () => object)();
    await tick();
    const c = f.clips[0]!;
    f.w.tiffinOnStage = false;
    f.w.dispatchEvent(new CustomEvent('tiffinstage', { detail: { on: false } }));
    expect(c.paused).toBe(true);
    f.w.tiffinOnStage = true;
    f.w.dispatchEvent(new CustomEvent('tiffinstage', { detail: { on: true } }));
    await tick();
    expect(c.paused).toBe(false);
    expect(f.posts).toEqual([{ tiffin: 'audio' }, { tiffin: 'audio' }]);
    f.doc.hidden = true;
    f.doc.dispatchEvent(new Event('visibilitychange'));
    expect(c.paused).toBe(true);
    f.doc.hidden = false;
    f.doc.dispatchEvent(new Event('visibilitychange'));
    await tick();
    expect(c.paused).toBe(false);
  });

  // Owner 12-26: voice and background sound are on by default. A song a browser refused before a touch waited for a second play() nobody sent.
  describe('its own <audio> and <video>, refused before a touch', () => {
    const songs = (opts: { autoplay?: object[] } = {}) => {
      const f = frame(), log: string[] = []; let touched = false;
      class Media { loop = false; #muted = false; #auto = false; get muted(): boolean { return this.#muted; } set muted(v: boolean) { this.#muted = v; } get autoplay(): boolean { return this.#auto; } set autoplay(v: boolean) { this.#auto = v; } paused = true; ended = false; played = { length: 0 }; constructor(public name: string, o: object = {}) { Object.assign(this, o); }
        play(): Promise<void> { if (!touched) return Promise.reject(Object.assign(new Error('no gesture'), { name: 'NotAllowedError' })); if (this.name === 'missing') return Promise.reject(Object.assign(new Error('no file'), { name: 'NotSupportedError' })); this.paused = false; this.played.length = 1; log.push(this.name); return Promise.resolve(); }
        pause(): void { this.paused = true; } }
      const w = Object.assign(new EventTarget(), { document: f.doc, navigator: {}, parent: { postMessage: () => {} }, tiffinOnStage: true as boolean | undefined, HTMLMediaElement: Media, setTimeout, clearTimeout });
      const own = (opts.autoplay ?? []).map((o, i) => new Media('autoplay' + i, { autoplay: true, ...o }));
      Object.assign(f.doc, { querySelectorAll: () => own });
      new Function('window', SOUND_CLIENT)(w);
      const tap = async (then?: () => void): Promise<void> => { touched = true; for (const k of ['pointerdown', 'pointerup', 'touchend', 'click']) w.dispatchEvent(new Event(k)); then?.(); await new Promise((r) => setTimeout(r, 200)); };
      return { w, Media, own, log, tap };
    };
    it('begin with the first tap: one that says autoplay, and one its script had asked for', async () => {
      const { Media, log, tap } = songs({ autoplay: [{}] }), rain = new Media('rain', { loop: true });
      await expect(rain.play()).rejects.toThrow('no gesture');
      expect(log).toEqual([]); await tap(); expect(log.sort()).toEqual(['autoplay0', 'rain']);
      await tap(); expect(log).toHaveLength(2);
    });
    it('and stay as the page has them where it muted or stopped one, or its own handler answered the tap', async () => {
      const { Media, own, log, tap } = songs({ autoplay: [{}, { muted: true }] }), bed = new Media('bed', { loop: true }), sw = new Media('switch', { loop: true });
      for (const m of [bed, sw]) await m.play().catch(() => {});
      own[0]!.pause(); bed.pause();
      await tap(() => { void (sw.paused ? sw.play() : sw.pause()); });
      expect(log).toEqual(['switch']); expect(sw.paused).toBe(false);
    });
    it('of the short ones asked for before it, only the last is still wanted; what loops all is', async () => {
      const { Media, log, tap } = songs();
      for (const [n, loop] of [['wind', true], ['clap 1', false], ['clap 2', false], ['rain', true]] as const) await new Media(n, { loop }).play().catch(() => {});
      await tap(); expect(log.sort()).toEqual(['clap 2', 'rain', 'wind']);
    });
    it('not off the stage; and a file that is not there is still the page\'s own error, never tried again', async () => {
      const { w, Media, log, tap } = songs(), rain = new Media('rain', { loop: true });
      await rain.play().catch(() => {}); w.tiffinOnStage = false; await tap(); expect(log).toEqual([]);
      w.tiffinOnStage = true; await tap(); expect(log).toEqual(['rain']);
      await expect(new Media('missing').play()).rejects.toThrow('no file'); await tap(); expect(log).toEqual(['rain']);
    });
  });

  it('is put into every played page, at the top of its head, ahead of the page\'s own scripts', () => {
    expect(withSound('<!doctype html><html><head><script>new AudioContext()</script></head></html>')).toBe(`<!doctype html><html><head><script>${SOUND_CLIENT}</script><script>new AudioContext()</script></head></html>`);
    expect(withSound('<p>bare</p>')).toBe(`<script>${SOUND_CLIENT}</script><p>bare</p>`);
    expect(SOUND_CLIENT).not.toMatch(/<\/script/i);
    expect(readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8')).toMatch(/withBridge\(withSound\(/);
  });
});

describe('the app, while the page on stage sounds', () => {
  it('sets the audio session to playback, and back to auto when the page leaves', () => {
    const nav = { audioSession: { type: 'auto' } } as unknown as Navigator;
    pageSound(true, nav);
    expect((nav as unknown as { audioSession: { type: string } }).audioSession.type).toBe('playback');
    pageSound(false, nav);
    expect((nav as unknown as { audioSession: { type: string } }).audioSession.type).toBe('auto');
    expect(() => pageSound(true, {} as Navigator)).not.toThrow();
    // While the page hears the microphone it does both, whatever it sounds meanwhile, and what it was before after.
    const type = () => (nav as unknown as { audioSession: { type: string } }).audioSession.type; pageSound(false, nav); pageHears(true, nav); pageSound(true, nav); expect(type()).toBe('play-and-record'); pageHears(true, nav); pageHears(false, nav); expect(type()).toBe('play-and-record'); pageHears(false, nav); expect(type()).toBe('playback'); pageSound(false, nav);
  });

  it('hears it only from the page on stage, and lets go as the stage changes', () => {
    const src = readFileSync(new URL('../web/src/Pages.tsx', import.meta.url), 'utf8');
    expect(src).toMatch(/m\.tiffin === 'audio'\) \{ if \(e\.source === win\(\)\) pageSound\(true\)/);
    expect(src).toMatch(/useEffect\(\(\) => \(\) => \{ setMood\(null\); pageSound\(false\); \}, \[current\?\.id\]\)/);
  });
});

