import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GUIDE } from '../src/hermes/gateway.js';
import { FRAME, SCRIM } from '../src/make/frame.js';
import { MAKE } from '../src/make/maker.js';
import { PLAYBOOK } from '../src/page/make.js';
import { SCRIPT_HOSTS } from '../src/play/serve.js';

/*
 * How a photograph sits on a screen. The text is what every maker is told; the floor it points at is measured by layout
 * (tests/geometry.test.ts, IMG_CROPPED). These tests hold that the text says the two ways, that every call that makes a
 * page carries it once, and that the library it names is one a page may load.
 */
describe('how a photograph sits on a screen', () => {
  it('says: whole over its own blur where the shapes are far apart, cropped to the subject where they are close', () => {
    expect(FRAME).toMatch(/object-fit: contain, in front of a blurred, darkened copy/);
    expect(FRAME).toMatch(/object-fit: cover is right, with object-position put on the subject by smartcrop\.js/);
    expect(FRAME).toContain('under half of it');
    for (const size of ['390 to 466', '678 to 890', '890 wide and 626 tall']) expect(FRAME).toContain(size);
  });
  it('names a library from a host a page may load from', () => {
    const host = /https:\/\/([^/]+)\//.exec(FRAME)![1]!;
    expect(SCRIPT_HOSTS as readonly string[]).toContain(host);
  });
  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each', () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(FRAME).length - 1).toBe(1);
  });
  it('is in the connector\'s make-page skill too', () => {
    expect(readFileSync(new URL('../../plugins/tiffin/skills/make-page/SKILL.md', import.meta.url), 'utf8')).toMatch(/`object-fit: contain`, in front of a blurred, darkened copy[\s\S]*`object-fit: cover` with `object-position`/);
  });

  it('puts a dark scrim under words and figures set on a photograph, a gradient or a translucent backdrop, and says how dark', () => {
    expect(SCRIM).toMatch(/linear-gradient/);
    expect(SCRIM).toMatch(/translucent backdrop/);
    expect(SCRIM).toMatch(/4\.5:1/);
  });
  it('is in the in-app playbook, the keeper\'s maker and Hermes\'s guide, once each, and in the connector\'s skill', () => {
    for (const text of [PLAYBOOK, MAKE, GUIDE]) expect(text.split(SCRIM).length - 1).toBe(1);
    expect(readFileSync(new URL('../../plugins/tiffin/skills/make-page/SKILL.md', import.meta.url), 'utf8')).toMatch(/dark scrim[\s\S]*linear-gradient/);
  });
});
