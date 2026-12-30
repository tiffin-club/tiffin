import { CATALOG, type CatalogItem, type Category, type License } from '../make/catalog.js';
import { addressOf } from '../track/sources.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { THREE_ADDONS, THREE_VERSION } from '../play/three.gen.js';
import { HOSTED_FONTS } from '../play/fonts.js';
import { PRESETS } from '../play/googlefonts.js';
import { FRAME, FRAME_LINE } from './frame.js';
import { OPEN_TOOLS, OPEN_TOOLS_LINE, PEOPLE_LINE } from './tools.js';
import { SOUNDS, SOUNDS_LINE } from './sounds.js';
import { CHANGE, CHANGE_LINE } from './change.js';
import { FILM, FILM_LINE } from './film.js';
import { SCROLL, SCROLL_LINE } from './scroll.js';
import { DESIGN, DESIGN_LINE } from './design.js';
import { GLOSSARY_LINE, glossaryFor, type Glossary } from './glossary.js';
import { CRAFT_LINE, craftFor } from './craft.js';
import { QUALITY_CHAPTER, QUALITY_LINE } from './quality.js';
import { GRAMMAR } from './grammar.js';
import { SPEC, SPEC_LINE } from '../make/blocks.js';
import { KIT_CSS_PATH, KIT_JS_PATH, KIT_NOTE } from '../play/microkit.js';
import { BRAND_KIT, BRAND_KIT_LINE, BRAND_READ } from './brand.js';
import { GUIDE_LINE, modelGuide, type ModelGuide } from './guide.js';

/*
 * What tiffin can give a page on a subject (find_capabilities, 2026-12-21): a connected agent asks when it wants, and is
 * answered from tiffin's own lists by plain code, with no model and no fetch. It says what there is; how to make the page
 * stays the agent's. Its parts, each its own kind:
 *
 * - frame: what tiffin holds a page to, how people read one and what a page can ask of the app (src/connector/frame.ts).
 * - quality: what a premium page is held to, told and never gated (src/connector/quality.ts).
 * - components: ten infographic components as typed data, offered (src/make/blocks.ts).
 * - reading: where a subject's facts and sources are read, before the page is written (owner 12-22: what a page can load
 *   had grown to most of the answer, with nothing on where to read).
 * - data: the keyless APIs of the 100-API catalog (docs/open-apis-100) a subject matches, with the keep publish_page takes
 *   to feed a page from one. The catalog holds no JSON paths, so a keep is offered with its url and gives only; pick and
 *   into are paths in the API's own answer, which the agent reads.
 * - pictures: where real pictures come from (the eyes, where C-Side is bound; an asset's https address).
 * - sound: where recordings a page can carry come from, and how a page plays them (src/connector/sounds.ts).
 * - rendering: what a page can load as it plays, from the constants the server serves it by, and the open tools an agent
 *   can make one with (src/connector/tools.ts), with the movements a scroll can drive, by name (src/connector/scroll.ts),
 *   and those a change in data can (src/connector/change.ts).
 * - design: the names of looks and effects a person may ask by, and the kinds of place a design is looked for
 *   (src/connector/design.ts). Kind motion carries it too.
 * - craft: recipes with their code, by stage of the making (src/connector/craft.ts).
 * - brand: a Brand Kit and its remix policy as typed JSON Schema with an anonymous example (src/connector/brand.ts).
 * - guide: the model guide — concept, Viral Pacing & Retention Rules, free audio, Brand Kit, recipes, Liquid Glass tokens
 *   (src/connector/guide.ts); the get_model_guide tool answers the same.
 * - glossary: an optional multi-domain craft vocabulary — art direction and restraint; spatial guidance and
 *   affordance; 3D, WebGL and post-processing; product UI and editorial; kinetic motion; sound and micro-acoustics; 2D,
 *   SVG and data; game feel; robotics; architecture; physics and weather; music theory; racing and ray-traced realism;
 *   cinema; luxury and fashion; culinary; finance and quant; science and medical — terms in twenty-two groups, each
 *   with what it looks like and its cue (src/connector/glossary.ts); in a line in every whole answer, and about
 *   "glossary: art direction|spatial|audio|ui|motion|racing|cinema|fashion|food|finance|bio" narrows kind glossary to
 *   that domain.
 */
export const KINDS = ['frame', 'quality', 'components', 'reading', 'data', 'pictures', 'sound', '3d', 'motion', 'design', 'craft', 'brand', 'guide', 'glossary'] as const;
export type Kind = (typeof KINDS)[number];

/**
 * The part asked for, by kind or by an about that opens with its name ("sound: a koi pond"). ChatGPT keeps the tool list
 * it read as it connected until its person presses Refresh, and an agent holding an old list cannot send a kind that list
 * does not name; about has been a plain string since the first day, so a part added later is reached by every connection,
 * with nothing for its person to do (owner 2026-12-22). For the same reason kind is listed as a string and not an enum.
 */
export function askedOf(args: { about?: unknown; kind?: unknown }): { subject: string; kind: Kind | undefined } {
  const about = String(args.about ?? ''), known = (k: unknown): Kind | undefined => { const w = String(k ?? '').trim().toLowerCase(); return w === 'infographic' ? 'quality' : KINDS.find((x) => x === w); };
  const named = known(args.kind);
  const at = about.indexOf(':'), opens = at > 0 ? known(about.slice(0, at)) : undefined;
  return opens && (!named || named === opens) ? { subject: about.slice(at + 1).trim(), kind: opens } : { subject: about, kind: named };
}

/**
 * The connector's own tools asked beside the page material (2026-12-28, token economy): kind "tools" (or an about that
 * opens "tools:") is the tool catalogue — no subject names every tool and what each is for, and a tool's name (or
 * "all") gives its description and input schema. null where neither word is there, so askedOf answers it as before.
 * It is kept out of KINDS, which are what tiffin can give a page and answer every whole request together.
 */
export function askedTools(args: { about?: unknown; kind?: unknown }): string | null {
  const k = String(args.kind ?? '').trim().toLowerCase(), about = String(args.about ?? '').trim();
  const at = about.indexOf(':'), head = at > 0 ? about.slice(0, at).trim().toLowerCase() : '';
  if (k !== 'tools' && k !== 'tool' && head !== 'tools' && head !== 'tool') return null;
  return head === 'tools' || head === 'tool' ? about.slice(at + 1).trim() : about;
}

/** Said of the tools in every whole answer (kind omitted): the list carries the core alone, and the rest are named on demand. */
export const TOOLS_LINE = 'Every tool answers tools/call by name, whether or not it is in your list: find_capabilities kind tools names the rest, with a line each, and about "tools: <name>" gives a tool\'s description and input schema.';

/** At most this many APIs come back for a subject. */
export const MOST = 5;

/**
 * The sample endpoints tiffin's keeper can never read, as measured on 2026-12-21: its reader takes JSON, or a word
 * found in text by the marker before it, and refuses a redirect (src/track/sources.ts readSource). They are still offered, for reading as a page is made.
 */
export const NOT_KEPT: Record<string, string> = {
  arxiv: 'its answer is an Atom feed, not JSON',
  oecd: 'its answer is XML, not JSON',
  ecb: 'its answer is CSV, not JSON',
  'qr-server': 'its answer is a PNG picture, not JSON',
  frankfurter: 'its address redirects, and tiffin follows no redirect',
  'cover-art-archive': 'its address redirects, and tiffin follows no redirect',
  ipify: 'it answers with the address of whoever asks, which for a kept page is tiffin\'s',
};

/** The English words each API is found by, beside its name and sample address (the catalog's own words are Korean). */
export const WORDS: Record<string, string> = {
  'met-collection': 'art painting museum artwork artist sculpture masterpiece image',
  artic: 'art painting museum artwork artist chicago impressionism image',
  'cleveland-art': 'art painting museum artwork artist image',
  rijksmuseum: 'art painting museum rembrandt vermeer dutch image',
  vam: 'design fashion craft furniture poster textile museum vintage image',
  'nasa-cmr': 'space satellite earth observation climate nasa',
  'jpl-horizons': 'space spacecraft probe voyager planet moon orbit ephemeris position solar system sky nasa',
  'jpl-sbdb': 'space asteroid comet orbit meteor nasa',
  'nasa-exoplanet': 'space exoplanet planet star nasa',
  'esa-gaia': 'space star galaxy milky way sky astronomy',
  'usgs-earthquake': 'earthquake quake seismic tremor disaster',
  'usgs-epqs': 'elevation altitude terrain hiking mountain',
  'noaa-nws': 'weather forecast storm alert usa',
  'noaa-coops': 'tide ocean sea coast harbor fishing beach',
  openalex: 'research paper science academic citation study',
  crossref: 'research paper doi citation journal',
  arxiv: 'research paper physics math ai preprint',
  'semantic-scholar': 'research paper citation',
  pubmed: 'medicine medical health disease research',
  gbif: 'species animal plant biodiversity wildlife nature bird',
  'rcsb-pdb': 'protein molecule structure biology',
  alphafold: 'protein structure biology gene',
  uniprot: 'protein gene biology',
  pubchem: 'chemistry chemical compound molecule',
  inaturalist: 'species nature wildlife bird plant flower insect',
  'open-library': 'book novel author reading library',
  'wikipedia-rest': 'wikipedia encyclopedia history city place person',
  'mediawiki-action': 'wikipedia encyclopedia article',
  wikidata: 'fact person city country place',
  'wikimedia-commons': 'photo picture image',
  datamuse: 'word rhyme synonym language',
  'free-dictionary': 'word dictionary definition pronunciation',
  'google-books': 'book author',
  'met-norway': 'weather forecast temperature rain wind',
  nominatim: 'map place address city location',
  overpass: 'map place cafe park street nearby',
  osrm: 'route driving cycling walking direction distance travel',
  photon: 'map place city location',
  musicbrainz: 'music artist band album song',
  'cover-art-archive': 'music album cover',
  'internet-archive': 'archive film movie audio old',
  wayback: 'website archive web',
  openverse: 'photo picture image audio',
  audius: 'music song track',
  deezer: 'music chart song album artist',
  'open-food-facts': 'food nutrition barcode ingredient grocery',
  openfda: 'drug medicine recall health',
  clinicaltrials: 'clinical trial medicine disease health',
  rxnorm: 'drug medicine',
  'sunrise-sunset': 'sunrise sunset daylight sun',
  'world-bank': 'economy gdp country population',
  frankfurter: 'currency exchange rate dollar euro won money',
  imf: 'economy inflation gdp',
  oecd: 'country statistics',
  ecb: 'euro exchange rate interest',
  'us-treasury': 'treasury interest rate debt bond',
  'sec-edgar': 'company revenue earnings stock',
  coingecko: 'crypto bitcoin ethereum coin price',
  pokeapi: 'pokemon game',
  scryfall: 'magic card game',
  lichess: 'chess game',
  'chess-com': 'chess game',
  'open-trivia': 'trivia quiz question',
  tvmaze: 'tv show series episode drama',
  'hacker-news': 'tech startup news',
  'hn-algolia': 'tech news',
  'dev-to': 'developer programming',
  gdelt: 'news world event',
  mastodon: 'social post hashtag',
  bluesky: 'social post',
  huggingface: 'ai model machine learning',
  github: 'code repository software',
  'stack-exchange': 'programming question code',
  npm: 'javascript package',
  pypi: 'python package',
  'qr-server': 'qr code',
  ipify: 'ip address network',
};

/** An API's name without the Korean in brackets, as gives takes it (one to three, 60 characters each). */
const shortName = (c: CatalogItem): string => c.name.replace(/\s*\(.*$/, '').trim().slice(0, 60);

/** The catalog an agent is offered: keyless, verified, not non-commercial, with a sample address tiffin's keeper may read. */
export const OFFERED = CATALOG.filter((c) => c.authType === 'none' && (c.verifiedStatus === 'ok' || c.verifiedStatus === 'rate_limited')
  && c.license !== 'noncommercial' && c.sampleEndpoint !== null && addressOf(c.sampleEndpoint) !== null);

const stem = (w: string): string => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w);
/** Words that say nothing of a subject, or are in every address. */
const STOP = new Set(['the', 'and', 'for', 'of', 'in', 'on', 'to', 'with', 'about', 'my', 'page', 'app', 'api', 'apis', 'data', 'json', 'www', 'http', 'https', 'com', 'org', 'v1', 'v2']);
const tokens = (s: string): string[] => s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1 && !STOP.has(w));

/** How well an API matches the subject's words: its own words and name count most, its sample address and description less. */
function score(c: CatalogItem, words: string[]): number {
  const own = new Set([...tokens(WORDS[c.id] ?? ''), ...tokens(shortName(c)), ...tokens(c.id)].map(stem));
  const rest = new Set([...tokens(c.sampleEndpoint ?? ''), ...tokens(c.responseShape)].map(stem));
  const prose = (c.responseShape + ' ' + c.useCases.join(' ')).toLowerCase();
  return words.reduce((n, w) => {
    const s = stem(w);
    if (own.has(s)) return n + 3;
    if (rest.has(s)) return n + 2;
    // A word in another script (Korean, say) is found inside the catalog's own sentences.
    return /[^\x00-\x7f]/.test(w) && prose.includes(w) ? n + 1 : n;
  }, 0);
}

export interface Api {
  id: string; name: string; category: Category; what: string; sample: string;
  license: License; commercial_safe: boolean; attribution?: string; status: 'ok' | 'rate_limited';
  keep: { url: string; gives: string[] } | null; not_kept?: string;
}

const apiOf = (c: CatalogItem): Api => ({
  id: c.id, name: shortName(c), category: c.category, what: c.responseShape, sample: c.sampleEndpoint!,
  license: c.license, commercial_safe: c.commercialSafe, ...(c.attribution ? { attribution: c.attribution } : {}),
  status: c.verifiedStatus as 'ok' | 'rate_limited',
  ...(NOT_KEPT[c.id] ? { keep: null, not_kept: NOT_KEPT[c.id] } : { keep: { url: c.sampleEndpoint!, gives: [shortName(c)] } }),
});

/** The best matches, the safest and surest first among equals. */
function matched(subject: string, among: readonly CatalogItem[]): CatalogItem[] {
  const words = tokens(subject);
  return among.map((c) => ({ c, n: score(c, words) })).filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || Number(b.c.commercialSafe) - Number(a.c.commercialSafe)
      || Number(a.c.verifiedStatus !== 'ok') - Number(b.c.verifiedStatus !== 'ok')
      || Number(Boolean(NOT_KEPT[a.c.id])) - Number(Boolean(NOT_KEPT[b.c.id])) || a.c.no - b.c.no)
    .slice(0, MOST).map((x) => x.c);
}

/** What every kind of data tiffin knows of, by category, for a subject none matched. */
const kindsOf = (): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const c of OFFERED) {
    const some = (out[c.category] ??= []);
    if (some.length < 4) some.push(`${c.id} (${shortName(c)})`);
  }
  return out;
};

/** The APIs that give pictures (found by the word image or photo), the ones that search any subject first. */
const ANY_SUBJECT = ['wikimedia-commons', 'openverse'];
const PICTURE_APIS = OFFERED.filter((c) => /\b(image|photo)\b/.test(WORDS[c.id] ?? ''))
  .sort((a, b) => Number(ANY_SUBJECT.includes(b.id)) - Number(ANY_SUBJECT.includes(a.id)) || ANY_SUBJECT.indexOf(a.id) - ANY_SUBJECT.indexOf(b.id));

/** The APIs that search any subject for what has been written on it, the general reference first. */
export const READING: readonly string[] = ['mediawiki-action', 'openalex', 'crossref', 'internet-archive', 'gdelt'];
const GIVES_READING: Record<string, string> = {
  'mediawiki-action': 'encyclopedia articles, and the sources each one cites',
  openalex: 'research on the subject, with its authors, year and abstract',
  crossref: 'journal articles and books, by DOI',
  'internet-archive': 'old books, newspapers, films and recordings',
  gdelt: 'recent news coverage, by publisher and date',
};

export interface Capabilities {
  subject: string;
  /** Where the tools left off tools/list are named (kind tools), one line in every whole answer. */ tools?: string;
  /** The grammar this was read from (grammar.ts), with the frame and the quality chapter. */ grammar?: string;
  frame?: typeof FRAME | string;
  quality?: typeof QUALITY_CHAPTER | string;
  components?: typeof SPEC | string;
  reading?: { how: string; apis: { id: string; name: string; gives: string; license: License; sample: string }[] };
  data?: { how: string; rows: string; apis: Api[]; kinds?: Record<string, string[]> };
  pictures?: { how: string; tools?: Record<string, string>; apis: { id: string; name: string; license: License; commercial_safe: boolean; license_filter?: string; sample: string }[] };
  sound?: typeof SOUNDS | string;
  design?: typeof DESIGN | string;
  craft?: ReturnType<typeof craftFor> | string;
  brand?: (typeof BRAND_KIT & { read?: string }) | string;
  guide?: ModelGuide | string;
  glossary?: Glossary | string;
  rendering?: {
    three: { version: string; import: string; addons: readonly string[] };
    libraries_from: string[]; fonts: { hosted: string[]; google_ready: string[]; google: string };
    kit: { css: string; js: string; note?: string };
    made: typeof MADE;
    film_brought: string;
    scroll?: typeof SCROLL | string;
    change?: typeof CHANGE | string;
    open_tools: typeof OPEN_TOOLS | string; people_in_3d?: string;
  };
}

/**
 * How what an agent makes in its own session goes up and plays (owner 12-21: tell every connected agent how to use it,
 * not only the plugin's skills). Each line was played on staging on 12-21: an animated GLB in three.js (RobotExpressive,
 * CC0), and a ManimGX film at the phone's ratio. tiffin runs no generator: the agent's own tools make, tiffin keeps and plays.
 */
const MADE = {
  how: 'What you make in your own session goes up as the page\'s own files, each by its path beside index.html (16 MB each, 30 MB together, counting the files the page already has; past what one call carries, start_page_upload: a small file in pieces, a larger one whole to its put_url). tiffin runs no generator of its own: a model, a film or a sound made by a tool in your session is one more file of the page.',
  model_3d: 'A 3D model with its animation goes as .glb (or .gltf with its .bin; .ktx2 textures, .hdr light and the draco or basis decoders as .wasm go too). Load it with GLTFLoader from three/addons/loaders/GLTFLoader.js; its clips play through THREE.AnimationMixer, one clipAction a clip, crossfaded with fadeIn and fadeOut, and mixer.update(delta) each frame. A model comes at any scale and origin: once it loads, fit the camera and the controls\' target to its bounds (new THREE.Box3().setFromObject(model)), and fit again on resize: the card gives its size after the page has started. A model made by a generator, from a picture or from words, carries that generator\'s licence for what it makes: some allow research only.',
  splats: 'A place or a thing captured as Gaussian splats goes as .ply, .spz or .splat, the page\'s own file, and plays with a splat renderer the page loads (see open_tools).',
  film: 'A film rendered in your session (ManimGX, Blender or any renderer) goes as .mp4 (H.264) or .webm, rendered at the phone\'s ratio (1080x1920), and plays as <video muted playsinline autoplay loop>, muted because a phone starts no other by itself; where it has a soundtrack, the first tap turns that on (video.muted = false). A finger can set its currentTime, and the tiffinseek event (detail.t, in seconds) says the second to show.',
} as const;

/** What tiffin offers a page on a subject; a kind narrows it to that part. eyes says whether look_at_page and watch_video are listed, datasets whether a person's shared tables are on here (src/page/datasets.ts). */
export function capabilitiesFor(subject: string, kind: Kind | undefined, eyes: boolean, datasets = false): Capabilities {
  const s = String(subject ?? '').slice(0, 200);
  const out: Capabilities = { subject: s };
  if (!kind || kind === 'reading') {
    out.reading = {
      how: 'Where what happened, the figures and the people of a subject can be read before its page is written; each source read can be linked from the page. These search any subject: sample is an address the catalog verified, and the same host takes the subject\'s own words.' + (eyes ? ' watch_video gives what a YouTube clip says, by time.' : '') + ' The subject\'s own official pages and your own web search go beyond this list.',
      apis: READING.map((id) => OFFERED.find((c) => c.id === id)!).map((c) => ({ id: c.id, name: shortName(c), gives: GIVES_READING[c.id]!, license: c.license, sample: c.sampleEndpoint! })),
    };
  }
  if (!kind || kind === 'data') {
    const apis = matched(s, OFFERED).map(apiOf);
    out.data = {
      how: 'A page reaches no server as it plays. publish_page and update_page take a keep: tiffin reads its url daily (or every N seconds while someone watches, with every) and copies the values at pick, dot paths in the API\'s answer (or path~marker~n for the n-th word after marker in text), into the page\'s data by into; its url may carry {today}. Each keep here holds its url and gives; pick and into are paths in its answer, which tiffin does not hold. A keep\'s url is the catalog\'s sample, one example record on that host, not chosen for the subject; the same host with its own path or query is kept the same way. An API with keep null can be read as the page is made, not kept. sample is an address the catalog verified, as it is.',
      rows: 'A page\'s own rows and figures go in its data, any JSON: publish_page\'s data, then set_page_data under the same link.' + (datasets ? ' Rows that several pages read go in a dataset (create_dataset), named in datasets.' : ' Datasets, tables that several pages read, are switched off here: no dataset tool is listed, and none is needed for one page.'),
      apis,
      ...(apis.length ? {} : { kinds: kindsOf() }),
    };
  }
  if (!kind || kind === 'pictures') {
    const found = matched(s, PICTURE_APIS);
    out.pictures = {
      how: 'An asset given to publish_page as an https url is fetched once as the page goes up and kept with it.' + (eyes ? ' look_at_page and watch_video keep the pictures they see as ids (cap_...), given to publish_page as an asset\'s capture.' : ''),
      ...(eyes ? { tools: { look_at_page: 'the photographs a public web page shows, drawn as a person sees it', watch_video: 'a YouTube clip\'s captions by time, and stills at the seconds named' } } : {}),
      apis: (found.length ? found : PICTURE_APIS.slice(0, MOST)).map((c) => ({ id: c.id, name: shortName(c), license: c.license, commercial_safe: c.commercialSafe, ...(c.licenseFilter ? { license_filter: c.licenseFilter } : {}), sample: c.sampleEndpoint! })),
    };
  }
  if (!kind || kind === 'sound') out.sound = kind ? SOUNDS : SOUNDS_LINE;
  if (!kind || kind === '3d' || kind === 'motion') {
    out.rendering = {
      three: { version: THREE_VERSION, import: 'import from \'three\' and \'three/addons/<path>\': the server names this one build in an import map, and reads any CDN address of three as it', addons: THREE_ADDONS },
      libraries_from: [...SCRIPT_HOSTS],
      fonts: { hosted: HOSTED_FONTS.map((f) => f.family), google_ready: Object.keys(PRESETS), google: 'any other Google Font by its fonts.googleapis.com/css2 link, kept and served by tiffin' },
      kit: { css: KIT_CSS_PATH, js: KIT_JS_PATH, ...(kind ? { note: KIT_NOTE } : {}) },
      made: MADE,
      film_brought: kind ? FILM : FILM_LINE,
      ...(kind === '3d' ? {} : { scroll: kind ? SCROLL : SCROLL_LINE, change: kind ? CHANGE : CHANGE_LINE }),
      open_tools: kind ? OPEN_TOOLS : OPEN_TOOLS_LINE,
      ...(kind ? {} : { people_in_3d: PEOPLE_LINE }),
    };
  }
  if (!kind || kind === 'design' || kind === 'motion') out.design = kind ? DESIGN : DESIGN_LINE;
  // Kind sound brings the recipes for sound with it: where a recording is and what plays it are one question.
  if (!kind || kind === 'craft' || kind === 'sound') out.craft = kind ? craftFor(kind === 'sound' ? 'sound' : s) : CRAFT_LINE;
  if (!kind || kind === 'brand') out.brand = kind ? (eyes ? { ...BRAND_KIT, read: BRAND_READ } : BRAND_KIT) : BRAND_KIT_LINE;
  if (!kind || kind === 'guide') out.guide = kind ? modelGuide() : GUIDE_LINE;
  if (!kind || kind === 'glossary') out.glossary = kind ? glossaryFor(s) : GLOSSARY_LINE;
  if (kind === 'quality' || kind === 'frame') out.grammar = GRAMMAR;
  if (!kind || kind === 'quality') out.quality = kind ? QUALITY_CHAPTER : QUALITY_LINE;
  if (!kind || kind === 'components') out.components = kind ? SPEC : SPEC_LINE;
  if (!kind || kind === 'frame') out.frame = kind ? FRAME : FRAME_LINE;
  if (!kind) out.tools = TOOLS_LINE;
  return out;
}
