/*
 * The safe box: the app draws a page in the room its header, rail and foot leave (owner 12-13), and says what still lies
 * over each edge (in focus: the device's own and the button back) in four CSS variables (web/src/safe.ts, the page's bridge sets them). One text, carried by every call that makes a page (the
 * in-app maker's playbook, the keeper's maker, Hermes's guide), so no call keeps its own, older numbers. The fallbacks
 * are 0: out of focus, and outside the app, nothing lies over the page. A constant of this repository.
 */
export const SAFE = 'The app draws every page in the room its header and foot leave. On a phone its rail of buttons floats over the page\'s right edge (on a wider screen it has a column of its own); when the page has the whole screen (focus) the device\'s own edges and the one button back lie over it. The app says how much in four CSS variables, in pixels: write var(--tf-safe-top, 0px), var(--tf-safe-right, 0px), var(--tf-safe-bottom, 0px) and var(--tf-safe-left, 0px). Every control the person touches (a button, a slider, steering, a score or other HUD) sits inside that box; only backgrounds, canvases and pictures run to every edge.';

/** The page played with the hands says so, so the app can offer it the whole screen (web/src/safe.ts, the bridge's 'play'). */
export const PLAY = 'A page the person plays or steers with their hands (a game, a simulator, a 3D scene) says so with <meta name="tiffin-mode" content="play"> in its head: the app then offers it the whole screen, with its header, rail and swipes gone and the same four variables telling it the device\'s own edges. Every other page leaves the meta out.';
