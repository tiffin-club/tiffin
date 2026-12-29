/*
 * What kind of work a page is (2026-12-28): an editorial page (about a subject — an edition, a report, a magazine
 * chapter), or an interactive work that is itself the thing: a 3D world, a game, a simulation or a creative tool drawn
 * in code. Read from the page's own code and its script files alone, by plain code.
 *
 * A real build's review asked for it: a 3D toy world with 2,373 parts was scored 5 of 8 because it brought no real
 * photograph, no external source link and no recorded audio — editorial asks that make sense for a page about something
 * and not for a world made of code. The genre only decides which quality checks are not counted for the work and which
 * advice is left out; it is never a rule for how the work is written, and nothing here refuses a page.
 */
export type Genre = 'editorial' | 'interactive';

/** Editorial checks that are not counted for an interactive work: a real photograph, an outside source link, and a recorded voice or music. */
export const NOT_COUNTED: Record<Genre, readonly string[]> = { editorial: [], interactive: ['media', 'sound', 'leads_on'] };

/** A 3D or WebGL scene, or a canvas/WebGL engine: the page draws the thing itself (three.js, a WebGL context, an engine). */
const WEBGL = /\bgetContext\s*\(\s*['"](?:webgl2?|experimental-webgl)['"]|\bWebGLRenderer\b|\bnew\s+THREE\.|\bTHREE\.(?:Scene|WebGLRenderer|PerspectiveCamera|OrthographicCamera|Mesh|Group)\b|\bfrom\s+['"]three(?:['"/]|$)|\bfrom\s*['"]three\/|\bBabylon\.|\bPIXI\.|\bcreateGraphics\s*\(|\bOffscreenCanvas\b/;
/** A canvas, drawn on (a 2D context or a canvas made by the script). */
const CANVAS = /<canvas\b|\bcreateElement\s*\(\s*['"]canvas['"]\s*\)|\bgetContext\s*\(\s*['"]2d['"]/i;
/** A frame loop. */
const LOOP = /\brequestAnimationFrame\s*\(/;
/** A key is held or pressed, or a finger/the pointer drags across the canvas. */
const KEY = /\bonkey(?:down|up|press)\b|\baddEventListener\s*\(\s*['"]key(?:down|up|press)['"]/i;
const DRAG = /\bon(?:pointer|mouse)down\b|\bontouchstart\b|\baddEventListener\s*\(\s*['"](?:pointerdown|mousedown|touchstart)['"]/i;
const MOVE = /\bon(?:pointer|mouse)move\b|\bontouchmove\b|\baddEventListener\s*\(\s*['"](?:pointermove|mousemove|touchmove)['"]/i;

const codeOf = (html: string, files: readonly { name: string; bytes?: Uint8Array }[]): string => `${html}\n${files
  .filter((f) => /\.m?js$/i.test(f.name) && f.bytes)
  .map((f) => new TextDecoder().decode(f.bytes)).join('\n')}`;

/**
 * The kind of work a page is. `interactive`: a WebGL/3D scene or engine, or a canvas the script draws every frame and
 * the person steers by key or by dragging (a game, a simulation, a creative tool). Anything else is editorial.
 */
export function genreOf(html: string, files: readonly { name: string; bytes?: Uint8Array }[] = []): Genre {
  const code = codeOf(html, files);
  if (WEBGL.test(code)) return 'interactive';
  if (CANVAS.test(code) && LOOP.test(code) && (KEY.test(code) || (DRAG.test(code) && MOVE.test(code)))) return 'interactive';
  return 'editorial';
}

/** The genre as a reader of a quality answer is told it; empty for an editorial page. */
export const genreSaid = (genre: Genre, notCounted: readonly string[] = NOT_COUNTED[genre]): string => (genre === 'interactive' && notCounted.length
  ? `Kind: an interactive work (a 3D world, game, simulation or creative tool drawn in code): the editorial asks — ${notCounted.join(', ')} — are not counted here.`
  : '');
