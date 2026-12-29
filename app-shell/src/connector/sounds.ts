import { SOUND_ON } from '../sound/catalog.js';
import { FREE_AUDIO, SOUND_DIRECTIVE, TTS_DIRECTIVE } from '../make/audio.js';

/*
 * Where a page's sound can come from, as find_capabilities tells it (kind sound, 2026-12-22): plain facts from a fixed
 * list, no model, no fetch, and no advice on what to play. An agent that was offered nothing drew every sound with an
 * oscillator or noise: of the 40 pages in the Lounge that day, 21 had sound code and none played a recording.
 *
 * Each file here was fetched on 12-22 as publish_page fetches an asset (src/page/bundle.ts bring: its name, no redirect,
 * an audio type) and decoded. Left out: a library whose robots.txt keeps its audio files from every bot, though they are CC0.
 */
export interface Instrument { readonly name: string; readonly sfz: string; readonly sample: string }

const VCSL = 'https://smpldsnds.github.io/sgossner-vcsl/';
const at = (path: string): string => VCSL + path.split('/').map(encodeURIComponent).join('/');
const inst = (name: string, dir: string, sfz: string, sample: string): Instrument => ({ name, sfz: at(`${dir}/${sfz}.sfz`), sample: at(`${dir}/${sample}.m4a`) });
const STRINGS = 'Chordophones/Zithers', STRUCK = 'Idiophones/Struck Idiophones';

/** A dozen of the library's 183, a sample of each fetched and decoded: the rest are in its index. */
export const INSTRUMENTS: readonly Instrument[] = [
  inst('grand piano', STRINGS, 'Grand Piano, Kawai', 'Grand Piano, Kawai/Sustains/GPiano_sus_D#5_v3_rr1_Player'),
  inst('upright piano', STRINGS, 'Upright Piano, Knight', 'Upright Piano, Knight/Sustains/Player_vl2_rr1_G5'),
  inst('concert harp', 'Chordophones/Composite Chordophones', 'Concert Harp', 'Concert Harp/KSHarp_F4_f1'),
  inst('bowed psaltery', STRINGS, 'Psaltery, Bowed and Plucked - LongBow', 'Psaltery, Bowed and Plucked/LongBow/BowedPsaltery_G#4_Main_LongBow_rr1'),
  inst('vibraphone', STRUCK, 'Vibraphone - Soft Mallets', 'Vibraphone/Soft Mallets/Vibes_soft_B3_v2_rr1_Main'),
  inst('hand chimes', STRUCK, 'Hand Chimes', 'Hand Chimes/sus_F#4_r01_main'),
  inst('kalimba', 'Idiophones/Plucked Idiophones', 'Kalimba, Kenya', 'Kalimba, Kenya/Mbira6_Normal_MainSpirit_G#3_k11_vl3_rr2'),
  inst('pipe organ', 'Aerophones/Edge-blown Aerophones', 'Pipe Organ - Quiet', 'Pipe Organ/Quiet/NT5_Man3Quiet_F#3_rr1'),
  inst('tenor saxophone', 'Aerophones/Reed Aerophones', 'Tenor Saxophone - Vibrato', 'Tenor Saxophone/Vibrato/BrettTenor_Vib_Main_F#3_var2'),
  inst('gong', STRUCK, 'Gong 1', 'Gong 1/gong_fff'),
  inst('cymbal', STRUCK, 'Suspended Cymbal 1', 'Suspended Cymbal 1/susCymb1_hit_fff1'),
  inst('woodblock', STRUCK, 'Woodblock', 'Woodblock/wood_click_f_rr2'),
];

/** The library every recorded instrument here is from, as a page's open_source names it (src/page/terms.ts). */
const VCSL_SAID = { name: 'Versilian Community Sample Library', url: 'https://github.com/sgossner/VCSL', license: 'CC0-1.0' } as const;
/** Cut and levelled for the craft recipes, and in no answer that says where sound comes from until 12-26. app-shell/craft/NOTICE.md credits each, and what is told here says the same: the files are at tiffin's address, which is not where they are from. */
const KEPT = 'https://cdn.jsdelivr.net/gh/tiffin-club/tiffin@main/app-shell/craft/';
const EZWA = 'Thunder and rain on a veranda by ezwa, PDSounds, public domain', PARK = 'Thunder and birds, Yellowstone National Park, U.S. National Park Service, public domain';
const taken = (name: string, seconds: number, what: string, credit: string) => ({ name, seconds, what, credit, url: `${KEPT}storm/${name}.m4a` });
export const READY = {
  how: 'Cut, levelled and ready: give each to publish_page as an asset with its url, and it is the page\'s own. Say whose it is with it: the piano as open_source here has it, a storm\'s credit in provenance, attribution. tiffin keeps the files and is not their source: name no tiffin repository for them.',
  storm: [
    taken('rain', 8.4, 'rain, steady: an AudioBufferSourceNode with loopStart 0.2 and loopEnd 8.2 closes on itself', EZWA), taken('crack', 13.4, 'thunder that breaks at once, close by', EZWA), taken('break', 15.6, 'thunder that breaks, a little further', EZWA),
    taken('roll', 23, 'far thunder that rolls on', PARK), taken('grumble', 16.4, 'far thunder that swells and dies away', PARK),
  ],
  piano: { what: 'a concert grand, note by note, played by the recipe sound-instrument', pitches: [27, 33, 39, 45, 50, 54, 58, 62, 66, 70, 74, 78, 82, 87, 93], url: `${KEPT}piano/<pitch>.m4a`, open_source: VCSL_SAID },
} as const;

export const SOUNDS = {
  on_by_default: SOUND_ON,
  sound_on: SOUND_DIRECTIVE,
  own_tts: TTS_DIRECTIVE,
  default_sound: 'Opt-out by default (2026-12-28): a story, briefing, chart, radar or informational page never stays silent — it brings the voice, narration and music chosen for this work as a craftsman would (zero-key open TTS, CC0 BGM, from the first tap), unless the person turns sound off. No fixed format (not two voices by turns, not one recipe): pick what fits this subject and mood. An interactive or game work (3D world, game, simulation, creative tool) is never asked for a recording: its own Web Audio synth or its silence is not a fault. A Web Audio synth is not counted as audio on an editorial page either.',
  free: FREE_AUDIO,
  how: 'A page reaches no server as it plays, so a recording is one of its own files: mp3 or m4a (both play on every iPhone), given to publish_page as an asset by its https url (tiffin fetches it once, as the page goes up) or sent from your session. In the page it is an <audio> by its path, or fetch(path) and decodeAudioData for a buffer Web Audio plays; a library that streams samples from a CDN finds none. Music, a voice or a sound you make with a tool in your own session goes up the same way.',
  ready: READY,
  instruments: {
    library: 'Versilian Community Sample Library: 183 instruments and ways of playing them, recorded note by note', license: 'CC0-1.0', open_source: VCSL_SAID,
    index: VCSL + 'sfz_files.json',
    how: 'index lists every instrument as a path; that path with .sfz after it is a text file of its samples: sample (its file, from the folder the .sfz is in, written .wav and served here as .m4a), pitch_keycenter (its note, as a MIDI number) and volume (dB that brings it level with the others). Encode each part of an address (# is %23). Played at a rate of 2^(n/12), a sample is n semitones higher, so a few cover an instrument.',
    some: INSTRUMENTS,
  },
  places: {
    library: 'Yellowstone sound library, National Park Service: 59 recordings made in the park, such as geysers, hot springs, thunder, a dawn chorus, wolves, elk and a frozen lake that sings', license: 'public domain; credit the National Park Service where appropriate',
    index: 'https://www.nps.gov/yell/learn/photosmultimedia/soundlibrary.htm',
    how: 'Each recording has a page linked from the index, and its .mp3 address is in that page. Some run for minutes and pass an asset\'s 16 MB: cut those in your session first.',
    sample: 'https://www.nps.gov/nps-audiovideo/legacy/mp3/imr/avElement/yell-YellowstoneLakeSings.mp3',
  },
  scores: {
    library: 'Mutopia Project: over 2,000 pieces of classical music set again from old editions, each with a MIDI file of its notes', license: 'each its own, on its page; many are public domain, others CC BY or CC BY-SA',
    index: 'https://www.mutopiaproject.org/cgibin/make-table.cgi?Composer=DebussyC',
    how: 'The MIDI holds what is written, every note as loud as the next: how it is played is still to be given (kind craft, sound-phrasing). Read it in your session and send the notes in the page.',
    sample: 'https://www.mutopiaproject.org/ftp/DebussyC/L75/debussy_Ste_Bergamesq_Clair/debussy_Ste_Bergamesq_Clair.mid',
  },
  voice: {
    library: 'Kokoro, an open voice that runs in your own session, on its processor and without a key: words in, a recording out (28 English voices, American and British)', license: 'Apache-2.0',
    how: 'npm i kokoro-js, then KokoroTTS.from_pretrained(\'onnx-community/Kokoro-82M-v1.0-ONNX\', { dtype: \'q8\', device: \'cpu\' }), its generate(words, { voice: \'bf_emma\' }) and save(\'line.wav\') on what comes back; list_voices() names the rest. Turn the .wav into an .m4a before it goes up. It fetches 92 MB from huggingface.co once. A voice of the person\'s own, or of any tool you have, goes up the same way. The page shows the words too, and says where a voice is a made one.',
    index: 'https://www.npmjs.com/package/kokoro-js',
  },
  search: {
    library: 'Openverse audio: effects, field recordings and music by many makers', license: 'each its own, in its answer; license=cc0 keeps to the public domain',
    sample: 'https://api.openverse.org/v1/audio/?q=rain&license=cc0&page_size=5',
    how: 'url in each result is the file. Without a key it answers a limited number of calls a day for each address.',
  },
  made_as_it_plays: 'Web Audio and Tone.js (kind motion has its address) shape a recording as it plays: filters, a ConvolverNode\'s room, mixing, a voice that moves with the finger; they synthesise too. The code that plays a recorded instrument, and a score as a hand plays it, is in the recipes beside this (craft: sound-instrument and sound-phrasing first).',
} as const;
/** The same in a line, where the whole answer was asked for. */
export const SOUNDS_LINE = 'Sound is on by default: voice, music and the sound of a place begin with the first tap. Ask again with kind sound, or with about opening "sound:", for recordings a page can carry as its own files, each with its addresses: rain, thunder and a grand piano ready to use, instruments note by note, places and animals, written music, an open voice, a search of open audio, and the recipes that play them.';
