import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOOKED, SERVED, THREE_DIR, THREE_VERSION, bareThree, pinnedThree, threeMap, usesThree } from '../src/play/three.js';
import { THREE_ADDONS } from '../src/play/three.gen.js';
import { playHeaders } from '../src/play/serve.js';
import { forLook } from '../src/make/critic.js';
import { STACK_GUIDE } from '../src/make/stacks.js';
import { REFERENCES } from '../src/make/reference.js';

/*
 * Staging 2026-12-16: every 3D page imported three from esm.sh at a version of its own choosing, and an addon from
 * esm.sh brought a second three with it. A page now imports three by its bare name; whatever CDN address it writes is
 * read as that name, and the server writes one import map to the one build the app serves from its own files.
 */
const PUBLIC = join(import.meta.dirname, '../web/public');
const page = (script: string, head = ''): string => `<!doctype html><html><head><title>x</title>${head}</head><body><canvas></canvas><script type="module">${script}</script></body></html>`;
const mapOf = (html: string): { imports: Record<string, string> } => JSON.parse(/<script type="importmap">(.*?)<\/script>/.exec(html)![1]!);

describe('one three.js for every page', () => {
  it('is named for a page whose own file imports it, beside what its own map names', () => {
    const filed = (head = ''): string => `<!doctype html><html><head>${head}</head><body><canvas></canvas><script type="module" src="./app.js"></script></body></html>`;
    expect(mapOf(pinnedThree(filed())).imports).toEqual({ three: SERVED.core, 'three/addons/': SERVED.addons });
    const own = '<script type="importmap">{"imports":{"gsap":"https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js"}}</script>', h = pinnedThree(filed(own));
    expect(h.match(/type="importmap"/g)).toHaveLength(1);
    expect(mapOf(h).imports).toEqual({ gsap: 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js', three: SERVED.core, 'three/addons/': SERVED.addons });
    // A classic script imports nothing by name, and a page that writes its map as it runs keeps the only one it has.
    for (const same of ['<script src="./app.js"></script>', '<script>m.type = "importmap"; document.head.append(m)</script><script type="module" src="./app.js"></script>']) expect(pinnedThree(same)).toBe(same);
  });

  it('reads any address of three on a CDN, at any version, as its bare name', () => {
    expect(bareThree(`import * as THREE from 'https://esm.sh/three@0.160.0';`)).toBe(`import * as THREE from 'three';`);
    expect(bareThree(`import * as THREE from "https://unpkg.com/three@0.150.1/build/three.module.js";`)).toBe(`import * as THREE from "three";`);
    expect(bareThree(`import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js?v=2';`)).toBe(`import * as T from 'three';`);
    expect(bareThree(`import { OrbitControls } from 'https://esm.sh/three@0.170.0/examples/jsm/controls/OrbitControls.js';`)).toBe(`import { OrbitControls } from 'three/addons/controls/OrbitControls.js';`);
    expect(bareThree(`import { OrbitControls } from 'https://esm.sh/three/addons/controls/OrbitControls';`)).toBe(`import { OrbitControls } from 'three/addons/controls/OrbitControls.js';`);
    expect(bareThree(`import { X } from 'three/examples/jsm/controls/OrbitControls.js';`)).toBe(`import { X } from 'three/addons/controls/OrbitControls.js';`);
    expect(bareThree(`import x from 'https://esm.sh/motion@15.0.2';`)).toBe(`import x from 'https://esm.sh/motion@15.0.2';`);
  });

  it('writes one import map ahead of the first script: the app\'s build, its addons, any other addon at the same version', () => {
    const h = pinnedThree(page(`import * as THREE from 'https://esm.sh/three@0.165.0';import { OrbitControls } from 'https://esm.sh/three@0.165.0/examples/jsm/controls/OrbitControls.js';import { Water } from 'three/addons/objects/Water.js';`));
    expect(h.indexOf('<script type="importmap">')).toBeLessThan(h.indexOf('<script type="module">'));
    expect(mapOf(h).imports).toEqual({
      three: `/assets/three/${THREE_VERSION}/three.module.min.js`,
      'three/addons/': `/assets/three/${THREE_VERSION}/addons/`,
      'three/addons/objects/Water.js': `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/examples/jsm/objects/Water.js`,
    });
    expect(h).not.toContain('esm.sh/three');
  });

  it('keeps the page\'s own import map entries, and only one map', () => {
    const own = '<script type="importmap">{"imports":{"three":"https://esm.sh/three@0.150.0","gsap":"https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js"}}</script>';
    const h = pinnedThree(page(`import * as THREE from 'three';import gsap from 'gsap';`, own));
    expect(h.match(/type="importmap"/g)).toHaveLength(1);
    expect(mapOf(h).imports).toMatchObject({ three: SERVED.core, gsap: 'https://cdn.jsdelivr.net/npm/gsap@3.12.5/index.js' });
  });

  it('leaves a page that does not use three as it is', () => {
    const h = page(`import { animate } from 'https://esm.sh/motion@15.0.2';`);
    expect(usesThree(h)).toBe(false);
    expect(pinnedThree(h)).toBe(h);
  });

  it('the look plays the same version from jsdelivr, a host it may load', () => {
    const looked = forLook(page(`import * as THREE from 'https://esm.sh/three@0.160.0';`));
    expect(mapOf(looked).imports.three).toBe(`https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/build/three.module.min.js`);
    expect(threeMap(`'three/addons/controls/OrbitControls.js'`, LOOKED)['three/addons/']).toBe(LOOKED.addons);
  });

  it('the build and every addon the map names are the app\'s own files, and a page may load them', () => {
    expect(existsSync(join(PUBLIC, THREE_DIR, 'three.module.min.js'))).toBe(true);
    for (const a of THREE_ADDONS) expect(existsSync(join(PUBLIC, THREE_DIR, 'addons', a)), a).toBe(true);
    expect(THREE_ADDONS).toEqual(expect.arrayContaining(['controls/OrbitControls.js', 'loaders/GLTFLoader.js', 'geometries/RoundedBoxGeometry.js', 'postprocessing/EffectComposer.js']));
    // Each addon imports three by its bare name or another kept addon by a relative path: nothing else to reach.
    for (const a of THREE_ADDONS) for (const m of readFileSync(join(PUBLIC, THREE_DIR, 'addons', a), 'utf8').matchAll(/^\s*(?:import|export)\b[^'"]*?\bfrom\s*['"]([^'"]+)['"]/gm)) {
      expect(m[1] === 'three' || m[1]!.startsWith('.'), `${a}: ${m[1]}`).toBe(true);
    }
    expect(playHeaders('https://staging.tiffin.club').get('content-security-policy')).toContain(`script-src 'unsafe-inline' 'unsafe-eval' blob: `);
    expect(playHeaders('https://staging.tiffin.club').get('content-security-policy')).toContain(`https://staging.tiffin.club${THREE_DIR}`);
  });

  it('the 3D guide and the 3D reference import three by its bare name, never from a CDN', () => {
    expect(STACK_GUIDE.threejs).toContain(`import * as THREE from 'three'`);
    expect(STACK_GUIDE.threejs).not.toMatch(/esm\.sh\/three/);
    const three = REFERENCES.find((r) => r.name === 'three-touch')!;
    expect(three.code).toContain(`from 'three'`);
    expect(three.code).not.toMatch(/esm\.sh\/three/);
  });
});
