import { describe, expect, it } from 'vitest';
import { FRAME } from '../src/connector/frame.js';
import { codeOf, PHONE_FLOOR, phoneAdvice, startAdvice } from '../src/make/phonefloor.js';

/* What lets a work play in the hand is in one place: told before one is made, and read back from what is sent, as advice. */
const PORT = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
const file = (name: string, text: string) => ({ name, bytes: new TextEncoder().encode(text) });

describe('the floor of a phone', () => {
  it('is told with the rest of what tiffin holds a work to', () => {
    expect(FRAME.in_the_hand).toBe(PHONE_FLOOR);
    expect(PHONE_FLOOR.start).toMatch(/50 ms or less.*compileAsync/);
  });
  it('says nothing of a work that has it, wherever it has it', () => {
    expect(phoneAdvice(PORT)).toBeNull();
    const html = PORT + '<link rel="stylesheet" href="app.css"><script src="app.js"></script><video playsinline muted></video>', code = codeOf([file('app.js', 'c.addEventListener("pointermove", go)'), file('app.css', 'canvas { touch-action: none }'), file('a.jpg', 'x')]);
    expect(code).toHaveLength(2); expect(phoneAdvice(html, code)).toBeNull();
    // three.js hears the canvas taken from it by itself.
    expect(phoneAdvice(PORT, ['new THREE.WebGLRenderer(); c.getContext("webgl2")'])).toBeNull();
  });
  it('names each thing that is missing, in one line', () => {
    expect(phoneAdvice('<h1>Tide</h1>')).toMatch(/^PHONE_FLOOR: .*width=device-width/);
    const all = phoneAdvice('<meta name="viewport" content="width=device-width"><video src="a.mp4"></video>', ['el.ontouchmove = go; c.getContext("webgl")'])!;
    for (const x of ['viewport-fit=cover', 'touch-action: none', 'playsinline', 'webglcontextlost']) expect(all).toContain(x);
    expect(all.split('\n')).toHaveLength(1);
  });
  it('tells whoever changes a work how long it held the phones it played on, where that was long', () => {
    expect([startAdvice(null), startAdvice(400), startAdvice(1000)]).toEqual([null, null, null]);
    expect(startAdvice(5230)).toMatch(/^START_LONG: .*about 5\.2 s as it started, before this change\. .*50 ms or less/);
  });
});
