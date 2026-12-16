import { describe, expect, it } from 'vitest';
import { SCRIPT_HOSTS } from '../src/play/serve.js';
import { NEVER_SAID } from '../src/model/persona.js';
import { STACKS, type FrontMotion } from '../src/make/lens.js';
import { SCENE_STACKS, STACK_GUIDE, stackPart, stacksFor } from '../src/make/stacks.js';
import { SCENE } from '../src/make/scene.js';
import { PLAYBOOK, SPEC, WRITE } from '../src/page/make.js';

describe('the stacks: what a page of each kind is built with, one guide to a page', () => {
  it('has one guide for each stack the lens may name, and none the lens cannot', () => {
    expect(Object.keys(STACK_GUIDE).sort()).toEqual([...STACKS].sort());
  });
  it('is a few hundred tokens each (about four characters a token): too short says nothing, too long is the playbook again', () => {
    for (const [name, text] of Object.entries(STACK_GUIDE)) {
      expect(text.length, name).toBeGreaterThan(1200);
      expect(text.length, name).toBeLessThan(2000);
    }
  });
  it('loads a library only from the hosts a page may load from, and fetches nothing: the page has no network', () => {
    const hosts = Object.values(STACK_GUIDE).flatMap((t) => [...t.matchAll(/https:\/\/([a-z0-9.-]+)/gi)].map((m) => m[1]!));
    expect(hosts.length).toBeGreaterThan(0);
    for (const h of hosts) expect(SCRIPT_HOSTS as readonly string[], h).toContain(h);
    for (const [name, text] of Object.entries(STACK_GUIDE)) expect(text, name).not.toMatch(/\bfetch\(|XMLHttpRequest|WebSocket/);
  });
  it('names the kit by its calls as the kit has them, and the safe box as the app has it', () => {
    const all = Object.values(STACK_GUIDE).join('\n');
    for (const call of all.match(/\btk\.[a-z.]+/g) ?? []) expect(['tk.scrub', 'tk.flip', 'tk.spring.at'], call).toContain(call);
    expect(all).not.toMatch(/tiffinKit/);
  });
  it('keeps what stays inside, and the words tiffin never says, out of a text that goes to a model', () => {
    for (const [name, text] of Object.entries(STACK_GUIDE)) {
      expect(text, name).not.toMatch(/#\d{2,}|\bPR\b|owner|campsite|staging|\.club/i);
      for (const w of NEVER_SAID) expect(text.toLowerCase(), name).not.toContain(w);
      expect(text, name).not.toMatch(/🍱|🥡|🍙|🍛/u);
    }
  });
  it('the commerce guide takes no payment and leaves the sale to the store', () => {
    const c = STACK_GUIDE.commerce;
    expect(c).toMatch(/takes no payment/);
    expect(c).toMatch(/rel="noopener sponsored"/);
    expect(c).toMatch(/comes? from the material and nowhere else/);
  });
  it('hands the page its guides as one part named "stack": one guide for one stack, and none where there is none or the stack is not ours', () => {
    // A scene stack (3D, canvas) carries the scene contract after its guide (src/make/scene.ts); no other does.
    for (const s of STACKS) expect(stackPart([s])).toEqual({ name: 'stack', text: SCENE_STACKS.includes(s) ? `${STACK_GUIDE[s]}\n\n${SCENE}` : STACK_GUIDE[s] });
    expect(stackPart([])).toBeNull();
    for (const bad of ['rust', '', '__proto__', 'constructor', 'toString']) expect(stackPart([bad as never])).toBeNull();
  });
  it('puts two guides in one part, the first first, none twice, never a third', () => {
    expect(stackPart(['threejs', 'chart'])!.text).toBe(`${STACK_GUIDE.threejs}\n\n${STACK_GUIDE.chart}\n\n${SCENE}`);
    expect(stackPart(['chart', 'chart'])!.text).toBe(STACK_GUIDE.chart);
    expect(stackPart(['chart', 'canvas', 'commerce'])!.text).toBe(`${STACK_GUIDE.chart}\n\n${STACK_GUIDE.canvas}\n\n${SCENE}`);
    expect(stackPart(['chart', 'editorial'])!.text).not.toContain(SCENE);
  });
});

describe('the stacks a scenario needs', () => {
  const scenario = (frontMotion: FrontMotion) => ({ frontMotion, audio: { use: false }, backApp: 'a small app' });
  it('the front\'s own guide comes first: threejs is threejs, canvas2d is canvas, editorial is editorial', () => {
    expect(stacksFor({ scenario: scenario('threejs') })).toEqual(['threejs']);
    expect(stacksFor({ scenario: scenario('canvas2d') })).toEqual(['canvas']);
    expect(stacksFor({ scenario: scenario('editorial') })).toEqual(['editorial']);
  });
  it('what the lens named for the scenario follows, none twice, two at most', () => {
    expect(stacksFor({ scenario: scenario('threejs'), stack: ['chart'] })).toEqual(['threejs', 'chart']);
    expect(stacksFor({ scenario: scenario('threejs'), stack: ['threejs', 'commerce'] })).toEqual(['threejs', 'commerce']);
    expect(stacksFor({ scenario: scenario('editorial'), stack: ['chart', 'commerce'] })).toEqual(['editorial', 'chart']);
  });
  it('a lens with no scenario gives the stacks it named, and with neither there are none', () => {
    expect(stacksFor({ stack: ['commerce', 'chart'] })).toEqual(['commerce', 'chart']);
    expect(stacksFor({})).toEqual([]);
    expect(stacksFor(null)).toEqual([]);
    expect(stacksFor(undefined)).toEqual([]);
  });
});

describe('the stacks stay out of the instructions', () => {
  it('is never in the instructions: the playbook, the order and the build stay one text whatever the stack', () => {
    for (const text of Object.values(STACK_GUIDE)) for (const i of [PLAYBOOK, SPEC, WRITE]) expect(i).not.toContain(text.split('\n')[1]!);
    expect(PLAYBOOK).toMatch(/When the material has "stack"/);
  });
});
