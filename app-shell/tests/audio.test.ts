import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { generateSfx, generateSpeech, SOUND_NOTE, SOUNDS_PER_DAY, spendSound } from '../src/make/audio.js';
import { pages } from '../src/page/bundle.js';
import { d1 } from './d1.js';

/*
 * Sound for a page: ElevenLabs reads words or makes an effect, the bytes are held as aud_..., and publish_page keeps
 * them as the page's own mp3. ElevenLabs is a stand-in here (fetch), answering as its API does by status.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 'b'.repeat(32), KEY = 'el-test-key-not-real';
const MP3 = new Uint8Array([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0xff, 0xfb, 0x90, 0x64]);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

/** ElevenLabs, as far as tiffin asks it: what was sent is kept; `reply` is what comes back. */
function eleven(reply: () => Response = () => new Response(MP3, { headers: { 'content-type': 'audio/mpeg' } })) {
  const sent: { url: string; headers: Record<string, string>; body: Record<string, unknown> }[] = [];
  const get = async (url: string, init?: RequestInit): Promise<Response> => {
    sent.push({ url, headers: Object.fromEntries(new Headers(init?.headers).entries()), body: JSON.parse(String(init?.body)) });
    return reply();
  };
  return { get, sent };
}
const withKey = { ELEVENLABS_API_KEY: KEY };

describe('generateSpeech and generateSfx', () => {
  it('asks for a voice with the key in the header, the default voice and model, and an mp3 back', async () => {
    const el = eleven();
    const out = await generateSpeech(withKey, { text: '  안녕하세요,   tiffin입니다. ' }, { get: el.get });
    expect(out).toEqual({ type: 'audio/mpeg', bytes: MP3 });
    expect(el.sent).toHaveLength(1);
    expect(el.sent[0]!.url).toBe('https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM?output_format=mp3_44100_128');
    expect(el.sent[0]!.headers['xi-api-key']).toBe(KEY);
    expect(el.sent[0]!.body).toEqual({ text: '안녕하세요, tiffin입니다.', model_id: 'eleven_multilingual_v2' });
  });

  it('takes a voice and the flash model, and the owner\'s default voice when none is named', async () => {
    const el = eleven();
    await generateSpeech(withKey, { text: 'Hello', voiceId: 'AbCdEfGhIjKl', modelId: 'eleven_flash_v2_5' }, { get: el.get });
    await generateSpeech({ ...withKey, ELEVENLABS_VOICE_ID: 'OwnersVoice123' }, { text: 'Hello' }, { get: el.get });
    expect(el.sent[0]!.url).toContain('/text-to-speech/AbCdEfGhIjKl?');
    expect(el.sent[0]!.body.model_id).toBe('eleven_flash_v2_5');
    expect(el.sent[1]!.url).toContain('/text-to-speech/OwnersVoice123?');
  });

  it('asks for a sound effect, with its length only when one is given', async () => {
    const el = eleven();
    expect(await generateSfx(withKey, { text: 'a coin spinning on a table', durationSeconds: 2.5 }, { get: el.get })).toEqual({ type: 'audio/mpeg', bytes: MP3 });
    await generateSfx(withKey, { text: 'rain on a tin roof' }, { get: el.get });
    expect(el.sent[0]!.url).toBe('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128');
    expect(el.sent[0]!.body).toEqual({ text: 'a coin spinning on a table', duration_seconds: 2.5 });
    expect(el.sent[1]!.body).toEqual({ text: 'rain on a tin roof' });
  });

  it('is skipped, not failed, with no key: nothing is sent', async () => {
    const el = eleven();
    expect(await generateSpeech({}, { text: 'Hello' }, { get: el.get })).toEqual({ error: 'NO_AUDIO' });
    expect(await generateSfx({ ELEVENLABS_API_KEY: '' }, { text: 'a bell' }, { get: el.get })).toEqual({ error: 'NO_AUDIO' });
    expect(el.sent).toHaveLength(0);
  });

  it('refuses what is not asked properly before anything is sent or counted', async () => {
    const el = eleven();
    let counted = 0;
    const ways = { get: el.get, spend: async () => { counted++; return true; } };
    expect(await generateSpeech(withKey, { text: '   ' }, ways)).toEqual({ error: 'BAD_TEXT' });
    expect(await generateSpeech(withKey, { text: 'x'.repeat(1501) }, ways)).toEqual({ error: 'BAD_TEXT' });
    expect(await generateSpeech(withKey, { text: 7 }, ways)).toEqual({ error: 'BAD_TEXT' });
    expect(await generateSpeech(withKey, { text: 'hi', voiceId: '../v1/user' }, ways)).toEqual({ error: 'BAD_VOICE' });
    expect(await generateSpeech(withKey, { text: 'hi', modelId: 'eleven_v3' }, ways)).toEqual({ error: 'BAD_MODEL' });
    expect(await generateSfx(withKey, { text: 'a bell', durationSeconds: 31 }, ways)).toEqual({ error: 'BAD_DURATION' });
    expect(await generateSfx(withKey, { text: 'a bell', durationSeconds: 0.1 }, ways)).toEqual({ error: 'BAD_DURATION' });
    expect(await generateSfx(withKey, { text: 'a bell', durationSeconds: '3' }, ways)).toEqual({ error: 'BAD_DURATION' });
    expect(await generateSfx(withKey, { text: 'x'.repeat(301) }, ways)).toEqual({ error: 'BAD_TEXT' });
    expect(el.sent).toHaveLength(0);
    expect(counted).toBe(0);
  });

  it('says a refusal by its status, and never repeats what ElevenLabs wrote or the key', async () => {
    const said = async (status: number, body = `detail echoes ${KEY} and the text`) => {
      const out = await generateSpeech(withKey, { text: 'Hello' }, { get: eleven(() => new Response(body, { status })).get });
      expect(JSON.stringify(out)).not.toContain(KEY);
      return out;
    };
    expect(await said(401)).toEqual({ error: 'AUDIO_KEY' });
    expect(await said(402)).toEqual({ error: 'AUDIO_QUOTA' });
    expect(await said(403)).toEqual({ error: 'AUDIO_QUOTA' });
    expect(await said(429)).toEqual({ error: 'AUDIO_BUSY' });
    expect(await said(422)).toEqual({ error: 'AUDIO_REFUSED' });
    expect(await said(404)).toEqual({ error: 'AUDIO_REFUSED' });
    expect(await said(500)).toEqual({ error: 'AUDIO_DOWN' });
  });

  it('is down when the service does not answer, answers with no sound, or answers with a page', async () => {
    const down = async () => { throw new TypeError('network'); };
    expect(await generateSfx(withKey, { text: 'a bell' }, { get: down })).toEqual({ error: 'AUDIO_DOWN' });
    expect(await generateSfx(withKey, { text: 'a bell' }, { get: eleven(() => new Response(new Uint8Array(0), { headers: { 'content-type': 'audio/mpeg' } })).get })).toEqual({ error: 'AUDIO_DOWN' });
    expect(await generateSfx(withKey, { text: 'a bell' }, { get: eleven(() => new Response('<html>', { headers: { 'content-type': 'text/html' } })).get })).toEqual({ error: 'AUDIO_DOWN' });
  });

  it('does not keep a clip over 8 MB, and stops at a spent day before it asks', async () => {
    const big = eleven(() => new Response(new Uint8Array(8 * 1024 * 1024 + 1), { headers: { 'content-type': 'audio/mpeg' } }));
    expect(await generateSfx(withKey, { text: 'a long hum' }, { get: big.get })).toEqual({ error: 'AUDIO_TOO_BIG' });
    const el = eleven();
    expect(await generateSpeech(withKey, { text: 'Hello' }, { get: el.get, spend: async () => false })).toEqual({ error: 'AUDIO_LIMIT' });
    expect(el.sent).toHaveLength(0);
  });

  it('counts a person\'s sounds by the day', async () => {
    const { db } = d1();
    for (let i = 0; i < 3; i++) expect(await spendSound(db, 'p1', 3)).toBe(true);
    expect(await spendSound(db, 'p1', 3)).toBe(false);
    expect(await spendSound(db, 'p2', 3)).toBe(true);
    expect(SOUNDS_PER_DAY).toBeGreaterThan(0);
  });
});

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type?: string }>();
  const bytesOf = (v: unknown): Uint8Array => typeof v === 'string' ? new TextEncoder().encode(v) : v as Uint8Array;
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => { kept.set(k, { bytes: bytesOf(v), type: o?.httpMetadata?.contentType }); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { httpMetadata: { contentType: o.type }, arrayBuffer: async () => o.bytes.slice().buffer, text: async () => new TextDecoder().decode(o.bytes), body: new Blob([o.bytes]).stream() } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  } as unknown as R2Bucket;
  return { kept, r2 };
}

/** A connected agent, signed in by a token row, speaking to tiffin's MCP server; ElevenLabs answers through `el`. */
async function world(el = eleven(), over: Record<string, unknown> = withKey) {
  const { db, raw } = d1(), { r2, kept } = bucket();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(TOKEN), Date.now() + 3_600_000);
  const env = { DB: db, R2: r2, APP_ORIGIN: ORIGIN, ...over };
  let n = 0;
  type Reply = { result: { tools?: { name: string; description: string }[]; content?: { type: string; text?: string }[]; isError?: boolean } };
  const call = async (method: string, params?: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, ...(params ? { params } : {}) }) }), env as never, el.get)).json()) as Reply;
  const tool = (name: string, args: unknown) => call('tools/call', { name, arguments: args });
  await tool('keep_track', { subject: 'Spanish', field: 'languages' });
  return { call, tool, kept, env, el, raw };
}

describe('make_audio, for a connected agent', () => {
  it('is offered only where the key is set', async () => {
    expect((await (await world(eleven(), {})).call('tools/list')).result.tools!.map((t) => t.name)).not.toContain('make_audio');
    expect((await (await world()).call('tools/list')).result.tools!.map((t) => t.name)).toContain('make_audio');
    expect((await (await world(eleven(), {})).tool('make_audio', { kind: 'sfx', text: 'a bell' })).result).toBeUndefined();
  });

  it('makes a voice or an effect, holds it as aud_..., and hands back the id, never the sound', async () => {
    const w = await world();
    const voice = (await w.tool('make_audio', { kind: 'tts', text: 'Buenos días', model: 'eleven_flash_v2_5' })).result;
    expect(voice.isError).toBeUndefined();
    const id = /aud_[0-9a-z]{21}/.exec(voice.content![0]!.text!)![0];
    expect(voice.content).toHaveLength(1);
    expect(voice.content![0]!.text).toContain('capture: "' + id + '"');
    expect(w.kept.get('captures/p1/' + id)!.bytes).toEqual(MP3);
    expect(w.kept.get('captures/p1/' + id)!.type).toBe('audio/mpeg');
    const sfx = (await w.tool('make_audio', { kind: 'sfx', text: 'a coin spinning', duration: 3 })).result;
    expect(sfx.content![0]!.text).toMatch(/Sound effect made.*aud_/s);
    expect(w.el.sent.map((s) => s.url.split('?')[0])).toEqual(['https://api.elevenlabs.io/v1/text-to-speech/21m00Tcm4TlvDq8ikWAM', 'https://api.elevenlabs.io/v1/sound-generation']);
    expect(w.el.sent[0]!.body.model_id).toBe('eleven_flash_v2_5');
  });

  it('says what went wrong in words an app can pass on, and counts the day', async () => {
    const w = await world();
    for (const [args, says] of [[{ kind: 'music', text: 'x' }, /tts.*sfx/], [{ kind: 'tts', text: '' }, /Give the text/], [{ kind: 'sfx', text: 'a bell', duration: 99 }, /0\.5 and 30/], [{ kind: 'tts', text: 'hi', voice: '../x' }, /voice id/]] as const) {
      const r = (await w.tool('make_audio', args)).result;
      expect(r.isError).toBe(true);
      expect(r.content![0]!.text).toMatch(says);
    }
    expect(w.el.sent).toHaveLength(0);
    expect(w.raw.prepare("SELECT n FROM spend WHERE key = 'audio:p1'").get()).toBeUndefined();
    const down = await world(eleven(() => new Response('no', { status: 401 })));
    const r = (await down.tool('make_audio', { kind: 'sfx', text: 'a bell' })).result;
    expect(r.isError).toBe(true);
    expect(r.content![0]!.text).toMatch(/refused tiffin's key/);
    expect(JSON.stringify(r)).not.toContain(KEY);
    expect(down.kept.size).toBe(0);
  });

  it('stops at the day\'s count', async () => {
    const w = await world();
    w.raw.prepare("INSERT INTO spend (key, day, n) VALUES ('audio:p1', ?, ?)").run(new Date().toISOString().slice(0, 10), SOUNDS_PER_DAY);
    const r = (await w.tool('make_audio', { kind: 'sfx', text: 'a bell' })).result;
    expect(r.isError).toBe(true);
    expect(r.content![0]!.text).toMatch(/Enough sounds/);
    expect(w.el.sent).toHaveLength(0);
  });

  it('tells the page how to play on a phone: unlock on the first tap, a mute toggle in the safe box, no fetch', async () => {
    const w = await world();
    const publish = (await w.call('tools/list')).result.tools!.find((t) => t.name === 'publish_page')!.description;
    expect(publish).toContain(SOUND_NOTE);
    expect(SOUND_NOTE).toMatch(/first tap[\s\S]*audioContext\.resume\(\)[\s\S]*audio\.play\(\)/);
    expect(SOUND_NOTE).toMatch(/mute toggle[\s\S]*--tf-safe-top[\s\S]*--tf-safe-right/);
    expect(SOUND_NOTE).toMatch(/never fetch\(\)/);
  });
});

describe('a page with sound plays it from its own files', () => {
  it('keeps an aud_ id as voice.mp3, serves it as audio, and lets the page play only its own media', async () => {
    const w = await world();
    const id = /aud_[0-9a-z]{21}/.exec((await w.tool('make_audio', { kind: 'tts', text: 'Hola' })).result.content![0]!.text!)![0];
    const html = '<!doctype html><html><head><title>Hola</title></head><body><button onclick="new Audio(\'assets/voice.mp3\').play()">Start</button></body></html>';
    const made = (await w.tool('publish_page', { subject: 'Spanish', title: 'Hola', html, assets: [{ name: 'voice.mp3', capture: id }] })).result;
    expect(made.isError).toBeUndefined();
    const page = /pg_[0-9a-z]+/.exec(made.content![0]!.text!)![0];
    expect(w.kept.get(`pages/${page}/assets/voice.mp3`)).toEqual({ bytes: MP3, type: 'audio/mpeg' });

    const env = { DB: w.env.DB, R2: w.env.R2, APP_ORIGIN: ORIGIN };
    const file = (await pages(new Request(`${ORIGIN}/play/${page}/assets/voice.mp3`), env as never))!;
    expect(file.status).toBe(200);
    expect(file.headers.get('content-type')).toBe('audio/mpeg');
    expect(file.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(MP3);

    const played = (await pages(new Request(`${ORIGIN}/play/${page}`, { headers: { 'sec-fetch-dest': 'iframe' } }), env as never))!;
    const csp = played.headers.get('content-security-policy')!;
    expect(csp).toContain(`media-src data: blob: ${ORIGIN}/play/${page}/assets/`);
    // The sandbox stays shut: sound is played from the page's own files, and nothing is fetched.
    expect(csp).toContain('connect-src blob: data:');
    expect(csp).toContain('sandbox allow-scripts');
    expect(csp.split('; ').find((d) => d.startsWith('media-src'))).toBe(`media-src data: blob: ${ORIGIN}/play/${page}/assets/`);
    expect(await played.text()).toContain('assets/voice.mp3');
  });

  it('takes a held sound only for the person who made it, and only as a file that is named as sound', async () => {
    const w = await world();
    const id = /aud_[0-9a-z]{21}/.exec((await w.tool('make_audio', { kind: 'sfx', text: 'a bell' })).result.content![0]!.text!)![0];
    const html = '<!doctype html><html><head><title>x</title></head><body></body></html>';
    const gone = (await w.tool('publish_page', { subject: 'Spanish', title: 'x', html, assets: [{ name: 'sfx.mp3', capture: 'aud_' + '0'.repeat(21) }] })).result;
    expect(gone.isError).toBe(true);
    expect(gone.content![0]!.text).toMatch(/not held any more/);
    const ok = (await w.tool('publish_page', { subject: 'Spanish', title: 'x', html, assets: [{ name: 'sfx.mp3', capture: id }] })).result;
    expect(ok.isError).toBeUndefined();
  });
});
