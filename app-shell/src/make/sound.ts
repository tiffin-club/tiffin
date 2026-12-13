import type { Audio, SoundKind } from './lens.js';

/*
 * The seam for a page's sound. The lens's scenario says whether a page has one (src/make/lens.ts Audio): a spoken line
 * (tts) or a short sound (sfx), with its script. Making the sound is a provider's work, behind SoundMaker, which tiffin's
 * environment may bind (an ElevenLabs maker is one that fits it). None is bound today: with no maker, or a scenario that
 * asks for no sound, or a maker that fails or answers nothing, the page is made without a sound and the run goes on, so
 * the page is whole in silence. Nothing here calls the web. A page that has a sound is told its file by name, as it is
 * told its pictures; it never makes a sound of its own from the web. A model page's media may only come from data: or
 * blob: addresses (src/play/serve.ts), so how a file reaches the page's player is to be settled when a maker is bound.
 */
export interface Sound { name: string; base64: string; type: 'audio/mpeg'; kind: SoundKind; script: string }
export type SoundMaker = (want: { kind: SoundKind; script: string }, stop?: AbortSignal) => Promise<{ base64: string } | null>;

export const SOUND_FILE = 'sound-1.mp3';

/** The sound a scenario asks for, or null: where it asks for none, where no maker is bound, or where the maker fails. */
export async function soundFor(maker: SoundMaker | undefined, audio: Audio | undefined, stop?: AbortSignal): Promise<Sound | null> {
  if (!audio?.use || !audio.kind || !audio.script || !maker) return null;
  try {
    const made = await maker({ kind: audio.kind, script: audio.script }, stop);
    return made && typeof made.base64 === 'string' && made.base64 ? { name: SOUND_FILE, base64: made.base64, type: 'audio/mpeg', kind: audio.kind, script: audio.script } : null;
  } catch (e) {
    console.error(JSON.stringify({ level: 'warn', event: 'page.sound_skipped', message: e instanceof Error ? e.message.slice(0, 120) : 'unknown' }));
    return null;
  }
}

/** What a page that has a sound is told of it, as material. */
export const soundPart = (s: Sound): { name: string; text: string } => ({
  name: 'sound',
  text: `assets/${s.name}: ${s.kind === 'tts' ? 'a spoken line' : 'a short sound'}, "${s.script}". Play it only after a touch (a phone refuses sound that starts by itself) and let the page stand whole without it.`,
});
