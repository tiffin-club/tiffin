import { describe, expect, it } from 'vitest';
import { APP_URI, cards } from '../src/connector/card.js';
import { openText } from '../src/connector/open.js';
import { pickers } from '../src/connector/picker.js';
import { skillText } from '../src/connector/skill.js';
import { SOUND_DIRECTIVE } from '../src/make/audio.js';
import { SOUND_CLIENT } from '../src/play/sound.js';
import { SOUND_ON } from '../src/sound/catalog.js';

/*
 * In an AI app's chat a work starts silent, and one button of tiffin's gives it its sound (owner 12-28: a card played music by itself
 * while the person was still at work with their agent). The page is not changed, and in the app nothing is. Heard in a real browser:
 * tests/card-sound.e2e.mjs.
 */
class Node_ { to: Node_[] = []; constructor(public context: Ctx) {} connect(to: Node_): Node_ { this.to.push(to); return to; } disconnect(to?: Node_): void { this.to = to ? this.to.filter((x) => x !== to) : []; } }
class End extends Node_ {}
class Gain extends Node_ { gain = { value: 1, setTargetAtTime(v: number) { this.value = v; } }; }
class Ctx { state = 'running'; currentTime = 0; destination = new End(this); createGain(): Gain { return new Gain(this); } resume(): Promise<void> { return Promise.resolve(); } suspend(): Promise<void> { return Promise.resolve(); } }
class Offline extends Ctx {}

function frame(name: string | undefined) {
  class Media { real = false; paused = true; src = ''; auto = false; played = { length: 0 }; vol = 1; get volume(): number { return this.vol; } set volume(v: number) { this.vol = v; } get muted(): boolean { return this.real; } set muted(v: boolean) { this.real = v; } get autoplay(): boolean { return this.auto; } set autoplay(v: boolean) { this.auto = v; } setAttribute(): void {} play(): Promise<void> { this.paused = false; return Promise.resolve(); } pause(): void { this.paused = true; } }
  const N = class extends Node_ {}, posts: { tiffin: string }[] = [], clips: Media[] = [];
  Object.defineProperties(N.prototype, { connect: { value: Node_.prototype.connect, writable: true }, disconnect: { value: Node_.prototype.disconnect, writable: true } });
  let added: ((l: { addedNodes: unknown[] }[]) => void) | null = null;
  const parent = { postMessage: (m: { tiffin: string }) => posts.push(m) }, spoken: { volume: number }[] = [];
  class Speech { speak(u: { volume: number }): void { spoken.push({ ...u }); } cancel(): void { spoken.length = 0; } }
  const w = Object.assign(new EventTarget(), {
    name, parent, navigator: {}, AudioContext: Ctx, OfflineAudioContext: Offline, AudioNode: N, AudioDestinationNode: End, HTMLMediaElement: Media, SpeechSynthesis: Speech, speechSynthesis: new Speech(), setTimeout, clearTimeout,
    document: Object.assign(new EventTarget(), { hidden: false, createElement: () => { const c = new Media(); clips.push(c); return c; }, querySelectorAll: () => [] }),
  });
  new Function('window', 'MutationObserver', SOUND_CLIENT)(w, class { constructor(f: typeof added) { added = f; } observe(): void {} });
  const sound = (on: boolean, source: unknown = parent): void => { w.dispatchEvent(Object.assign(new Event('message'), { data: { tiffin: 'sound', on }, source })); };
  const node = (c: Ctx): Node_ => new N(c);
  return { w, posts, clips, Media, sound, node, spoken, enters: (m: unknown) => added?.([{ addedNodes: [m] }]) };
}

describe('a page in a chat starts silent, by the name its frame was given', () => {
  it('Web Audio runs on, through a gain that is shut until their word', () => {
    const f = frame('tiffin-quiet'), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c);
    expect(o.connect(c.destination)).toBe(c.destination);
    const g = o.to[0] as Gain;
    expect(g).toBeInstanceOf(Gain); expect(g.to).toEqual([c.destination]); expect(g.gain.value).toBe(0);
    expect(f.posts).toEqual([{ tiffin: 'sounds' }]);
    // Silent, it holds no session: the person's own music plays on.
    expect(f.clips.filter((x) => !x.paused)).toHaveLength(0);
    f.sound(true); expect(g.gain.value).toBe(1); expect(f.clips.filter((x) => !x.paused)).toHaveLength(1); expect(f.posts).toContainEqual({ tiffin: 'audio' });
    f.sound(false); expect(g.gain.value).toBe(0); expect(f.clips.every((x) => x.paused)).toBe(true);
    o.disconnect(c.destination); expect(o.to).toEqual([]);
    // Only the view may say it.
    f.sound(true, {}); expect(g.gain.value).toBe(0);
  });

  it('a sound worked out off line is worked out as it was', () => {
    const f = frame('tiffin-quiet'), c = new Offline(), o = f.node(c);
    o.connect(c.destination); expect(o.to).toEqual([c.destination]); expect(f.posts).toEqual([]);
  });

  it('its media are muted, and it reads what it set itself: a switch of its own still works', async () => {
    const f = frame('tiffin-quiet'), song = new f.Media(), film = new f.Media();
    film.muted = true;
    void song.play(); f.enters(film); void film.play();
    expect([song.real, song.muted, film.real, film.muted]).toEqual([true, false, true, true]);
    f.sound(true); expect([song.real, film.real]).toEqual([false, true]);
    film.muted = false; expect([film.real, film.muted]).toEqual([false, false]);
    // It goes out over FADE_MS (src/play/sound.ts), and is muted then; the page's own volume is as the page has it all the while.
    f.sound(false); await new Promise((r) => setTimeout(r, 200)); expect([song.real, film.real, film.muted, song.volume]).toEqual([true, true, false, 1]);
  });

  it('says it has something to be heard only when it has: a film that is muted by its page has not', () => {
    const f = frame('tiffin-quiet'), film = new f.Media(); film.muted = true;
    f.enters(film); void film.play(); new (f.w.AudioContext as typeof Ctx)();
    expect(f.posts).toEqual([]);
    film.muted = false; expect(f.posts).toEqual([{ tiffin: 'sounds' }]);
  });

  it('what it speaks has no volume until then', () => {
    const f = frame('tiffin-quiet'), say = { volume: .8 };
    f.w.speechSynthesis.speak(say); expect(f.spoken.at(-1)!.volume).toBe(0);
    f.sound(true); f.w.speechSynthesis.speak(say); expect(f.spoken.at(-1)!.volume).toBe(.8);
  });

  it('where their word stands already (a change to the page they listen to) it starts with its sound', () => {
    const f = frame('tiffin-loud'), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c), song = new f.Media();
    o.connect(c.destination); void song.play();
    expect((o.to[0] as Gain).gain.value).toBe(1); expect(song.real).toBe(false);
  });

  it('in the app, whose frame has no such name, nothing of this is done', () => {
    for (const name of [undefined, '', 'play']) {
      const f = frame(name), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c), song = new f.Media();
      o.connect(c.destination); void song.play(); f.sound(false);
      expect(o.to).toEqual([c.destination]); expect(song.real).toBe(false); expect(f.posts).toEqual([{ tiffin: 'audio' }]);
    }
  });
});

describe('the one button, on both cards', () => {
  const views = [cards('https://t.test').find((p) => p.uri === APP_URI)!.text, pickers('https://t.test')[0]!.text];
  it('names the frame before the page is in it, and draws the button once the page can be heard', () => {
    for (const v of views) {
      expect(v).toMatch(/f\.name = loud \? 'tiffin-loud' : 'tiffin-quiet';[\s\S]{0,400}f\.srcdoc = html/);
      expect(v).toMatch(/press\('', 'Sound', soundMark\(\)/); expect(v).toMatch(/b\.setAttribute\('aria-pressed', String\(loud\)\)/);
      expect(v).toMatch(/m\.tiffin === 'sounds'/);
    }
  });
  it('is silent again out of sight, for another work, and as another card in the chat is played', () => {
    for (const v of views) {
      expect(v).toMatch(/intersectionRatio < \.2\) sound\(false\)/);
      expect(v).toMatch(/if \(rang !== of\) \{ sound\(false\); sounds = false; rang = of; \}/);
    }
    expect(views[0]).toMatch(/others\.onmessage = function \(e\) \{ sound\(false\); if \(e\.data !== 'sound' && inside\)/);
    expect(views[1]).toMatch(/if \(e\.data === 'sound'\) sound\(false\); else if \(on >= 0\) back\(\);/);
  });
});

it('an agent is told that a chat is silent until then, so it adds no switch and finds no fault', () => {
  expect(SOUND_DIRECTIVE).toMatch(/In chats, tiffin unmutes it\.$/);
  expect(SOUND_ON).toMatch(/save in a chat, where it starts muted/);
  for (const t of [openText('https://t.test'), skillText('https://t.test')]) expect(t).toMatch(/in a chat's card the page starts muted and tiffin's own sound button turns it on/);
});
