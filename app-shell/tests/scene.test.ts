import { describe, expect, it } from 'vitest';
import { SPEC, WRITE } from '../src/page/make.js';
import { breaks } from '../src/make/inspect.js';
import { specOf } from '../src/make/order.js';
import { REFERENCES } from '../src/make/reference.js';

/*
 * Owner 12-11: past still magazine cards, to pages a person turns, drags and plays with (3D, shaders, physics). Stage 1
 * of three: the work order fixes the scene in numbers before a line is built (its size, camera, lights, materials, the
 * gestures, and the order things give way in: look, then the frame budget, then weight). Stage 2: the build follows
 * concrete references (hex, roughness, metalness, sizes), never adjectives.
 */
const BASE = { title: 'A die you throw', theme: '#1f2a44', palette: ['#1f2a44', '#f2ede4', '#c8553d'], kit: null, front: '0s it falls', touch: 'drag to throw', back: [{ role: 'r', text: 't', link: null }], pictures: [], copy: [] };
const SCENE = {
  kind: 'three', region: { w: 390, h: 520 },
  camera: { fov: 35, position: [0, 3.2, 6.5], target: [0, 0.4, 0] },
  lights: [{ kind: 'key', color: '#fff4e0', intensity: 2.4, position: [3, 6, 4] }, { kind: 'fill', color: '#9db4ff', intensity: 0.6, position: [-4, 2, -2] }],
  materials: [{ part: 'die body', color: '#f2ede4', roughness: 0.35, metalness: 0, ref: 'cast resin of a casino die' }],
  gestures: [{ gesture: 'drag', changes: 'throws the die; its speed sets the spin' }],
  budget: { frameMs: 11, pixelRatio: 2 },
};
const order = (scene: unknown = SCENE) => JSON.stringify({ ...BASE, scene });

describe('the work order fixes the scene in numbers first', () => {
  it('says so, and in what order things give way', () => {
    expect(SPEC).toMatch(/"scene"/);
    expect(SPEC).toMatch(/look first, then the frame budget \(11 ms a frame, 60 frames a second\), then weight/);
    expect(SPEC).toMatch(/never adjectives/);
    expect(WRITE).toMatch(/the scene's numbers as written/);
  });

  it('reads a scene only when its numbers are whole', () => {
    const s = specOf(order())!;
    expect(s.scene).toMatchObject({ kind: 'three', camera: { fov: 35 }, budget: { frameMs: 11, pixelRatio: 2 } });
    // A page with no scene is still a page.
    expect(specOf(JSON.stringify(BASE))!.scene).toBeNull();
    for (const bad of [
      { ...SCENE, camera: { fov: 'wide', position: [0, 1, 2], target: [0, 0, 0] } },
      { ...SCENE, camera: { fov: 35, position: [0, 1], target: [0, 0, 0] } },
      { ...SCENE, lights: [{ kind: 'key', color: 'warm', intensity: 2, position: [1, 1, 1] }] },
      { ...SCENE, materials: [{ part: 'body', color: '#ffffff', ref: 'premium' }] },
      { ...SCENE, gestures: [] },
    ]) expect(specOf(order(bad))).toBeNull();
  });

  it('holds the built page to the scene: its camera, lights, materials, pixel ratio and the touch it answers', () => {
    const s = specOf(order())!;
    const html = `<!doctype html><html><head><title>A die you throw</title><meta name="theme-color" content="#1f2a44"><style>@media (prefers-reduced-motion: reduce) { * { animation: none } }</style></head><body>
<section class="face front"><canvas style="touch-action:none"></canvas></section><section class="face back">t</section>
<script type="module">import * as THREE from 'https://esm.sh/three@0.170.0';
var cam = new THREE.PerspectiveCamera(35, 1, .1, 50); var k = new THREE.DirectionalLight(0xfff4e0, 2.4), f = new THREE.DirectionalLight(0x9db4ff, .6);
var m = new THREE.MeshStandardMaterial({ color: 0xf2ede4, roughness: .35, metalness: 0 }); r.setPixelRatio(Math.min(devicePixelRatio, 2));
el.addEventListener('pointerdown', go); var c = '#1f2a44 #c8553d'; window.tiffinTime && tiffinTime(0, 9);</script></body></html>`;
    expect(breaks(s, html)).toEqual([]);
    expect(breaks(s, html.replace('PerspectiveCamera(35', 'PerspectiveCamera(60'))).toContain('the camera\'s field of view is 35');
    expect(breaks(s, html.replace('0x9db4ff', '0x123456'))).toContain('the fill light is #9db4ff');
    expect(breaks(s, html.replace('0xf2ede4', '0x000000').replace(/#f2ede4/g, ''))).toContain('the die body is #f2ede4');
    expect(breaks(s, html.replace('Math.min(devicePixelRatio, 2)', 'devicePixelRatio'))).toContain('the canvas runs at a pixel ratio of 2 at most');
    expect(breaks(s, html.replace('touch-action:none', ''))).toContain('the dragged element takes touch-action: none, so a drag moves the scene and not the page');
    expect(breaks(s, html.replace("addEventListener('pointerdown', go)", ''))).toContain('the page listens for pointer events, so the finger moves the scene');
  });
});

describe('working code for a scene the finger moves', () => {
  const ref = REFERENCES.find((r) => r.name === 'three-touch')!;
  it('drags with inertia, pinches to zoom, and keeps the page from turning under the finger', () => {
    expect(ref.code).toMatch(/touch-action: ?none|touchAction = 'none'/);
    expect(ref.code).toMatch(/pointerdown/);
    expect(ref.code).toMatch(/pinch|getCoalescedEvents|pointers/);
    expect(ref.code).toMatch(/Math\.min\(window\.devicePixelRatio \|\| 1, 2\)/);
    expect(ref.code).toMatch(/tiffinTime/);
  });
});
