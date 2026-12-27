/*
 * The sound catalog (CONTEXT.md, Sound): the app's own small set of sounds. Nothing plays it today: the app is silent
 * (tests/sound-off.test.ts), and a page brings its own sound (SOUND_NOTE). Pure data, held by tests, so the engine (web/src/sound/engine.ts), the synth fallback
 * (src/sound/synth.ts) and the ingest tool (tools/sound/ingest-suno.mjs) agree on the same names.
 *
 * The register is tactile foley: a paper page turned, a wooden lid closed, a ceramic cup set down. Short, dry, quiet.
 * Never a game's beep. A slot with no file yet is played by the synth, so the app is never silent for want of a file.
 */
export const SFX = ['drop', 'thud', 'knock', 'paper', 'slide', 'sweep', 'tick', 'rise', 'pick', 'out', 'flip', 'settle'] as const;
export type Sfx = (typeof SFX)[number];

export const AMBIENCE = ['wind', 'water', 'city', 'night'] as const;
export type Ambience = (typeof AMBIENCE)[number];

/** How many takes each sound has: a sound heard often has two, so it never repeats itself exactly. 16 slots in all. */
export const VARIANTS: Readonly<Record<Sfx, 1 | 2>> = {
  drop: 1, thud: 1, knock: 2, paper: 2, slide: 1, sweep: 1, tick: 2, rise: 1, pick: 2, out: 1, flip: 1, settle: 1,
};

/** The file a slot is kept in: `flip.mp3` for one take, `paper1.mp3` and `paper2.mp3` for two. Named as the ingest tool names them. */
export const slotName = (name: Sfx, take: number): string => (VARIANTS[name] === 1 ? name : `${name}${take + 1}`);
export const slotsOf = (name: Sfx): string[] => Array.from({ length: VARIANTS[name] }, (_, i) => slotName(name, i));
export const SLOTS: readonly string[] = SFX.flatMap(slotsOf);

export const SFX_DIR = '/sounds/sfx/';
export const AMBIENCE_DIR = '/sounds/ambience/';
export const EXT = 'mp3';
export const fileOf = (slot: string): string => (isAmbience(slot) ? AMBIENCE_DIR : SFX_DIR) + slot + '.' + EXT;
export const isSfx = (v: unknown): v is Sfx => typeof v === 'string' && (SFX as readonly string[]).includes(v);
export const isAmbience = (v: unknown): v is Ambience => typeof v === 'string' && (AMBIENCE as readonly string[]).includes(v);

/**
 * What a page maker is told of sound: the page's own. The app is silent (tests/sound-off.test.ts), so window.tiffin.sound
 * and window.tiffin.ambience, which older pages call, are heard by nobody and are offered to nobody.
 */
const SOUND_PLAYS = `a page's sound is its own, music and ambience as much as a tap's. It plays its own recordings, a real instrument or a real place (mp3 or m4a among its files, in an <audio> or decoded with fetch and decodeAudioData), and Web Audio shapes them as they play, from the person's first tap on, and it is heard on an iPhone whose silent switch is on.`;
/** For the in-app maker, which is handed no recording: asked for sound, it could only draw one with an oscillator. */
export const SOUND_NOTE = `Optional sound, never required: ${SOUND_PLAYS} The page stands whole in silence.`;
/** For a connected agent, which brings its own files (owner 12-26: voice and background sound are on by default). */
export const SOUND_ON = `Sound is on by default: a work here is heard as well as seen, by a voice that tells it, music under it or the sound of its place, and it begins with the person's first tap, with no button to find. An <audio autoplay loop> begins with it. Else ${SOUND_PLAYS} Give the page one touch that turns it off: tiffin draws no switch for it, save in a chat, where it starts muted. Not everyone hears, so what the sound says can be seen too. A page whose point is quiet needs none.`;

/** Loudness the ingest tool brings each kind of file to (LUFS), before the engine's own quiet level is applied. */
export const LUFS = { sfx: -16, ambience: -24 } as const;

/**
 * The four tones, and the air each keeps (the pairing is a first choice, to be adjusted by ear): graphite, the neutral
 * dark, the city's hush; espresso, the warm one, wind at a window; ink navy, water; aubergine, night.
 */
export const AIR_OF_TONE: Readonly<Record<'graphite' | 'espresso' | 'navy' | 'aubergine', Ambience>> = {
  graphite: 'city', espresso: 'wind', navy: 'water', aubergine: 'night',
};

/*
 * Which slots have a file, with its length in milliseconds: written by tools/sound/ingest-suno.mjs, never by hand.
 * A slot not listed is played by the synth.
 */
// @sound-present:start
export const PRESENT: Readonly<Record<string, number>> = {
  flip: 575, paper1: 340, paper2: 392, pick1: 209, pick2: 209, rise: 549,
  settle: 313, slide: 549, sweep: 601, thud: 496, tick1: 157, tick2: 183,
};
// @sound-present:end
