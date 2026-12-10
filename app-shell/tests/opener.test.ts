import { describe, expect, it } from 'vitest';
import { backCloses, inApp, openOut, OUT } from '../web/src/opener.js';

/*
 * Owner 12-11: a link or a clip in the talk left the app, while the same link in a page played in the app's player
 * or opened the in-app browser. Every way out goes through one opener the Player listens to, and the system's back
 * closes what it opened.
 */
describe('one way out of the app', () => {
  it('a link anywhere in the app is handed to the Player, which decides where it goes', () => {
    const at = new EventTarget(), heard: string[] = [];
    at.addEventListener(OUT, (e) => heard.push((e as CustomEvent<string>).detail));
    openOut('https://www.youtube.com/watch?v=dQw4w9WgXcQ', at);
    expect(heard).toEqual(['https://www.youtube.com/watch?v=dQw4w9WgXcQ']);
  });
  it('a plain tap stays in the app; a tap with a modifier is the browser\'s own', () => {
    const tap = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
    expect(inApp(tap)).toBe(true);
    expect(inApp({ ...tap, metaKey: true })).toBe(false);
    expect(inApp({ ...tap, button: 1 })).toBe(false);
  });
});

describe('back closes what was opened', () => {
  const fake = () => {
    const states: unknown[] = [null];
    const at = new EventTarget();
    const h = {
      get state() { return states.at(-1); },
      pushState: (s: unknown) => { states.push(structuredClone(s)); },
      back: () => { states.pop(); at.dispatchEvent(new Event('popstate')); },
    };
    return { h, at, states };
  };
  it('the system back closes it, once', () => {
    const { h, at, states } = fake();
    let closed = 0;
    backCloses(() => { closed += 1; }, h, at);
    expect(states).toHaveLength(2);
    h.back();
    expect(closed).toBe(1);
    expect(states).toHaveLength(1);
  });
  it('closed by its own button, its history entry is taken back without closing twice', () => {
    const { h, at, states } = fake();
    let closed = 0;
    const done = backCloses(() => { closed += 1; }, h, at);
    done();
    expect(states).toHaveLength(1);
    expect(closed).toBe(0);
  });
  it('back closes the top layer only', () => {
    const { h, at } = fake();
    const shut: string[] = [];
    backCloses(() => shut.push('player'), h, at);
    backCloses(() => shut.push('sheet'), h, at);
    h.back();
    expect(shut).toEqual(['sheet']);
    h.back();
    expect(shut).toEqual(['sheet', 'player']);
  });
});
