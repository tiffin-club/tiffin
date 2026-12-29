import { describe, expect, it } from 'vitest';
import { APP_URI, cards } from '../src/connector/card.js';
import { openText } from '../src/connector/open.js';
import { pickers } from '../src/connector/picker.js';
import { skillText } from '../src/connector/skill.js';
import { SOUND_DIRECTIVE } from '../src/make/audio.js';
import { FADE, SOUND_CLIENT, swell } from '../src/play/sound.js';
import { SOUND_ON } from '../src/sound/catalog.js';

/*
 * In an AI app's chat a work starts silent, and one button of tiffin's gives it its sound (owner 12-28: a card played music by itself
 * while the person was still at work with their agent). The page is not changed, and in the app nothing is. Heard in a real browser:
 * tests/card-sound.e2e.mjs.
 */
class Node_ { to: Node_[] = []; constructor(public context: Ctx) {} connect(to: Node_): Node_ { this.to.push(to); return to; } disconnect(to?: Node_): void { this.to = to ? this.to.filter((x) => x !== to) : []; } }
class End extends Node_ {}
class Gain extends Node_ { gain = { value: 1, over: 0, cancelScheduledValues() {}, setValueCurveAtTime(c: Float32Array, _t: number, s: number) { this.over = s; this.value = c.at(-1)! < 1e-6 ? 0 : c.at(-1)!; } }; }
class Ctx { state = 'running'; currentTime = 0; destination = new End(this); createGain(): Gain { return new Gain(this); } resume(): Promise<void> { return Promise.resolve(); } suspend(): Promise<void> { return Promise.resolve(); } }
class Offline extends Ctx {}

function frame(name: string | undefined) {
  class Media { real = false; paused = true; src = ''; auto = false; played = { length: 0 }; vol = 1; get volume(): number { return this.vol; } set volume(v: number) { this.vol = v; } get muted(): boolean { return this.real; } set muted(v: boolean) { this.real = v; } get autoplay(): boolean { return this.auto; } set autoplay(v: boolean) { this.auto = v; } setAttribute(): void {} play(): Promise<void> { this.paused = false; return Promise.resolve(); } pause(): void { this.paused = true; } }
  const N = class extends Node_ {}, posts: { tiffin: string }[] = [], clips: Media[] = [];
  Object.defineProperties(N.prototype, { connect: { value: Node_.prototype.connect, writable: true }, disconnect: { value: Node_.prototype.disconnect, writable: true } });
  let added: ((l: { addedNodes: unknown[] }[]) => void) | null = null;
  const parent = { postMessage: (m: { tiffin: string }) => posts.push(m) }, spoken: { volume: number }[] = [], speech: string[] = [];
  class Speech { speak(u: { volume: number }): void { spoken.push({ ...u }); } cancel(): void { spoken.length = 0; } pause(): void { speech.push('pause'); } resume(): void { speech.push('resume'); } }
  const w = Object.assign(new EventTarget(), {
    name, parent, navigator: {}, AudioContext: Ctx, OfflineAudioContext: Offline, AudioNode: N, AudioDestinationNode: End, HTMLMediaElement: Media, SpeechSynthesis: Speech, speechSynthesis: new Speech(), setTimeout, clearTimeout,
    document: Object.assign(new EventTarget(), { hidden: false, createElement: () => { const c = new Media(); clips.push(c); return c; }, querySelectorAll: () => [] }),
  });
  new Function('window', 'MutationObserver', SOUND_CLIENT)(w, class { constructor(f: typeof added) { added = f; } observe(): void {} });
  const sound = (on: boolean, source: unknown = parent, tiffin = 'sound'): void => { w.dispatchEvent(Object.assign(new Event('message'), { data: { tiffin, on }, source })); };
  const node = (c: Ctx): Node_ => new N(c);
  return { w, posts, clips, Media, sound, node, spoken, speech, enters: (m: unknown) => added?.([{ addedNodes: [m] }]) };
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

  it('goes and comes at equal power, so one that takes over from another is as loud all the way, and starts from where it stands', () => {
    expect(FADE).toEqual({ out: 120, in: 150, leave: 80, clean: 20 });
    // Both begin at once: the least of the two together, as power, until the first is gone.
    let least = 9; for (let ms = 0; ms <= 150; ms++) least = Math.min(least, swell(1, false, Math.min(1, ms / FADE.out)) ** 2 + swell(0, true, ms / FADE.in) ** 2);
    expect(least).toBeGreaterThanOrEqual(.75); expect(swell(.4, true, 0)).toBe(.4); expect(swell(.4, false, 0)).toBe(.4); expect(swell(.4, true, 1)).toBe(1);
    const f = frame('tiffin-loud'), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c); o.connect(c.destination); const g = o.to[0] as Gain;
    const says = (on: boolean, ms?: number): number => { f.w.dispatchEvent(Object.assign(new Event('message'), { data: { tiffin: 'sound', on, ms }, source: f.w.parent })); return Math.round(g.gain.over * 1000); };
    expect([says(false, FADE.out), says(true), says(false)]).toEqual([120, 150, 80]);
    // Held as another takes over, it is stopped only once it has gone out, and does not begin to go anew.
    says(true); says(false, FADE.out); g.gain.over = 0; expect((f.w as unknown as { tiffinFade: (on: boolean) => number }).tiffinFade(true)).toBe(FADE.out + FADE.clean); expect(g.gain.over).toBe(0);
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
    // It goes out over FADE (src/play/sound.ts), and is muted then; the page's own volume is as the page has it all the while.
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

/* Owner 12-28: "the dictation … the precision is really worse". The work's own sound went into the microphone with their voice (web/src/hearing.ts). */
describe('while the person speaks over a work in the app', () => {
  const faded = (): Promise<void> => new Promise((r) => setTimeout(r, 200));
  it('it is silent and plays on, and is heard again as they finish', async () => {
    const f = frame('tiffin-app'), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c), song = new f.Media(), film = new f.Media(); film.muted = true;
    o.connect(c.destination); void song.play(); void film.play(); f.sound(true); await faded(); const g = o.to[0] as Gain, clip = f.clips[0]!;
    expect([g.gain.value, song.real, song.vol]).toEqual([1, false, 1]);
    f.sound(true, undefined, 'hush'); await faded();
    expect([g.gain.value, song.real, song.muted, song.paused, c.state]).toEqual([0, true, false, false, 'running']);
    // What it starts meanwhile is silent too, and the session its sound holds is not let go.
    const next = new f.Media(), late = new (f.w.AudioContext as typeof Ctx)(), p = f.node(late); void next.play(); p.connect(late.destination);
    expect([next.real, (p.to[0] as Gain).gain.value, clip.paused]).toEqual([true, 0, false]);
    f.sound(false, undefined, 'hush'); await faded();
    expect([g.gain.value, song.real, song.vol, next.real, film.real, (p.to[0] as Gain).gain.value]).toEqual([1, false, 1, false, true, 1]);
  });
  it('one that is not the one to be heard stays silent as they finish', () => {
    const f = frame('tiffin-app'), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c); o.connect(c.destination);
    f.sound(true, undefined, 'hush'); f.sound(false, undefined, 'hush'); expect((o.to[0] as Gain).gain.value).toBe(0);
    // Come on the stage while they speak, it is heard once they have finished.
    f.sound(true, undefined, 'hush'); f.sound(true); expect((o.to[0] as Gain).gain.value).toBe(0); f.sound(false, undefined, 'hush'); expect((o.to[0] as Gain).gain.value).toBe(1);
  });
  it('what it was speaking waits and goes on; and only the app may say it', () => {
    const f = frame('tiffin-app'), c = new (f.w.AudioContext as typeof Ctx)(), o = f.node(c); o.connect(c.destination); f.sound(true);
    f.w.speechSynthesis.speak({ volume: 1 }); f.sound(true, {}, 'hush'); expect([(o.to[0] as Gain).gain.value, f.speech.join()]).toEqual([1, '']);
    f.sound(true, undefined, 'hush'); f.sound(true, undefined, 'hush'); f.sound(false, undefined, 'hush'); expect(f.speech).toEqual(['pause', 'resume']); expect(f.spoken).toHaveLength(1);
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
