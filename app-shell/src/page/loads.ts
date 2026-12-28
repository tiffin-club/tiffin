import { SCRIPT_HOSTS } from '../play/serve.js';
import type { OpenSource } from './terms.js';

/*
 * The libraries a page's code loads, read from the addresses in it (src/play/serve.ts SCRIPT_HOSTS) and from three's bare
 * name, which tiffin serves (src/play/three.ts). It is read the same way for every page, and what is bundled into a page's
 * own files has no address, so it is not here: this finds what a list leaves out, and never shows that a list is whole.
 */
const PKG = '(?:@[a-z0-9][\\w.-]*\\/)?[a-z0-9][\\w.-]*', AT = new RegExp(`https://(${SCRIPT_HOSTS.map((h) => h.replace(/\./g, '\\.')).join('|')})([^\\s"'\`<>)\\\\]*)`, 'gi');
const NPM = new RegExp(`^(${PKG})(?:[@/?&+]|$)`, 'i'), REPO = /^gh\/([\w-]+\/[\w.-]+?)(?:[@/?]|$)/i, CODE = /\.(?:m?js|css|wasm)(?:$|[?#])/i;
const THREE = /(?:\bfrom|\bimport)\s*\(?\s*(["'])three(?:\/[^"']*)?\1/;

/** Its name where it is a package's; github.com/owner/name where the address is of a repository's own files. */
function named(host: string, path: string): string[] {
  if (host === 'cdn.tailwindcss.com') return ['tailwindcss'];
  const one = (rest: string): string[] => {
    const repo = REPO.exec(rest);
    if (repo) return host === 'esm.sh' || CODE.test(rest) ? ['github.com/' + repo[1]!] : [];
    const pkg = NPM.exec(host === 'cdn.jsdelivr.net' ? rest.replace(/^npm\//i, '') : rest)?.[1];
    return pkg && (host !== 'cdn.jsdelivr.net' || /^npm\//i.test(rest)) ? [pkg.toLowerCase()] : [];
  };
  const p = path.replace(/^\/+/, '');
  if (host === 'cdnjs.cloudflare.com') return one(/^ajax\/libs\/(.+)$/i.exec(p)?.[1] ?? '');
  if (host === 'esm.sh') return one(p.replace(/^(?:v\d+|stable)\//, '').replace(/^\*/, '').replace(/^jsr\//, ''));
  return host === 'cdn.jsdelivr.net' && /^combine\//i.test(p) ? p.slice(8).split(',').flatMap(one) : one(p);
}

/** Each library once, as the page's code names them. */
export function loadsOf(html: string, scripts: readonly string[] = []): string[] {
  const out = new Set<string>();
  for (const code of [html.replace(/<!--[\s\S]*?-->/g, ''), ...scripts]) {
    if (THREE.test(code)) out.add('three');
    for (const m of code.matchAll(AT)) for (const n of named(m[1]!.toLowerCase(), m[2]!)) out.add(n);
  }
  return [...out];
}

/** A name with nothing left to spell in two ways: Three.js, three and mrdoob/three.js meet. */
const bare = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/js$/, '');
/** A package whose project goes by another name than its own. */
const PART_OF: Readonly<Record<string, string>> = { 'react-dom': 'react', scheduler: 'react' };

/** Of what a page loads, what no line of its list names: by its name, its repository's, or its maker's (d3-scale beside d3). */
export function unnamed(loads: readonly string[], list: readonly OpenSource[]): string[] {
  const has = list.map((x) => { const [owner = '', repo = ''] = x.url.split('/').slice(-2); return { url: x.url.toLowerCase(), owner: bare(owner), names: [bare(x.name), bare(repo)] }; });
  return loads.filter((l) => {
    if (l.startsWith('github.com/')) return !has.some((h) => h.url === 'https://' + l.toLowerCase());
    const pkg = PART_OF[l] ?? l, scope = pkg.startsWith('@') ? bare(pkg.split('/')[0]!) : '', maker = scope || bare(pkg.split('-')[0]!);
    const is = [bare(pkg), bare(pkg.split('/').pop()!), ...(scope ? [scope] : [])];
    return !has.some((h) => h.owner === maker || h.names.some((n) => is.includes(n)));
  });
}
