import { describe, expect, it } from 'vitest';
import { foundIn, loadsOf, unnamed } from '../src/page/loads.js';

const gh = (at: string, name = at.split('/')[1]!) => ({ name, url: 'https://github.com/' + at });

describe('the libraries a page loads, by the addresses in its code', () => {
  it('are named as each host writes them, once each', () => {
    const at: [string, string[]][] = [
      ['https://cdn.jsdelivr.net/npm/animejs@5.1.0/+esm', ['animejs']], ['https://cdn.jsdelivr.net/npm/@theatre/core@0.7.2/+esm', ['@theatre/core']],
      ['https://cdn.jsdelivr.net/combine/npm/d3@7,npm/topojson-client@3', ['d3', 'topojson-client']], ['https://cdn.jsdelivr.net/gh/mrdoob/three.js@r180/build/three.min.js', ['github.com/mrdoob/three.js']],
      ['https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', ['leaflet']], ['https://unpkg.com/xstate', ['xstate']],
      ['https://cdnjs.cloudflare.com/ajax/libs/pixi.js/8.24.0/pixi.min.js', ['pixi.js']], ['https://cdn.tailwindcss.com', ['tailwindcss']], ['https://cdn.tailwindcss.com/3.4.1?plugins=forms', ['tailwindcss']],
      ['https://esm.sh/react-dom@19/client?deps=react@19', ['react-dom']], ['https://esm.sh/v135/*preact@10', ['preact']], ['https://esm.sh/gh/ana/harbour@main', ['github.com/ana/harbour']],
      // A picture in a repository is no library, and neither is an address the page puts together as it plays.
      ['https://cdn.jsdelivr.net/gh/ana/photos@main/night.jpg', []], ['https://esm.sh/${name}', []], ['https://cdn.jsdelivr.net/npm/${name}', []], ['https://fonts.googleapis.com/css2?family=Inter', []],
    ];
    for (const [url, names] of at) expect(loadsOf(`<script type="module">import("${url}")</script>`), url).toEqual(names);
    expect(loadsOf('<link href="https://unpkg.com/leaflet@1/a.css"><script src=https://unpkg.com/leaflet@1/a.js></script>', ['import "https://esm.sh/leaflet"'])).toEqual(['leaflet']);
    expect(loadsOf('<!-- <script src="https://unpkg.com/vue"></script> --><p>one two three</p>')).toEqual([]);
  });
  it('count three by its bare name, which tiffin serves, and not the word', () => {
    for (const code of ["import * as T from 'three'", 'import{O}from"three/addons/controls/OrbitControls.js"', "await import('three')"]) expect(loadsOf('', [code]), code).toEqual(['three']);
    expect(loadsOf("<script>const n = ['one', 'two', 'three']</script>")).toEqual([]);
  });
});

describe('what a list leaves out', () => {
  it('is nothing where a line names the package, its repository or its maker, however either is spelt', () => {
    for (const [pkg, line] of [['three', gh('mrdoob/three.js')], ['animejs', gh('juliangarnier/anime')], ['pixi.js', gh('pixijs/pixijs')], ['@theatre/core', gh('theatre-js/theatre')], ['@dimforge/rapier3d-compat', gh('dimforge/rapier.js')],
      ['@mkkellogg/gaussian-splats-3d', gh('mkkellogg/GaussianSplats3D')], ['matter-js', gh('liabru/matter-js')], ['d3-scale', gh('d3/d3')], ['react-dom', gh('facebook/react')], ['vue', gh('vuejs/core')], ['@react-three/fiber', gh('pmndrs/react-three-fiber')],
      ['lottie-web', gh('airbnb/lottie-web')], ['tone', gh('Tonejs/Tone.js')], ['tailwindcss', gh('tailwindlabs/tailwindcss')], ['github.com/mrdoob/three.js', gh('MrDoob/Three.js')]] as const) expect(unnamed([pkg], [line]), pkg).toEqual([]);
  });
  it('is each one no line names, a library built on a named one among them', () => {
    expect(unnamed(['three', 'three-mesh-bvh', 'github.com/ana/harbour', 'gsap'], [gh('mrdoob/three.js'), gh('ana/other')])).toEqual(['three-mesh-bvh', 'github.com/ana/harbour', 'gsap']);
    expect(unnamed(['three'], [])).toEqual(['three']);
  });
});

describe('the projects its code comes from', () => {
  const at = (html: string, js: string[] = []) => foundIn(html, js).map((x) => x.url.replace('https://github.com/', ''));
  it('are known by the address a library is loaded from, and by what a bundled one keeps at its head', () => {
    expect(foundIn("<script type=module>import * as T from 'three'</script>")).toEqual([{ name: 'three.js', url: 'https://github.com/mrdoob/three.js', license: 'MIT' }]);
    expect(at('<script src="https://cdn.jsdelivr.net/npm/@dimforge/rapier3d-compat@0.14/+esm"></script>', ['import "https://esm.sh/d3-scale@4"'])).toEqual(['dimforge/rapier.js', 'd3/d3']);
    expect(at('', ['/**\n * @license\n * Copyright 2010-2024 Three.js Authors\n * SPDX-License-Identifier: MIT\n */const a=1', '/*! howler.js v2.2.4 | (c) 2013-2020 | https://github.com/goldfire/howler.js */'])).toEqual(['mrdoob/three.js', 'goldfire/howler.js']);
  });
  it('are each there once, and nothing is made up of what tiffin does not know', () => {
    expect(at('<script src="https://unpkg.com/react@19/x.js"></script><script src="https://unpkg.com/react-dom@19/x.js"></script>', ['/** @license React v19 */'])).toEqual(['facebook/react']);
    expect(at('<script src="https://unpkg.com/some-small-thing@1"></script>', ['/* see https://github.com/ana/notes */ const three = 3'])).toEqual([]);
  });
});
