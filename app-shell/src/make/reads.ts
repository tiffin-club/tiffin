import { hasPicture } from './polish.js';
import { genreOf, genreSaid, NOT_COUNTED, type Genre } from './genre.js';
import { onPhone, type Look } from './critic.js';
import { TEXT_WALL } from './geometry.js';
import { blockFaults } from './blocks.js';
import { asksOf, type Evidence } from './evidence.js';
import { NO_AUDIO_ASSET, audioRefInCode, audioTagHasSource, createsMediaElement, isRealAudioFile, maskJsStrings, missingAudioInCode, stripHtmlComments, stripJsComments, videoTagHasSource } from './audio.js';

/*
 * What preview_page reads of a page's quality before a person has to (2026-12-24). Two lists, kept apart on purpose.
 *
 * `checks` is what plain code can measure on the page as sent and as played, each by name, with what was found and what to
 * do; `score` counts them and nothing more: so many of so many that could be measured, with no weights, since a weight
 * nobody measured is the invented figure the quality chapter warns of. A check that could not be made is not counted.
 *
 * `look_for` is what code cannot tell of a page written freehand (whether a bar starts at zero, whether motion carries
 * data): the agent has its own frames in the same answer and is asked to look, and it is said that nobody measured it.
 *
 * `asks` are what its code shows that only its maker can answer (src/make/evidence.ts). `first` is the one thing to fix
 * before the rest (firstOf): a list of ten is where a page is left as it is.
 *
 * An upload's answer says the same checks, on what its own look measured (uploadQualityOf below).
 *
 * Told to the agent that asked, and to nobody else. It refuses nothing, sends nothing back and is not part of the gate
 * (src/make/verdict.ts) or of the quiet return (src/make/polish.ts).
 */
export interface QualityCheck { name: string; ok: boolean; says: string }
export interface Quality { score: { passed: number; of: number }; checks: QualityCheck[]; /** Questions on its own code, each with the line. */ asks: string[]; /** The one thing to fix first; null where nothing was found. */ first: string | null; /** Seen, with no verdict: how dense its fullest screen is. */ density: { characters: number; figures: number }; look_for: string[]; /** What the page was read as: an editorial page, or an interactive work (3D world, game, simulation, tool) (src/make/genre.ts). */ genre: Genre; /** Editorial checks not counted for this kind; absent where all are counted. */ not_counted?: string[] }

/** The most type sizes any of the exemplars uses (measured on the eight, 12-24: five to eight in seven of them, 15 in one). */
export const TYPE_SIZES = 15;
/** Words that tell a person why a page was picked for them, or what kind of person they are. */
const BASIS = /\b(?:because you(?:'ve| have)? (?:like|liked|love|loved|read|watch|watched|search|searched|follow|bought|viewed|visited)|based on your (?:interests?|history|activity|profile|reading|viewing|browsing|searches|taste|preferences|purchases|age|location)|(?:picked|chosen|selected|recommended|curated|tailored|personali[sz]ed) (?:just |especially )?for you|people like you|as an? (?:\w+ )?(?:man|woman|parent|mother|father|millennial|gen z|investor) (?:like you|in (?:your|his|her) \d0s))\b|(?:회원|고객|당신|님)[^.\n]{0,14}(?:위한|맞춤)[^.\n]{0,6}추천|(?:관심사|검색 기록|시청 기록|구매 이력)(?:를|을|에)?\s*(?:바탕|기반|따라)|맞춤\s*추천/i;
const PAID = /[?&](?:tag|aff|affid|aff_id|affiliate|affiliate_id|afid)=|utm_medium=affiliate/i;
const PAID_SAID = /\b(?:ad|ads|advert|advertisement|sponsored|sponsor|affiliate|commission|paid)\b|광고|협찬|제휴|수수료/i;
const VIDEO = /https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch|shorts)|youtu\.be\/|vimeo\.com\/\d)/i;
const PHOTO = /\.(?:jpe?g|png|webp|avif|gif|mp4|webm)$/i;

/** The words of the page as a person would read them: its html without scripts and styles, and the words in its data. */
const wordsOf = (html: string, data: unknown): string => {
  const said: string[] = [], walk = (v: unknown, depth = 0): void => { if (typeof v === 'string') said.push(v); else if (v && typeof v === 'object' && depth < 12) for (const x of Object.values(v)) walk(x, depth + 1); };
  walk(data);
  return html.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ').replace(/<[^>]+>/g, ' ') + '\n' + said.join('\n');
};
const sizesOf = (html: string): number => new Set([/font-size\s*:\s*([^;}"'!]+)/gi, /\bfont\s*:[^;}"']*?(\d[\w.]*(?:px|rem|em|vw))/gi].flatMap((re) => [...html.matchAll(re)].map((m) => m[1]!.trim().toLowerCase()))).size;

export interface Seen { /** Each frame's words, and how much of the screen changed since the one before (null: not known). */ frames: readonly { words: string; moved: number | null; touch: boolean }[]; /** The most characters geometry met on one screen past the wall, where it did. */ wall: string | null; measured: boolean; /** Where the page was played for it. */ evidence?: Evidence }

const RECORDING = /\.(?:mp3|m4a|ogg|wav)$/i;
/** A delivered recording: an audio name, and the bytes that came with it hold a recording (G3f/G3g, 2026-12-28). */
const recordedFile = (f: Sent): boolean => RECORDING.test(f.name) && isRealAudioFile(f);
/** The page's own code: its inline scripts, and the script files that came with it. */
const codeOf = (html: string, files: readonly Sent[]): string => [...[...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map((m) => m[1]!), ...files.filter((f) => f.bytes && /\.m?js$/i.test(f.name)).map((f) => new TextDecoder().decode(f.bytes))].join('\n');
/** Sound made from nothing: an oscillator, a synth of Tone.js, a buffer filled with noise. */
const GENERATED = /\bcreateOscillator\s*\(|\bnew\s+OscillatorNode\b|\bcreatePeriodicWave\s*\(|\bTone\.(?:\w*Synth|Oscillator|OmniOscillator|Noise)\b/;
const madeOfNoise = (code: string): boolean => /\bcreateBufferSource\s*\(|\bnew\s+AudioBufferSourceNode\b/.test(code) && /\bgetChannelData\s*\(|\bcopyToChannel\s*\(/.test(code) && !/\bdecodeAudioData\s*\(/.test(code);
/** Sound by some other way, which is not judged here: a context fed from who knows where, the phone's own voice, a library's; a film (<video>) has its own track. Read on masked JS, so a comment or a bare string never stands for it. */
const SOUNDS_SOMEHOW = /\b(?:webkit)?AudioContext\b|\bspeechSynthesis\b|\bHowl\b/;
/** An <audio> element made in code. With a source read as a recording it stands above; with a source only code can know it is sound by some other way; a source it names and does not hold is no sound at all (G3d, 2026-12-28). */
const NEW_AUDIO = /\bnew\s+Audio\b/;
/** All its code was read, so what is not in it is not in the page: no script file came without its bytes, and none it loads as its own is missing. */
const readWhole = (html: string, files: readonly Sent[]): boolean => {
  const js = files.filter((f) => /\.m?js$/i.test(f.name)), had = new Set(js.map((f) => f.name.replace(/^\.?\//, '')));
  return js.every((f) => f.bytes) && [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']?([^"'\s>]+)/gi)].every((m) => /^(?:https?:)?\/\//i.test(m[1]!) || had.has(m[1]!.replace(/^\.?\//, '').replace(/[?#].*$/, '')));
};
export interface Sent { name: string; bytes?: Uint8Array }

export function qualityOf(html: string, files: readonly Sent[], data: unknown, seen: Seen): Quality {
  const checks: QualityCheck[] = [], add = (name: string, ok: boolean, good: string, bad: string): void => { checks.push({ name, ok, says: ok ? good : bad }); };
  // An interactive work (3D world, game, simulation, tool) is the thing itself: the editorial asks are not counted for it.
  const genre = genreOf(html, files), notCounted = NOT_COUNTED[genre], counted = (name: string): boolean => !notCounted.includes(name);
  const all = html + '\n' + JSON.stringify(data ?? null), words = [wordsOf(html, data), ...seen.frames.map((f) => f.words)].join('\n');
  if (seen.measured) add('text', !seen.wall, 'no screen seen is a wall of text', `one screen holds ${seen.wall} (a wall from ${TEXT_WALL} characters): say it with a figure, a picture or a clip, or a screen at a time`);
  const { cut = null, dead = null } = seen.evidence ?? {};
  if (cut) add('edges', !cut.length, 'the words on its canvas are whole', `the screen's edge cuts words drawn on the canvas: ${cut.map((w) => JSON.stringify(w)).join(', ')}: lay them out from the width the screen has (a strip that a finger pulls past may run on)`);
  const timed = seen.frames.filter((f) => !f.touch).slice(1).filter((f) => f.moved !== null);
  if (timed.length) add('motion', timed.some((f) => f.moved! > 0), 'the screen moves by itself', 'nothing moved between the seconds seen: let a quantity, a sequence or a place arrive in motion');
  const touched = seen.frames.filter((f) => f.touch && f.moved !== null);
  if (touched.length) add('touch', touched.some((f) => f.moved! > 0.002), 'the screen answers a finger', 'a finger changed nothing on the screen');
  const photo = files.some((f) => PHOTO.test(f.name)) || /<(?:img|video|picture)\b|data:image\/(?:jpe?g|png|webp|avif)/i.test(html), video = VIDEO.test(all);
  if (counted('media')) add('media', photo || video, video ? 'a clip is linked' : 'it carries photographs or a clip', hasPicture(html, files) ? 'it draws its own picture and brings in no photograph and no clip: bring the real subject in, unless the data itself is the picture' : 'no photograph, clip or drawn scene: bring the real subject in');
  // Sound: whether any of it was recorded, and whether there is any at all (owner 12-26: it is on by default). Data and prose are not read for it.
  // Comments and strings are cut before any of it is read: a tag or a word written in a comment, or a bare string `"intro.mp3"`, is no recording.
  const code = codeOf(html, files), markup = stripHtmlComments(html);
  const markupOnly = markup.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi, ' ');
  const live = stripJsComments(codeOf(markup, files)), masked = maskJsStrings(live);
  const recorded = files.some(recordedFile) || audioTagHasSource(markupOnly, files) || audioRefInCode(live, files);
  if (counted('sound')) {
    if (recorded || GENERATED.test(masked) || madeOfNoise(masked)) add('sound', recorded, 'it plays recordings', 'the sound its code makes is all generated (oscillators, a synth or noise), which a listener hears as machine-made from the first note: bring a recorded instrument or place. A grand piano is ready (kind craft, sound-instrument), a score is played as a hand plays it (sound-phrasing), and kind sound has harps, strings, thunder and birds (a tuner, a metronome or a synth to play needs none)');
    else if (!SOUNDS_SOMEHOW.test(masked) && !(NEW_AUDIO.test(masked) && !missingAudioInCode(live, files)) && !createsMediaElement(live) && !videoTagHasSource(markupOnly) && readWhole(html, files)) add('sound', false, '', `${NO_AUDIO_ASSET} It is silent, and sound is on by default here: give it a voice, music or the sound of its place, from the first tap. Kind sound has recorded instruments, scores and places ready, and kind craft the code that plays them (a page whose point is quiet needs none)`);
  } else if (recorded) add('sound', true, 'it plays recordings', '');
  const out = /<a\b[^>]*\bhref\s*=\s*["']?https:\/\//i.test(html) || /window\.open\(/.test(html) || /https:\/\/[^\s"'<>]+/.test(JSON.stringify(data ?? null));
  if (counted('leads_on')) add('leads_on', out && !dead?.length, 'it links out', dead?.length ? `its link is seen and cannot be tapped (${JSON.stringify(dead[0])}): pointer-events: none is on it or on the layer it lies in, so set pointer-events: auto on the link` : 'it links nowhere: a page on something in the world links the sources it was read from and one next step (a game, a tool or a scene needs none)');
  const n = sizesOf(html);
  if (n) add('type', n <= TYPE_SIZES, `${n} sizes of type`, `${n} sizes of type are declared, where the strongest works use five to eight: set a scale and keep to it`);
  const basis = BASIS.exec(words);
  add('unspoken_choice', !basis, 'it does not say why it was chosen', `"${basis?.[0].slice(0, 60)}" tells the person why this was chosen or what they are: keep the choice, take the words out`);
  if (PAID.test(all)) add('disclosure', PAID_SAID.test(words), 'a paid link is said to be one', 'a link carries an affiliate mark and nothing says so: say it quietly and plainly beside the link');
  // Declared components say where a bar starts and where a figure is from; what the page's own code then draws is still the eye's.
  const lacks = blockFaults(data);
  if (lacks) add('components', !lacks.length, 'each declared component has its unit, source and scale', lacks.join('; '));
  const full = seen.frames.reduce((a, f) => (f.words.length > a.length ? f.words : a), '');
  const asks = asksOf(code, words);
  // The editorial checks this kind does not count: by name, only those that were left out (an interactive work that carries recordings still has its sound read).
  const skipped = notCounted.filter((name) => !checks.some((c) => c.name === name));
  return {
    asks, first: firstOf(checks, asks),
    score: { passed: checks.filter((c) => c.ok).length, of: checks.length }, checks,
    density: { characters: full.length, figures: (full.match(/\d[\d.,:]*/g) ?? []).length },
    look_for: LOOK_FOR, genre, ...(skipped.length ? { not_counted: skipped } : {}),
  };
}

/** In the order they spoil a page: what a person cannot read or use, then what may be untrue, then what is thin. */
export const ORDER = ['text', 'edges', 'touch', 'leads_on', 'unspoken_choice', 'disclosure', 'components', 'asks', 'motion', 'sound', 'type'];
/** One thing, not a list. Whether a page wants a photograph is its maker's to judge, so `media` is never the first. */
export function firstOf(checks: readonly QualityCheck[], asks: readonly string[]): string | null {
  for (const name of ORDER) { const c = checks.find((x) => x.name === name && !x.ok); if (c) return `${c.name}: ${c.says}`; if (name === 'asks' && asks.length) return asks[0]!; }
  return null;
}

/**
 * What an upload's own look measured (src/make/inspect.ts): it reads no words off the screen and shows no frame, so it
 * holds less than a preview's. null: not measured. None where only the smoke played the page.
 */
export interface UploadSeen { /** Whether the layout was read, and the wall of text it met. */ layout: boolean; wall: string | null; still: boolean | null; answers: boolean | null }
export function uploadSeen(look: Pick<Look, 'smoke' | 'compared' | 'defects'>): UploadSeen | undefined {
  if (look.smoke || !look.compared) return undefined;
  const wall = (look.defects ?? []).find((d) => d.kind === 'TEXT_WALL' && onPhone(d));
  return { ...look.compared, wall: wall ? wall.px.replace(/ on one screen$/, '') : null };
}

/** The same checks as a preview's, on what an upload has: the page as sent, and what its look did measure. */
export function uploadQualityOf(html: string, files: readonly Sent[], data: unknown, seen: UploadSeen | undefined): UploadQuality {
  const frame = (moved: number | null, touch = false): Seen['frames'][number] => ({ words: '', moved, touch });
  const frames = [
    ...(seen && seen.still !== null ? [frame(null), frame(seen.still ? 0 : 1)] : []),
    ...(seen && seen.answers !== null ? [frame(seen.answers ? 1 : 0, true)] : []),
  ];
  const { score, checks, asks, first, genre, not_counted } = qualityOf(html, files, data, { frames, wall: seen?.wall ?? null, measured: seen?.layout ?? false });
  return { score, checks, asks, first, genre, ...(not_counted ? { not_counted } : {}) };
}
export type UploadQuality = Pick<Quality, 'score' | 'checks' | 'asks' | 'first' | 'genre' | 'not_counted'>;

const ofRest = (q: UploadQuality): string[] => [...q.checks.filter((c) => !c.ok).map((c) => `${c.name}: ${c.says}`), ...q.asks].filter((l) => l !== q.first).map((l) => '- ' + l);
/** An upload's answer, in lines: the score and what to fix. */
export const uploadSaid = (q: UploadQuality): string => [
  `Quality, for you alone (it refuses nothing): ${q.score.passed} of ${q.score.of} measured checks passed.`,
  ...(q.genre ? [genreSaid(q.genre, q.not_counted)].filter(Boolean) : []),
  ...(q.first ? [`Of a page you made, fix this first: ${q.first}`] : []), ...ofRest(q),
].join('\n');

/** What only an eye can tell, asked of the agent's own (it has the frames). */
export const LOOK_FOR: string[] = [
  'scale: each bar, area and position comes from a number the page holds, starts at zero or says where it starts, and its scale is printed',
  'motion carries data: what moved between the frames is a quantity, a sequence, a place or a cause, and not decoration',
  'density: with the words covered, the figures, their order and their size still tell the story',
  'provenance: each picture, clip and quotation is credited, and what is generated says so',
  'sureness: where sources conflict, or a thing is not known, the page shows it',
  'sound, which no frame shows: in the code, voice, music and place begin with the first tap, with no button to find, and one touch turns them off',
  'against the work you studied: which of the two would you keep',
];

/** The same in lines, what to fix first. */
export const qualitySaid = (q: Quality): string => [
  `Quality, for you alone (it refuses nothing): ${q.score.passed} of ${q.score.of} measured checks passed.${ofRest(q).length ? ' After the first:' : ''}`,
  ...(q.genre ? [genreSaid(q.genre, q.not_counted)].filter(Boolean) : []),
  ...ofRest(q),
  `The fullest screen seen holds ${q.density.characters} characters and ${q.density.figures} figures.`,
  'Not measured, for your own eye on the frames below:', ...q.look_for.map((l) => `- ${l}`),
].join('\n');
