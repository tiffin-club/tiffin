import type { Part } from '../safety/outside.js';
import { STACKS_AT_MOST, type FrontMotion, type Lens, type Stack } from './lens.js';
import { SCENE } from './scene.js';

/*
 * What a page's heart is built with. The lens names the page's scenario and up to two stacks (src/make/lens.ts STACKS);
 * the page's call reads the guides they make (stacksFor, at most two) as one named part of its material, and no other. The playbook, the work order's and the builder's
 * instructions stay constants, the same for every page, so they are not changed by which stack a page takes; what
 * differs from page to page is only this part, in the material. The guides hold what a page of that kind breaks on
 * (a canvas with no height, a chart of fetched numbers, a scene lit by nothing), not its look: the look stays the
 * kit's and the lens's. Libraries are only from the page's script hosts (src/play/serve.ts, held by the test), and the page has no network when it plays, so
 * nothing in a guide is fetched at play time. The kit's calls (src/play/microkit.ts) are used by name, not told again.
 * Each guide is a constant of this repository, 300 to 500 tokens.
 */
export const STACK_GUIDE: Readonly<Record<Stack, string>> = {
  threejs: [
    'Stack: 3D with three.js. The heart of the page is a real object the finger moves.',
    'Load it in <script type="module"> with import * as THREE from \'three\' and an addon by its bare name (import { OrbitControls } from \'three/addons/controls/OrbitControls.js\'): tiffin serves one pinned three.js and writes the import map itself, so never an address of three on a CDN and never an import map of your own. No other 3D library, and no model or texture file: the page has no network, so build the shape from geometry and draw any texture on a canvas.',
    'Build once, move per frame: make the renderer, scene, camera, lights, geometry and materials before the first frame, never inside one. renderer.setPixelRatio(Math.min(devicePixelRatio, 2)). Size the canvas from its box with setSize(w, h, false), again on resize; the box has a CSS height, never 0.',
    'Light it with a key light and a fill or a hemisphere light, and give it a shadow (castShadow on the object, receiveShadow on a ShadowMaterial floor). One flat colour under no light reads as a failed scene.',
    'The finger: pointer events on the canvas with touch-action: none. One pointer turns the object and lets go with its speed (inertia); two pinch the camera. The answer starts within 100 ms and comes to rest within two seconds.',
    'The front runs through tk.scrub(dur, t => render(t)); render(t) sets the camera and the object from t alone, so the front can be held and scrubbed.',
    'Before it is done: render once at t = 0 so the canvas is never empty. The scene stays inside its own region and no text sits over it. Put new WebGLRenderer in a try; if it throws, draw the same object flat on a 2D canvas, so the screen is never blank.',
  ].join('\n'),

  chart: [
    'Stack: a chart. The heart of the page is numbers drawn on axes.',
    'Draw it as inline SVG you write yourself, up to about 60 points a series: lines, bars and areas are <path> and <rect> made from the numbers, so every value is a function of t and the chart can be held and scrubbed (stroke-dasharray with stroke-dashoffset for a line that draws itself, bar heights from t). Where a library saves work, use Chart.js from https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.min.js with animation: false, and update it from t yourself.',
    'The page has no network. The numbers are a literal array in the page, each with where it came from; never fetch them. A number that was not found is not drawn and not filled in: a gap is drawn as a gap.',
    'What a chart breaks on: a box with no height (give it a CSS height; Chart.js in a zero-height box draws nothing); labels cut at an edge or under the safe box (type of 12 px or more, margin on every side of the plot, a tick every few values and not every one); more than five series (the palette, one accent on the series that matters, the rest in the ink colour); bars on an axis that starts above zero; no unit on the axis or on the first label.',
    'Say the one reading of the chart in a headline above it, and draw the line or bar that shows it in the accent colour. The finger moves a value: drag a cursor along the series, or tap a bar for its number. The readout answers within 100 ms.',
    'Before it is done: draw once at t = 0 with the axes in place, so the box is never empty.',
  ].join('\n'),

  canvas: [
    'Stack: 2D canvas. The heart of the page is a scene, particles or a toy drawn by script.',
    'One <canvas> a scene, sized from its box: read getBoundingClientRect, set width and height to the box times Math.min(devicePixelRatio, 2), scale the context by that ratio, and do it again on resize. The box has a CSS height; a canvas of 0 by 0 is a blank page.',
    'The front is a function of t: draw(t) uses t and fixed numbers only. For chance use a seeded generator with a constant seed, so t = 3 looks the same each time it is drawn, and never Math.random in a frame. Run it with tk.scrub(dur, draw).',
    'A toy the finger plays (a drop, a spring, a pile) steps its physics at a fixed 1/120 s with the frame time capped at 1/30 s, so a slow frame never throws it. It stops drawing when its energy is below a small epsilon, and the next touch wakes it.',
    'Budget: 11 ms a frame. About 800 particles or 200 sprites at most; draw many alike in one path and not one fill each; make a gradient or texture once on an offscreen canvas and draw that, never a new gradient every frame.',
    'Pointer events on the canvas with touch-action: none; the answer starts within 100 ms.',
    'Before it is done: draw frame 0 before the first animation frame, so the canvas never starts empty. A control drawn on the canvas sits inside the safe box.',
  ].join('\n'),

  editorial: [
    'Stack: an editorial page. The heart of the page is type, photographs and timing, a magazine spread in motion.',
    'Type: the kit\'s two typefaces; display at 32 px or more and body at 15 px or more; at most three blocks of text a face and a third of each face left open; side margins of 24 px or more. Break lines at the end of a phrase: text-wrap: balance on headlines, text-wrap: pretty on body.',
    'Pictures only from "pictures" and "photos", by their names, large. A photograph runs edge to edge with object-fit: cover and a slow zoom from t (scale 1 to 1.08 over the front\'s length); words over it sit on a scrim. Where there is no photograph, build the depth from type, a gradient and SVG, never one flat colour.',
    'Motion: each block enters with opacity, translateY and clip-path together on cubic-bezier(0.22, 1, 0.36, 1), 60 ms after the one before, worked out from t (tk.spring.at(t, {from, to}) is a spring that can be scrubbed). Run the clock with tk.scrub(dur, draw); at its end the back face shows.',
    'Depth from the kit, once each: tk-grain over the front, tk-glass for a pane over a photograph.',
    'The back face works: what to read or open next, each a link from the material. A tap on a card grows it with tk.flip or a spring, and the answer starts within 100 ms.',
    'Before it is done: at 360 px wide every headline fits its box with no word cut off, and no text sits under the header, the rail or the foot.',
  ].join('\n'),

  commerce: [
    'Stack: a product on one screen, made to be bought from. The heart of the page is the thing and its photographs.',
    'Everything about the product (name, price, currency, stock, options, links) comes from the material and nowhere else; what is not there is not on the page. Write a price with Intl.NumberFormat and the currency the material gives. An option out of stock shows as out of stock, and its button is off.',
    'The page takes no payment and asks for no card, address or login: it has no form that collects them. The buy button opens the store\'s own product page, a full https address from the material, in a new tab (target="_blank" rel="noopener sponsored"), and says where it goes. Anything to buy or book says "sponsored": true or false in the data.',
    'Photographs only from "pictures", large, the main material; the product is shown whole. Pick the lead photograph first. A tap on an option swaps the photograph and the price within 100 ms (tk.flip turns a card to its other side; a spring slides a thumbnail strip).',
    'The front plays the product in about eight seconds from t (tk.scrub): the photograph, then the name, then the price, one after the other 60 ms apart. The back answers touch: the options, the photograph strip and the buy button, inside the safe box and never under the foot.',
    'Before it is done: every price on the page is one the material gives, the buy link is the store\'s, and no picture is one you were not given.',
  ].join('\n'),
};

/** The stacks whose page is a scene, built to the scene contract (src/make/scene.ts). */
export const SCENE_STACKS: readonly Stack[] = ['threejs', 'canvas'];

/** The guide each front motion is built with. */
const OF_FRONT: Readonly<Record<FrontMotion, Stack>> = { threejs: 'threejs', canvas2d: 'canvas', editorial: 'editorial' };

/**
 * The stacks a page is built with, assembled from its scenario: the front's own first, then what the lens named for the
 * scenario, none twice, at most STACKS_AT_MOST. A lens with no scenario gives the stacks it named; with neither, none.
 */
export function stacksFor(lens: Pick<Lens, 'stack' | 'scenario'> | null | undefined): Stack[] {
  const all = [...(lens?.scenario ? [OF_FRONT[lens.scenario.frontMotion]] : []), ...(lens?.stack ?? [])];
  return [...new Set(all)].filter((x) => Object.hasOwn(STACK_GUIDE, x)).slice(0, STACKS_AT_MOST);
}

/** The guides of those stacks, as one part of a page's material, the front's first; null where there are none. */
export function stackPart(stacks: readonly Stack[]): Part | null {
  const kept = stacks.filter((x, i) => Object.hasOwn(STACK_GUIDE, x) && stacks.indexOf(x) === i).slice(0, STACKS_AT_MOST);
  const guides = kept.map((x) => STACK_GUIDE[x]);
  // A scene, a game or a toy (the 3D or canvas stack) is built to the scene contract; no other page reads it.
  if (kept.some((x) => SCENE_STACKS.includes(x))) guides.push(SCENE);
  return guides.length ? { name: 'stack', text: guides.join('\n\n') } : null;
}
