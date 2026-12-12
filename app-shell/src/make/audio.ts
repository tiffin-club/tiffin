import type { Fetch } from '../store/read.js';

/*
 * Sound for a page, made by ElevenLabs for a connected agent: a voice reading words (text to speech) or a short sound
 * effect. The Worker asks, the bytes come back here, and the agent keeps them as a held file (aud_..., src/make/held.ts)
 * to hand publish_page as an asset, so the page plays them from its own bundle (assets/voice.mp3) and its sandbox
 * stays shut: it still calls no server. No key set is no sound: the tool is not offered, and nothing here is called.
 * The words a person's agent sends go to ElevenLabs, which is why the tool says so and why a day's count is capped.
 */
export interface AudioEnv { ELEVENLABS_API_KEY?: string; ELEVENLABS_VOICE_ID?: string }

const API = 'https://api.elevenlabs.io/v1';
const FORMAT = 'mp3_44100_128';
/** A voice from ElevenLabs' own premade set, used when neither the agent nor the owner (ELEVENLABS_VOICE_ID) names one. */
const VOICE = '21m00Tcm4TlvDq8ikWAM';
/** Both read other languages, Korean among them; flash is the quicker and cheaper of the two. */
export const SPEECH_MODELS = ['eleven_multilingual_v2', 'eleven_flash_v2_5'] as const;
const MAX_SPEECH = 1500;
const MAX_SFX = 300;
/** ElevenLabs' own bounds for a sound effect's length, in seconds. */
const SFX_SECONDS = [0.5, 30] as const;
/** A page's file is at most 8 MB (src/page/bundle.ts); a clip longer than that is not kept. */
const MAX_BYTES = 8 * 1024 * 1024;
const WAIT_MS = 30_000;

/**
 * A day's sounds per person. Each is paid for by the character, so the count is a guard against a runaway agent, not a
 * measure of use; the real count is the row `spend` keeps for `audio:<person>` on each UTC day.
 */
export const SOUNDS_PER_DAY = 60;

export type Sound = { type: 'audio/mpeg'; bytes: Uint8Array };
export type Made = Sound | { error: string };
interface Ways { get?: Fetch; /** Called once the request is checked and before it is sent; false stops it as a spent day. */ spend?: () => Promise<boolean> }

/** One request to ElevenLabs, answered by status alone, as the one shape both calls share. */
async function call(env: AudioEnv, path: string, body: Record<string, unknown>, ways: Ways): Promise<Made> {
  if (!env.ELEVENLABS_API_KEY) return { error: 'NO_AUDIO' };
  if (ways.spend && !(await ways.spend())) return { error: 'AUDIO_LIMIT' };
  let res: Response;
  try {
    res = await (ways.get ?? fetch)(`${API}${path}?output_format=${FORMAT}`, {
      method: 'POST',
      headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WAIT_MS),
    });
  } catch { return { error: 'AUDIO_DOWN' }; }
  // Said by status alone: what ElevenLabs writes back may repeat what was sent, and is never passed on.
  if (res.status === 401) return { error: 'AUDIO_KEY' };
  if (res.status === 402 || res.status === 403) return { error: 'AUDIO_QUOTA' };
  if (res.status === 429) return { error: 'AUDIO_BUSY' };
  if (res.status === 400 || res.status === 404 || res.status === 422) return { error: 'AUDIO_REFUSED' };
  if (!res.ok) return { error: 'AUDIO_DOWN' };
  if (!(res.headers.get('content-type') ?? '').toLowerCase().startsWith('audio/')) return { error: 'AUDIO_DOWN' };
  const bytes = new Uint8Array(await res.arrayBuffer().catch(() => new ArrayBuffer(0)));
  return !bytes.length ? { error: 'AUDIO_DOWN' } : bytes.length > MAX_BYTES ? { error: 'AUDIO_TOO_BIG' } : { type: 'audio/mpeg', bytes };
}

const words = (v: unknown, max: number): string | null => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '';
  return s && [...s].length <= max ? s : null;
};

/** A voice reading `text`, as an mp3. `voiceId` and `modelId` are checked, never passed on as given. */
export function generateSpeech(env: AudioEnv, req: { text: unknown; voiceId?: unknown; modelId?: unknown }, ways: Ways = {}): Promise<Made> {
  const text = words(req.text, MAX_SPEECH);
  if (!text) return Promise.resolve({ error: 'BAD_TEXT' });
  const voice = req.voiceId === undefined || req.voiceId === '' ? env.ELEVENLABS_VOICE_ID || VOICE : req.voiceId;
  // It stands in the address: letters and digits only, so it cannot name another path.
  if (typeof voice !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(voice)) return Promise.resolve({ error: 'BAD_VOICE' });
  const model = req.modelId === undefined || req.modelId === '' ? SPEECH_MODELS[0] : req.modelId;
  if (!SPEECH_MODELS.includes(model as never)) return Promise.resolve({ error: 'BAD_MODEL' });
  return call(env, `/text-to-speech/${voice}`, { text, model_id: model }, ways);
}

/** A sound effect described by `text`, as an mp3; `durationSeconds` between 0.5 and 30, or left to ElevenLabs. */
export function generateSfx(env: AudioEnv, req: { text: unknown; durationSeconds?: unknown }, ways: Ways = {}): Promise<Made> {
  const text = words(req.text, MAX_SFX);
  if (!text) return Promise.resolve({ error: 'BAD_TEXT' });
  const d = req.durationSeconds;
  if (d !== undefined && (typeof d !== 'number' || !(d >= SFX_SECONDS[0] && d <= SFX_SECONDS[1]))) return Promise.resolve({ error: 'BAD_DURATION' });
  return call(env, '/sound-generation', { text, ...(d === undefined ? {} : { duration_seconds: d }) }, ways);
}

/** Counts one sound against the person's day; false once the day's are spent. */
export async function spendSound(db: D1Database, person: string, perDay = SOUNDS_PER_DAY): Promise<boolean> {
  const n = (await db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, 1) ON CONFLICT(key, day) DO UPDATE SET n = n + 1 RETURNING n').bind('audio:' + person, new Date().toISOString().slice(0, 10)).first<{ n: number }>())?.n ?? 0;
  return n <= perDay;
}

/**
 * What an agent that makes a page is told about sound (the connector's publish_page, the plugin's skill). The gate is
 * the phone's: Safari and every phone webview refuse sound until the person has touched the page, and the sandbox lets a
 * page load only its own files, so the file is played from an element, never fetched.
 */
export const SOUND_NOTE = 'Sound, only where it serves the page (language learning, sound art, a game, a story told aloud): an asset named voice.mp3 or sfx.mp3 (make_audio makes one where it is offered). The phone refuses sound until the person has touched the page, so nothing plays by itself: build the audio in the page (new Audio("assets/voice.mp3"), never fetch(), which the sandbox refuses) and, inside the handler of the first tap (Start, Turn over), call audioContext.resume() and audio.play() once to unlock it; every later play follows from a tap or from the page\'s own clock after that. Route through an AudioContext only with audio.crossOrigin = "anonymous". Put a small mute toggle inside the safe box, at its top right (top: var(--tf-safe-top), right: var(--tf-safe-right)), drawn as a speaker whose state is its shape (waves, or a slash), no words, at least 44 pixels to touch, muting every sound at once. Sound stops on tiffinhold and goes on at tiffinresume. Nothing is lost when it is muted or blocked: the page works in silence';
