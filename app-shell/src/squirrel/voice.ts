import { sha256 } from './day.js';

/*
 * The essay spoken (spec §3-5). One model, fixed: eleven_flash_v2_5, at half the multilingual model's price for nearly the
 * same voice. Speaking costs money, so only makeVoice calls the maker, only for an issue the person approved, and the same
 * words in the same voice are spoken once: the mp3 is kept in R2 by the hash of what was said and reused.
 */
export const TTS_MODEL = 'eleven_flash_v2_5' as const;
export const WPM = 165;
export const TRIM_CHARS = 1050;
export const BRIEF_CHARS = 520;
const API = 'https://api.elevenlabs.io';

export interface VoiceEnv { DB?: D1Database; R2?: R2Bucket; ELEVENLABS_API_KEY?: string; TTS_VOICE_ID?: string; TTS_MICROS_PER_CHAR?: string; TTS_MONTH_MICROS?: string; TTS_DAY_MAX?: string }
export type Tier = 'full' | 'trim' | 'brief' | 'off';
export interface VoiceWant { text: string; voiceId: string; model: typeof TTS_MODEL; lang?: 'en' | 'ko' }
export type VoiceError = 'VOICE_QUOTA' | 'VOICE_AUTH' | 'VOICE_DOWN' | 'VOICE_BAD_INPUT';
export type VoiceMaker = (want: VoiceWant, stop?: AbortSignal) => Promise<{ mp3: Uint8Array } | { error: VoiceError; why?: string }>;

/** The provider's own short reason, as it names it (detail.status, such as missing_permissions): lower-case words only, or nothing. */
export function whyOf(said: string): string | undefined {
  try { const s = (JSON.parse(said) as { detail?: { status?: unknown } }).detail?.status; return typeof s === 'string' && /^[a-z_]{3,40}$/.test(s) ? s : undefined; } catch { return undefined; }
}

const int = (v: string | undefined, d: number): number => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.floor(n) : d; };
export const microsPerChar = (env: VoiceEnv): number => int(env.TTS_MICROS_PER_CHAR, 11);
export const monthMicros = (env: VoiceEnv): number => int(env.TTS_MONTH_MICROS, 5_000_000);
export const chars = (s: string): number => [...s].length;
export const estimateMicros = (text: string, perChar: number): number => Math.ceil(chars(text) * perChar);
export const wordsOf = (s: string): number => (s.trim().match(/\S+/g) ?? []).length;
export const readSeconds = (s: string): number => Math.ceil((wordsOf(s) / WPM) * 60);

/** How much may be spoken this month, by what is left of the month's money. */
export function costLoadOf(month: number, spent: number): Tier {
  if (month <= 0) return 'off';
  const left = (month - spent) / month;
  return left >= 0.4 ? 'full' : left >= 0.15 ? 'trim' : left > 0 ? 'brief' : 'off';
}
export const maxCharsOf = (t: Tier): number => (t === 'full' ? 6000 : t === 'trim' ? TRIM_CHARS : t === 'brief' ? BRIEF_CHARS : 0);

/** The essay cut at the last sentence end that fits, never mid-word; a sentence longer than the most is cut at a word. */
export function trimEssay(text: string, most: number): { text: string; sentences: number } {
  const t = text.trim();
  if (chars(t) <= most) return { text: t, sentences: (t.match(/[.!?。]+(?=\s|$)/g) ?? []).length || 1 };
  const parts = t.match(/[^.!?。]+[.!?。]+(?=\s|$)\s*/g) ?? [];
  let out = '', n = 0;
  for (const p of parts) { if (chars((out + p).trimEnd()) > most) break; out += p; n++; }
  if (!out) { out = [...t].slice(0, most).join('').replace(/\s+\S*$/, ''); n = 1; }
  return { text: out.trim(), sentences: n };
}

/** The words spoken: the essay without its [[#03]] marks, which are for the eye. */
export const spokenOf = (essay: string): string => essay.replace(/\s*\[\[#\d{1,3}\]\]/g, '').replace(/[ \t]+\n/g, '\n').trim();

/** The key of a recording: what was said, in which voice, by which model. */
export const audioShaOf = (spoken: string, voiceId: string): Promise<string> => sha256(`${spoken}\n${voiceId}\n${TTS_MODEL}`);
export const audioKey = (person: string, issue: string, sha: string): string => `squirrel/${person}/issues/${issue}/audio/${sha.slice(0, 16)}.mp3`;

const isMp3 = (b: Uint8Array): boolean => (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1]! & 0xe0) === 0xe0);

/** ElevenLabs' text to speech (checked against its own docs, #749): one call, 20 s at most, never tried again. */
export function voiceMakerOf(env: VoiceEnv, get: typeof fetch = fetch): VoiceMaker | null {
  const key = env.ELEVENLABS_API_KEY?.trim();
  if (!key) return null;
  return async (want, stop) => {
    const r = await get(`${API}/v1/text-to-speech/${encodeURIComponent(want.voiceId)}?output_format=mp3_44100_128`, {
      method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text: want.text, model_id: want.model, ...(want.lang ? { language_code: want.lang } : {}) }),
      signal: stop ?? AbortSignal.timeout(20_000),
    }).catch(() => null);
    if (!r) return { error: 'VOICE_DOWN' };
    if (r.status === 401 || r.status === 403) { const why = whyOf(await r.text().catch(() => '')); return { error: why === 'quota_exceeded' ? 'VOICE_QUOTA' : 'VOICE_AUTH', ...(why ? { why } : {}) }; }
    if (r.status === 429) return { error: 'VOICE_QUOTA' };
    if (r.status === 400 || r.status === 422) {
      const said = await r.text().catch(() => ''), why = whyOf(said);
      return { error: /quota_exceeded/.test(said) ? 'VOICE_QUOTA' : 'VOICE_BAD_INPUT', ...(why ? { why } : {}) };
    }
    if (!r.ok) return { error: 'VOICE_DOWN' };
    const mp3 = new Uint8Array(await r.arrayBuffer());
    return mp3.length > 64 && isMp3(mp3) ? { mp3 } : { error: 'VOICE_DOWN' };
  };
}

/**
 * The voice the essay is read in: TTS_VOICE_ID where the owner set one, otherwise the account's first default voice by
 * name (Open Decision 3: one voice, set once). Null where the account answers none.
 */
/** The provider's premade voice its own text-to-speech reference speaks with: the voice when none can be listed. */
export const PREMADE_VOICE = 'JBFqnCBsd6RMkjVDRZzb';

export async function voiceIdOf(env: VoiceEnv, get: typeof fetch = fetch): Promise<string | null> {
  if (env.TTS_VOICE_ID?.trim()) return env.TTS_VOICE_ID.trim();
  const key = env.ELEVENLABS_API_KEY?.trim();
  if (!key) return null;
  const r = await get(`${API}/v2/voices?voice_type=default&sort=name&sort_direction=asc&page_size=10`, { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(10_000) }).catch(() => null);
  // A key made only for speech may not list voices: the provider's own premade voice still speaks for it.
  if (!r?.ok) return PREMADE_VOICE;
  const b = (await r.json().catch(() => null)) as { voices?: { voice_id?: unknown; name?: unknown }[] } | null;
  const v = (b?.voices ?? []).filter((x) => typeof x.voice_id === 'string').sort((a, z) => String(a.name).localeCompare(String(z.name)))[0];
  return (v?.voice_id as string | undefined) ?? PREMADE_VOICE;
}

const month = (now: number): string => new Date(now).toISOString().slice(0, 7);
const day = (now: number): string => new Date(now).toISOString().slice(0, 10);

/** What a person spent on voice this month, in micro dollars, and how many recordings today. */
export async function spentOf(db: D1Database, person: string, now = Date.now()): Promise<{ month: number; today: number; all: number }> {
  const get = async (k: string, d: string): Promise<number> => (await db.prepare('SELECT n FROM spend WHERE key = ? AND day = ?').bind(k, d).first<{ n: number }>())?.n ?? 0;
  return { month: await get('tts_usd:' + person, month(now)), today: await get('tts:' + person, day(now)), all: await get('tts_usd:all', month(now)) };
}
export async function spend(db: D1Database, person: string, micros: number, now = Date.now()): Promise<void> {
  const add = (k: string, d: string, n: number) => db.prepare('INSERT INTO spend (key, day, n) VALUES (?, ?, ?) ON CONFLICT(key, day) DO UPDATE SET n = n + excluded.n').bind(k, d, n);
  await db.batch([add('tts_usd:' + person, month(now), micros), add('tts_usd:all', month(now), micros), add('tts:' + person, day(now), 1)]);
}
