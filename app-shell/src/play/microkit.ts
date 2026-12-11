import { KIT_CSS, KIT_JS } from './kit.gen.js';

/*
 * The page kit (owner 12-11): small helpers a page may use and never has to, so an agent does not write the same few
 * hundred lines again (a spring, a 3D flip, the page's clock, two layers). Two files of the app, at the paths below,
 * and nothing is added to a page that does not link them: a page's look stays the maker's. Not named tiffinKit in the
 * page: the app reads window.tiffinKit as "this page is 3D" (src/play/bridge.client.js). Where the look plays a page it
 * has no address, so the links are replaced by the files themselves (withKitInline).
 */
export const KIT_JS_PATH = '/assets/tiffin-kit.js';
export const KIT_CSS_PATH = '/assets/tiffin-kit.css';

/** What an agent that makes a page is told about it (the in-app makers, the connector, the plugin's skill). */
export const KIT_NOTE = `Optional helpers, never required, that draw nothing and lay nothing out: <link rel="stylesheet" href="${KIT_CSS_PATH}"> and <script src="${KIT_JS_PATH}"></script> give window.tk, all numbers set by you. tk.spring.at(t, {from, to, k: 170, c: 18}) is a spring's value at time t, so it can be scrubbed; tk.spring({from, k, c}, v => draw(v)).to(x) is a live one. tk.flip(el, to, {k, c}) turns a <div class="tk-flip"><div class="tk-front"></div><div class="tk-back"></div></div> over in 3D (give it a size; the axis is --tk-flip-axis). tk.scrub(dur, t => draw(t), {rate}) runs the page's clock: it calls window.tiffinTime, obeys tiffinhold, tiffinresume and tiffinseek, and puts the class turned on the body at the end. The class tk-glass (--tk-glass-tint, -alpha, -sheen, -blur, -sat, -edge, -depth) is a pane over what is behind it; tk-grain (--tk-grain, -size, -blend) is film grain over a positioned element. Write your own where they do not fit`;

/** The page with the kit's links replaced by the kit, for a page that has no address to load it from. */
export function withKitInline(html: string): string {
  const where = '(?:https?:\\/\\/[^"\'\\/\\s]+)?';
  return html
    .replace(new RegExp(`<script\\b[^>]*\\bsrc=["']${where}${KIT_JS_PATH.replace(/\//g, '\\/')}["'][^>]*>\\s*<\\/script>`, 'gi'), () => `<script>${KIT_JS}</script>`)
    .replace(new RegExp(`<link\\b[^>]*\\bhref=["']${where}${KIT_CSS_PATH.replace(/\//g, '\\/')}["'][^>]*>`, 'gi'), () => `<style>${KIT_CSS}</style>`);
}
