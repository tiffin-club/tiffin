import { describe, expect, it } from 'vitest';
import { SCENE } from '../src/make/scene.js';
import { stackPart } from '../src/make/stacks.js';
import { GUIDE } from '../src/hermes/gateway.js';
import { FRONT_IDLE, PHONE, floorOf, machineFaults, type Look } from '../src/make/critic.js';
import { PLAYBOOK } from '../src/page/make.js';

/*
 * G4 of the 2026-12-16 3D comparison: a scene, a game or a toy is built to its own contract (front: the canvas and a
 * minimal HUD; back: presets, stats and controls; the turn both ways; one loop, on the face that shows), carried only
 * where it applies, and its last rule is held by the look.
 */
describe('the scene contract', () => {
  it('says each face\'s one job, the turn both ways, and one loop on the face that shows', () => {
    expect(SCENE).toMatch(/Front \(\.face\.front\): the scene's canvas fills the whole face/);
    expect(SCENE).toMatch(/minimal HUD: the title and at most two live readouts/);
    expect(SCENE).toMatch(/Back \(\.face\.back\): the scene's panel[^\n]*presets[^\n]*stats[^\n]*controls/);
    expect(SCENE).toMatch(/The turn works both ways/);
    expect(SCENE).toMatch(/cancelled \(cancelAnimationFrame\) when the front hides \(the turn, tiffinhold\) and started again when it shows/);
  });
  it('travels only with a scene: the 3D and canvas stacks and Hermes\'s guide, never the playbook every page reads', () => {
    expect(stackPart(['threejs'])!.text).toContain(SCENE);
    expect(stackPart(['canvas'])!.text).toContain(SCENE);
    for (const s of ['editorial', 'chart', 'commerce'] as const) expect(stackPart([s])!.text).not.toContain(SCENE);
    expect(GUIDE).toContain(SCENE);
    expect(PLAYBOOK).not.toContain(SCENE);
  });
});

describe('the look holds the loop: a front canvas drawn behind the back goes back to the builder', () => {
  it('watches the front\'s canvases with the back up, after the turn', () => {
    const at = (n: string): number => PHONE.names.indexOf(n);
    expect(at('idle')).toBeGreaterThan(at('turn'));
    expect(at('idle')).toBeLessThan(at('reset'));
    expect(PHONE.steps[at('idle')]).toEqual({ eval: FRONT_IDLE });
  });
  it('says what to do in the builder\'s words', () => {
    const floor = floorOf(null, null, null, [['front-loop', 'canvas#scene, 36 draws in 600 ms']]);
    const look: Look = { frameMs: 4, errors: [], floor };
    expect(machineFaults(look)).toEqual([expect.stringMatching(/^the front's loop still draws while the back shows: canvas#scene, 36 draws in 600 ms; cancel its requestAnimationFrame when the front hides/)]);
  });
});
