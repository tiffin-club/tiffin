/*
 * The safe box (owner 12-11): the app lays its header, rail and foot over a page, and says how much of each edge in four
 * CSS variables (web/src/safe.ts, the page's bridge sets them). One text, carried by every call that makes a page (the
 * in-app maker's playbook, the keeper's maker, Hermes's guide), so no call keeps its own, older numbers. The fallbacks
 * are the app's usual room, for a page played outside the app, where nothing sets them. A constant of this repository.
 */
export const SAFE = 'The app tells every page its safe box in four CSS variables, in pixels: --tf-safe-top, --tf-safe-right, --tf-safe-bottom and --tf-safe-left. Write each with the app\'s usual room as its fallback: var(--tf-safe-top, max(96px, var(--tf-top, 0px))), var(--tf-safe-right, 72px), var(--tf-safe-bottom, 150px), var(--tf-safe-left, 0px). Every control the person touches (a button, a slider, steering, a score or other HUD) sits inside that box and stays clear of the edges it names; only backgrounds, canvases and pictures run to every edge.';

/** The page played with the hands says so, so the app can offer it the whole screen (web/src/safe.ts, the bridge's 'play'). */
export const PLAY = 'A page the person plays or steers with their hands (a game, a simulator, a 3D scene) says so with <meta name="tiffin-mode" content="play"> in its head: the app then offers it the whole screen, with its header, rail and swipes gone and the same four variables telling it the device\'s own edges. Every other page leaves the meta out.';
