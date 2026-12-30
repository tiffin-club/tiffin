import { THREE_ADDONS, THREE_VERSION } from './three.gen.js';

/*
 * One three.js for every page (staging 2026-12-16: each 3D page imported three from esm.sh at whatever version it
 * chose, and an addon from esm.sh brought a second copy of three with it). A page imports three by its bare name, and
 * any address of three it wrote on a CDN (esm.sh, unpkg, jsdelivr, skypack, at any version) is read as that name; the
 * server writes the import map that names the one build. Where the page is played the build is the app's own file
 * (app-shell/web/public/assets/three/, put there by tools/three/vendor.mjs), so a page never waits on a CDN for its
 * heart; where the look plays it (no address of its own) the same version comes from jsdelivr. An addon the app does
 * not keep comes from jsdelivr at the same version, and still imports the one three through the map.
 */
export { THREE_VERSION };
export const THREE_DIR = `/assets/three/${THREE_VERSION}/`;
const CDN = `https://cdn.jsdelivr.net/npm/three@${THREE_VERSION}/`;

/** Where the build and its addons come from: the app's own files where the page plays, jsdelivr where the look plays it. */
export interface ThreeBase { core: string; addons: string; other: string }
export const SERVED: ThreeBase = { core: THREE_DIR + 'three.module.min.js', addons: THREE_DIR + 'addons/', other: CDN + 'examples/jsm/' };
export const LOOKED: ThreeBase = { core: CDN + 'build/three.module.min.js', addons: CDN + 'examples/jsm/', other: CDN + 'examples/jsm/' };

// An address of three on a CDN, at any version, to its build or to an addon (examples/jsm or addons), with any query.
const HOSTS = '(?:esm\\.sh|unpkg\\.com|cdn\\.jsdelivr\\.net\\/npm|cdn\\.skypack\\.dev|ga\\.jspm\\.io\\/npm:)';
const ON_CDN = new RegExp(`(["'])https?:\\/\\/${HOSTS}\\/three(?:@[^/"'?]*)?(?:\\/(build\\/three\\.module(?:\\.min)?\\.js|examples\\/jsm\\/[^"'?]+|addons\\/[^"'?]+))?(?:\\?[^"']*)?\\1`, 'g');
const BARE_EXAMPLES = /(["'])three\/examples\/jsm\/([^"']+)\1/g;
const IMPORT_MAP = /<script\b[^>]*\btype\s*=\s*["']?importmap["']?[^>]*>([\s\S]*?)<\/script\s*>/i;

/** Each address of three on a CDN the page wrote, by its host and the version it named (null where it named none). */
export const threeOnCdn = (html: string): { host: string; version: string | null }[] =>
  [...html.matchAll(new RegExp(`https?:\\/\\/(${HOSTS})\\/three(?:@([^/"'?]*))?`, 'g'))].map((m) => ({ host: m[1]!, version: m[2] ?? null }))
    .filter((t, i, all) => all.findIndex((u) => u.host === t.host && u.version === t.version) === i);

/** Whether a page's scripts use three at all (by its bare name or on a CDN). */
export const usesThree = (html: string): boolean => /(["'])three(?:\/[^"']*)?\1/.test(html) || new RegExp(ON_CDN.source).test(html);

/** A script of the page that is a file of its own: what it imports is not in the html, so three is named for it as well. A name nothing imports loads nothing. */
const MODULE_FILE = /<script\b(?=[^>]*\btype\s*=\s*["']?module\b)(?=[^>]*\bsrc\s*=)/i;
const namesFor = (html: string): boolean => usesThree(html) || (MODULE_FILE.test(html) && (!/importmap/i.test(html) || IMPORT_MAP.test(html)));

/** three.js carried whole inside a page or a file of it: what the build says of itself when a second one starts beside it. */
export const ownThree = (text: string): boolean => text.includes('Multiple instances of Three.js being imported');

/** The page's addresses of three read as its bare names: 'three', and 'three/addons/<path>' for an addon. */
export function bareThree(html: string): string {
  return html
    .replace(ON_CDN, (_m, q: string, path: string | undefined) => {
      if (!path || path.startsWith('build/')) return `${q}three${q}`;
      const rest = path.replace(/^examples\/jsm\/|^addons\//, '');
      return `${q}three/addons/${rest.endsWith('.js') ? rest : rest + '.js'}${q}`;
    })
    .replace(BARE_EXAMPLES, (_m, q: string, rest: string) => `${q}three/addons/${rest}${q}`);
}

/** The import map that names the one build for this page: the app's addons by prefix, any other addon it imports by name. */
export function threeMap(html: string, base: ThreeBase, own: Record<string, string> = {}): Record<string, string> {
  const map: Record<string, string> = {};
  for (const [k, v] of Object.entries(own)) if (k !== 'three' && !k.startsWith('three/')) map[k] = v;
  map['three'] = base.core;
  map['three/addons/'] = base.addons;
  for (const m of html.matchAll(/["']three\/addons\/([^"']+)["']/g)) if (!THREE_ADDONS.includes(m[1]!)) map['three/addons/' + m[1]] = base.other + m[1];
  return map;
}

/**
 * The page with three pinned: its CDN addresses read as bare names, and one import map (the page's own, its other
 * entries kept) ahead of its first script. A page that does not use three, in its html or in a file of its own, is returned as it is.
 */
export function pinnedThree(html: string, base: ThreeBase = SERVED): string {
  if (!namesFor(html)) return html;
  let h = bareThree(html), own: { imports?: Record<string, string>; scopes?: unknown } = {};
  const had = IMPORT_MAP.exec(h);
  if (had) {
    try { own = JSON.parse(had[1]!) as typeof own; } catch { own = {}; }
    h = h.slice(0, had.index) + h.slice(had.index + had[0].length);
  }
  const map = `<script type="importmap">${JSON.stringify({ imports: threeMap(h, base, own.imports ?? {}), ...(own.scopes ? { scopes: own.scopes } : {}) })}</script>`;
  const first = h.search(/<script\b/i);
  if (first >= 0) return h.slice(0, first) + map + h.slice(first);
  const head = h.match(/<head[^>]*>/i);
  return head?.index !== undefined ? h.slice(0, head.index + head[0].length) + map + h.slice(head.index + head[0].length) : map + h;
}
