import { atHead } from './bridge.js';
import { hanFromDevice } from './fonts.js';
import { TONGUE_CLIENT } from './tongue.gen.js';

/*
 * A page played in its viewer's tongue (CONTEXT.md Translation): the words of its translation go into its html as data, and a
 * small script (src/play/tongue.client.js) puts them over the page's own as the page writes them. Only a page that has a
 * translation for this viewer, is being given one, or plays where the browser translates on the device, carries either; any other is served as it always was. Its files, its
 * sandbox and its policy are the same.
 */
export interface Given {
  /** The tongue, as a language tag. */ to: string;
  /** By the key of each string (src/tongue/key.ts). */ words: Record<string, string>;
  /** Not all of it is made yet: the app is asked for the rest. */ wait: boolean;
  /** Its viewer's browser translates on the device (web/src/translator.ts): the page tells the app its lines, and is told each in this tongue. */ here?: true;
}
/** Data in a script element: nothing in it can end the element or begin a comment. */
const data = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export const withTongue = (html: string, g: Given): string => atHead(/^(?:ja|zh)/.test(g.to) && !g.here ? hanFromDevice(html) : html, `<script type="application/json">${data(g)}</script><script>${TONGUE_CLIENT}</script>`);
