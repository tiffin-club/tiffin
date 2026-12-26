import { SOUND_ON } from '../sound/catalog.js';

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

export const SOUNDS = {
  on_by_default: SOUND_ON,
  how: 'A page reaches no server as it plays, so a recording is one of its own files: mp3 or m4a (both play on every iPhone), given to publish_page as an asset by its https url (tiffin fetches it once, as the page goes up) or sent from your session. In the page it is an <audio> by its path, or fetch(path) and decodeAudioData for a buffer Web Audio plays; a library that streams samples from a CDN finds none. Music, a voice or a sound you make with a tool in your own session goes up the same way.',
  instruments: {
    library: 'Versilian Community Sample Library: 183 instruments and ways of playing them, recorded note by note', license: 'CC0-1.0',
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
  search: {
    library: 'Openverse audio: effects, field recordings and music by many makers', license: 'each its own, in its answer; license=cc0 keeps to the public domain',
    sample: 'https://api.openverse.org/v1/audio/?q=rain&license=cc0&page_size=5',
    how: 'url in each result is the file. Without a key it answers a limited number of calls a day for each address.',
  },
  made_as_it_plays: 'Web Audio and Tone.js (kind motion has its address) shape a recording as it plays: filters, a ConvolverNode\'s room, mixing, a voice that moves with the finger; they synthesise too. A recorded grand piano and the code that plays it: kind craft, sound-instrument.',
} as const;
/** The same in a line, where the whole answer was asked for. */
export const SOUNDS_LINE = 'Sound is on by default: voice, music and the sound of a place begin with the first tap. Ask again with kind sound, or with about opening "sound:", for recordings a page can carry as its own files: instruments note by note (CC0), places and animals (public domain), written music and a search of open audio, each with its addresses, and how a page plays them.';
