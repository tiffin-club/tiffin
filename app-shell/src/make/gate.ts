import { kitIn } from '../page/kit.js';
import { htmlFaults, type Fault } from '../track/character.js';
import { externalImports, scriptFaults } from './scripts.js';
import { bareThree, ownThree, threeOnCdn, THREE_VERSION } from '../play/three.js';
import { granted, SCRIPT_HOSTS } from '../play/serve.js';

/*
 * The gate before the look: what a machine can read in a page's own text, with no model and no C-Side. A page that
 * breaks one of these goes back to its builder as faults before it is played on four phone screens, so a look is
 * not spent on a page that publishing would refuse (a link that runs script, a form that posts), or whose kit is not
 * read. What publishing refuses is the same code (src/track/character.ts htmlFaults); the kit is the same reader
 * (src/page/kit.ts). The title, the theme color, the faces and the stage's floor are held where they already were
 * (src/page/make.ts pageFaults, breaks; src/track/character.ts stageFaults).
 */
const KIT_BLOCK = /<script\s+type=["']application\/json["']\s+id=["']tiffin-kit["']/i;

export function gateFaults(html: string): Fault[] {
  const out: Fault[] = htmlFaults(html, null).filter((f) => f.code === 'DEAD_TAP');
  if (KIT_BLOCK.test(html) && !kitIn(html)) out.push({ code: 'SHALLOW', at: 'kit', says: 'the tiffin-kit block is JSON with a palette of two to six #RRGGBB colors, a type with a display and a text face, and a motif' });
  // A module that imports from a site the page may not reach when it plays (src/play/serve.ts SCRIPT_HOSTS; three on any
  // CDN is read as its bare name, which tiffin serves, src/play/three.ts).
  for (const url of externalImports(bareThree(html)).filter((u) => !granted(u)))
    out.push({ code: 'NOT_GRANTED', at: `import ${url.slice(0, 60)}`, says: `a script imports ${url}, a site a page cannot reach when it plays; load it from ${SCRIPT_HOSTS.join(', ')} or inline it, and change nothing else` });
  // A script that does not parse runs nothing: held here, with its line, on every path (src/make/scripts.ts).
  out.push(...scriptFaults(html));
  out.push(...threeFaults(html));
  return out;
}

/** A 3D view, its camera or its renderer: what is sized for the screen it starts on. */
const DRAWS_3D = /WebGLRenderer|PerspectiveCamera|OrthographicCamera/;
/** Anything that hears the card change size. */
const REFITS = /addEventListener\s*\(\s*["']resize["']|\bonresize\b|ResizeObserver|visualViewport/;
export const NO_REFIT = 'the 3D view is sized once, for the screen it starts on: the card gives its size after the page has started, and it changes when a phone turns or a Duo unfolds, so the scene stretches. On every resize (a ResizeObserver on the canvas\'s box) set camera.aspect = w / h, call camera.updateProjectionMatrix(), and renderer.setSize(w, h, false)';

/** Said where the html or a file of it carries the whole of three.js. */
export const THREE_OWN = `it carries a three.js of its own, about 700 KB that a phone fetches and starts again for this work alone. tiffin serves three ${THREE_VERSION} once for every work, kept on the device: leave it out of the bundle (esbuild --external:three --external:three/addons/*, Vite build.rollupOptions.external) and import from 'three' and 'three/addons/<path>', in the html or in a file. Keep your own only where the work needs what a newer three.js added`;

/**
 * Three things a 3D page gets wrong that no screen of the look can show (owner 12-22: is 3D guided well?): a view sized
 * once, since each screen is played from its own start, and three from a CDN, which tiffin reads as its own build, so the
 * version the agent wrote is not the one that plays; and a three of its own. Advice, never a refusal.
 */
export function threeFaults(html: string): Fault[] {
  const out: Fault[] = [];
  if (DRAWS_3D.test(html) && !REFITS.test(html)) out.push({ code: 'NO_REFIT', at: 'resize', says: NO_REFIT });
  for (const t of threeOnCdn(html)) out.push({ code: 'THREE_PINNED', at: `three on ${t.host}`, says: `a script imports three${t.version ? `@${t.version}` : ''} from ${t.host}; it plays with the three.js tiffin serves, ${THREE_VERSION}${t.version && !t.version.startsWith(THREE_VERSION) ? `, not ${t.version}, so check what changed between them` : ''}: import from 'three' and 'three/addons/<path>', and name no CDN` });
  if (ownThree(html)) out.push({ code: 'THREE_OWN', at: 'three in the page', says: THREE_OWN });
  return out;
}
