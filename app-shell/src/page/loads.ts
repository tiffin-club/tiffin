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

/**
 * Where the project of a package is kept, and its licence as its repository states it: only of those tiffin knows, so that what is read in a page's code is
 * shown with its project and nothing is guessed. A package of a scope goes by the scope where it has no line of its own.
 */
const KEPT_AT: Readonly<Record<string, readonly [name: string, repo: string, license?: string]>> = {
  three: ['three.js', 'mrdoob/three.js', 'MIT'], d3: ['D3', 'd3/d3', 'ISC'], p5: ['p5.js', 'processing/p5.js', 'LGPL-2.1'], tone: ['Tone.js', 'Tonejs/Tone.js', 'MIT'], animejs: ['Anime.js', 'juliangarnier/anime', 'MIT'],
  motion: ['Motion', 'motiondivision/motion', 'MIT'], 'framer-motion': ['Motion', 'motiondivision/motion', 'MIT'], 'pixi.js': ['PixiJS', 'pixijs/pixijs', 'MIT'], 'matter-js': ['Matter.js', 'liabru/matter-js', 'MIT'],
  '@dimforge': ['Rapier', 'dimforge/rapier.js', 'Apache-2.0'], 'cannon-es': ['cannon-es', 'pmndrs/cannon-es', 'MIT'], 'lottie-web': ['Lottie', 'airbnb/lottie-web', 'MIT'], leaflet: ['Leaflet', 'Leaflet/Leaflet', 'BSD-2-Clause'],
  'maplibre-gl': ['MapLibre GL JS', 'maplibre/maplibre-gl-js', 'BSD-3-Clause'], 'chart.js': ['Chart.js', 'chartjs/Chart.js', 'MIT'], howler: ['howler.js', 'goldfire/howler.js', 'MIT'], react: ['React', 'facebook/react', 'MIT'], vue: ['Vue', 'vuejs/core', 'MIT'],
  preact: ['Preact', 'preactjs/preact', 'MIT'], svelte: ['Svelte', 'sveltejs/svelte', 'MIT'], alpinejs: ['Alpine.js', 'alpinejs/alpine', 'MIT'], tailwindcss: ['Tailwind CSS', 'tailwindlabs/tailwindcss', 'MIT'], '@tailwindcss': ['Tailwind CSS', 'tailwindlabs/tailwindcss', 'MIT'],
  lucide: ['Lucide', 'lucide-icons/lucide', 'ISC'], jquery: ['jQuery', 'jquery/jquery', 'MIT'], lodash: ['Lodash', 'lodash/lodash', 'MIT'], 'simplex-noise': ['simplex-noise', 'jwagner/simplex-noise.js', 'MIT'], swiper: ['Swiper', 'nolimits4web/swiper', 'MIT'],
  zdog: ['Zdog', 'metafizzy/zdog', 'MIT'], roughjs: ['Rough.js', 'rough-stuff/rough', 'MIT'], paper: ['Paper.js', 'paperjs/paper.js', 'MIT'], babylonjs: ['Babylon.js', 'BabylonJS/Babylon.js', 'Apache-2.0'], '@babylonjs': ['Babylon.js', 'BabylonJS/Babylon.js', 'Apache-2.0'],
  aframe: ['A-Frame', 'aframevr/aframe', 'MIT'], lenis: ['Lenis', 'darkroomengineering/lenis', 'MIT'], 'canvas-confetti': ['canvas-confetti', 'catdad/canvas-confetti', 'ISC'], katex: ['KaTeX', 'KaTeX/KaTeX', 'MIT'], mermaid: ['Mermaid', 'mermaid-js/mermaid', 'MIT'],
  '@mediapipe': ['MediaPipe', 'google-ai-edge/mediapipe', 'Apache-2.0'], '@tensorflow': ['TensorFlow.js', 'tensorflow/tfjs', 'Apache-2.0'], '@mkkellogg/gaussian-splats-3d': ['GaussianSplats3D', 'mkkellogg/GaussianSplats3D', 'MIT'], '@theatre': ['Theatre.js', 'theatre-js/theatre', 'Apache-2.0'],
  xstate: ['XState', 'statelyai/xstate', 'MIT'], '@rive-app': ['Rive', 'rive-app/rive-wasm', 'MIT'], 'lil-gui': ['lil-gui', 'georgealways/lil-gui', 'MIT'], 'stats.js': ['stats.js', 'mrdoob/stats.js', 'MIT'],
};
/** What a library says of itself at the head of its code, kept by whatever bundled it: the repository it names, or three's and React's own words. */
const BANNER = /\/\*(?:!|(?:(?!\*\/)[\s\S]){0,80}?@(?:license|preserve)\b)[\s\S]{0,1200}?\*\//g, KEEPS = /\bgithub\.com\/([\w-]+\/[\w.-]*[\w-])/i;
const OWN_WORDS: readonly (readonly [RegExp, string])[] = [[/Copyright [\d-]+ Three\.js Authors/i, 'three'], [/@license React\b/, 'react']];

/** Each project the libraries in a page's code come from, once: by the address a library is loaded from, and by what a bundled one says of itself. */
export function foundIn(html: string, scripts: readonly string[] = []): OpenSource[] {
  const out = new Map<string, OpenSource>(), put = (name: string, repo: string, license?: string): void => { const url = 'https://github.com/' + repo.replace(/\.git$/i, ''); if (!out.has(url.toLowerCase())) out.set(url.toLowerCase(), { name, url, ...(license ? { license } : {}) }); };
  const known = new Map(Object.values(KEPT_AT).map((k) => [k[1].toLowerCase(), k])), repo = (r: string): void => { const k = known.get(r.toLowerCase()); if (k) put(...k); else put(r.split('/')[1]!.replace(/\.git$/i, ''), r); };
  const pkg = (l: string): void => { const p = PART_OF[l] ?? l, k = KEPT_AT[p] ?? KEPT_AT[p.split('/')[0]!] ?? (/^d3-/.test(p) ? KEPT_AT.d3 : undefined); if (k) put(...k); };
  for (const l of loadsOf(html, scripts)) if (l.startsWith('github.com/')) repo(l.slice(11)); else pkg(l);
  for (const code of [html, ...scripts]) for (const [b] of code.matchAll(BANNER)) { const at = KEEPS.exec(b)?.[1], own = OWN_WORDS.find(([said]) => said.test(b)); if (own) pkg(own[1]); else if (at) repo(at); }
  return [...out.values()];
}
