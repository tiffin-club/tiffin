import { fileOf } from '../page/paths.js';
import { atHead } from './bridge.js';

/*
 * What a page is about to ask for, asked for as its html comes. A work in Wasm is often a chain: the html names a script, the
 * script imports another, and that one fetches the .wasm, so each waits for the whole way there and back of the one before it.
 * The chain is read in the code once, as the page goes up or changes (src/page/weight.ts), and said at the top of the html
 * as it plays, so all of it comes at once.
 * Only what the code says for certain: a file the page starts with, by the address it will ask for it. A name read two ways,
 * one of several .wasm a script picks from and an import() that may never come are left for the page to ask for itself.
 */

/** How a file is asked for: a preload is used again only by the same kind of ask. */
type As = 'module' | 'script' | 'fetch';
/** The files by the path they are asked at under the page's base, and the stamp of the files they were read in (versions.ts). */
export interface Chain { of: string | null; files: Record<string, As> }

const MOST = 24;
/** A heavier .wasm waits until the page asks: it may be for a tap that never comes. */
const WASM_MOST = 4 * 1024 * 1024;
const BASE = 'https://page.invalid/b/';
const IMPORTS = /\b(?:from|import)\s*(["'])(\.{1,2}\/[^"'\n]+)\1/g;
const WASM = /(\bfetch\s*\(\s*)?(["'`])([^"'`\s]+\.wasm)\2(\s*,\s*import\.meta\.url)?/g;
/** Emscripten's loader reads a name beside its own script. */
const BESIDE = /\bscriptDirectory\s*\+/;

const attr = (tag: string, name: string): string | null => { const m = new RegExp(`(?:^|\\s)${name}(?:\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+)))?(?=\\s|$|/)`, 'i').exec(tag); return m ? m[1] ?? m[2] ?? m[3] ?? '' : null; };

/** What the page asks for as it starts: `code`, its scripts by name; `sizes`, every file it has, by its path. */
export function chainOf(html: string, code: ReadonlyMap<string, string>, sizes: ReadonlyMap<string, number>): Record<string, As> {
  const body = html.split('<!--').map((p, i) => (i ? p.slice(p.indexOf('-->') + 3) : p)).join(''), out: Record<string, As> = {};
  /** Each of those tags, and what follows it. */
  const tags = (name: string): [tag: string, after: string][] => body.split(new RegExp(`<${name}\\b`, 'i')).slice(1).map((p) => { const end = p.indexOf('>'); return [p.slice(0, end), p.slice(end + 1)]; });
  /** The path under the base an address is asked at, and the file there; null where that is not one of its files. */
  const at = (said: string, from: string): { path: string; name: string } | null => {
    if (/[?#]/.test(said)) return null;
    let u: URL; try { u = new URL(said, from); } catch { return null; }
    const path = u.href.startsWith(BASE) ? u.href.slice(BASE.length) : '', name = fileOf(path);
    return name !== null && sizes.has('assets/' + name) ? { path, name } : null;
  };
  const say = (path: string, as: As): boolean => { if (path in out || Object.keys(out).length >= MOST) return false; out[path] = as; return true; };
  const read = (text: string, from: string, module: boolean): void => {
    const wasm = new Map<string, string>(), beside = from !== BASE && BESIDE.test(text); let sure = true;
    for (const m of text.matchAll(WASM)) {
      const ways = m[4] ? [from] : m[1] ? [BASE] : beside ? [from] : [BASE, from];
      const found = [...new Map(ways.map((w) => at(m[3]!, w)).filter((x) => x !== null).map((x) => [x.path, x.name]))];
      if (found.length > 1) sure = false; else if (found[0]) wasm.set(...found[0]);
    }
    if (sure && wasm.size === 1) for (const [path, name] of wasm) if (sizes.get('assets/' + name)! <= WASM_MOST) say(path, 'fetch');
    if (module) for (const m of text.matchAll(IMPORTS)) { const f = at(m[2]!, from); if (f) file(f, 'module'); }
  };
  const file = (f: { path: string; name: string }, as: 'module' | 'script'): void => { if (say(f.path, as)) read(code.get(f.name) ?? '', BASE + f.path, as === 'module'); };
  for (const [tag, after] of tags('script')) {
    const type = (attr(tag, 'type') ?? '').toLowerCase(), module = type === 'module', src = attr(tag, 'src');
    if (attr(tag, 'nomodule') !== null || !module && type && !/^(?:text|application)\/(?:java|ecma)script$/.test(type)) continue;
    if (src === null) { read(after.split(/<\/script/i, 1)[0]!, BASE, module); continue; }
    // Asked for in another way than a plain one is: its preload would be thrown away, and the file fetched twice.
    const f = attr(tag, 'integrity') === null && !/use-credentials/i.test(attr(tag, 'crossorigin') ?? '') && (module || attr(tag, 'crossorigin') === null) ? at(src, BASE) : null;
    if (f) file(f, module ? 'module' : 'script');
  }
  // What the page says ahead itself is left as it says it.
  for (const [tag] of tags('link')) if (/preload/i.test(attr(tag, 'rel') ?? '')) { const f = at(attr(tag, 'href') ?? '', BASE); if (f) delete out[f.path]; }
  return out;
}

const AS: Readonly<Record<As, string>> = { module: 'as="script" crossorigin', script: 'as="script"', fetch: 'as="fetch" crossorigin' };

/**
 * The page with those files asked for first, `at` its base. A module is asked for as a script that is not yet one: a module named as such
 * (`modulepreload`) before the page's import map would have some browsers leave the map out.
 */
export function withChain(html: string, at: string, chain: Chain | null, stamp: string | null): string {
  if (!chain || stamp === null || chain.of !== stamp) return html;
  return atHead(html, Object.entries(chain.files).map(([path, as]) => `<link rel="preload" href="${at}${path}" ${AS[as]}>`).join(''));
}
