import { kitIn } from '../page/kit.js';
import { htmlFaults, type Fault } from '../track/character.js';
import { externalImports, scriptFaults } from './scripts.js';
import { bareThree } from '../play/three.js';
import { granted, SCRIPT_HOSTS } from '../play/serve.js';

/*
 * The gate before the look: what a machine can read in a page's own text, with no model and no C-Side. A page that
 * breaks one of these goes back to its builder as faults before it is played on four phone screens, so a look is
 * not spent on a page that publishing would refuse (a link that runs script, a form that posts), or whose kit is not
 * read. What publishing refuses is the same code (src/track/character.ts htmlFaults); the kit is the same reader
 * (src/page/kit.ts). The title, the theme color, the faces and the stage's floor are held where they already were
 * (src/page/make.ts pageFaults, breaks; src/track/character.ts stageFaults). The app's safe box is not read from the
 * page's words: the look measures what lies under the header, the rail and the foot, in pixels, on four screens
 * (src/make/geometry.ts), and a page that writes no safe variable but keeps clear passes it rightly.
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
  return out;
}
