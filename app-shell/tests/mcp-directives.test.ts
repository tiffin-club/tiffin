import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { DIRECTIVES, DIRECTIVES_TEXT } from '../src/connector/directives.js';
import { mcp } from '../src/connector/mcp.js';
import { previewSaid } from '../src/connector/mcp/seen.js';
import { openText } from '../src/connector/open.js';
import { skillText } from '../src/connector/skill.js';
import { SOUNDS } from '../src/connector/sounds.js';
import { NO_AUDIO_ASSET, SOUND_DIRECTIVE, TTS_DIRECTIVE, audioAdvice, hasAudio } from '../src/make/audio.js';
import { ENDING_DIRECTIVE, ENDING_SHORT } from '../src/make/ending.js';
import { PHONE } from '../src/make/critic.js';
import { previewLoad, previewOf } from '../src/page/preview.js';
import { d1 } from './d1.js';
import { twinWorld } from './twin-world.js';

/*
 * IF / THEN directives (2026-12-27): an agent that skips long prose still reads a condition it can test, the parameters
 * of the tool it calls, and a code in advice. The connector's instructions, /mcp/skill and /llms.txt quote one list, and
 * a page with no audio asset answers NO_AUDIO_ASSET with the own-TTS fix. tiffin holds no house TTS key.
 * Owner 12-27: sound is ON from the first tap (no sound-on button) and a work ends on its Payoff and cuts, with NO
 * outro, then loops (seamless loop at 0 s) or opens the next variation: the viral loop.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Tool = { name: string; description: string; inputSchema: { properties: Record<string, { description?: string }> } };

async function server(): Promise<{ instructions: string; tools: Tool[] }> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, 'access', 'pA', 'c_1', ?, 'f_1', ?)").run(await sha(T), Date.now() + 3_600_000, ORIGIN);
  const env = { DB: db, APP_ORIGIN: ORIGIN, CSIDE: {} } as never;
  const rpc = async (method: string) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} }) }), env)).json()) as { result: { instructions?: string; tools?: Tool[] } }).result;
  const init = await rpc('initialize'), list = await rpc('tools/list');
  return { instructions: init.instructions!, tools: list.tools! };
}

describe('IF / THEN directives', () => {
  it('is one list, quoted whole by the connector, /mcp/skill and /llms.txt', async () => {
    expect(DIRECTIVES.length).toBeGreaterThanOrEqual(8);
    for (const line of DIRECTIVES) expect(line).toMatch(/^IF .+ -> /);
    expect(DIRECTIVES).toContain(SOUND_DIRECTIVE);
    expect(DIRECTIVES).toContain(TTS_DIRECTIVE);
    expect(DIRECTIVES).toContain(ENDING_DIRECTIVE);
    expect(DIRECTIVES.join('\n')).toBe(DIRECTIVES_TEXT);
    const { instructions } = await server();
    expect(instructions).toContain(DIRECTIVES_TEXT);
    expect(skillText(ORIGIN)).toContain(DIRECTIVES_TEXT);
    for (const line of DIRECTIVES) expect(openText(ORIGIN)).toContain(line);
    // The own-TTS rule, the 390x844 check and the warning code are the same everywhere an agent reads them.
    for (const text of [instructions, skillText(ORIGIN), openText(ORIGIN)]) {
      expect(text).toMatch(/zero-key open TTS \(Kokoro 82M: EN\/JA\/ZH; Qwen3-TTS or Piper: Korean \+ 10\+ languages\)/);
      expect(text).toMatch(/NO house TTS key/);
      expect(text).toMatch(/\.mp3\/\.wav/);
      expect(text).toMatch(/iPhone Safari at 390x844 by touch/);
      expect(text).toContain('NO_AUDIO_ASSET');
      // Sound ON from the first tap and the Payoff-cut loop: the same words in the same three places.
      expect(text).toContain(SOUND_DIRECTIVE);
      expect(text).toContain(ENDING_DIRECTIVE);
      expect(text).toMatch(/NO sound-on button/);
      expect(text).toMatch(/NO outro/);
      expect(text).toMatch(/seamless loop at 0 s/);
      expect(text).toMatch(/viral loop/);
    }
  });

  it('is in the parameters an agent reads when it skips the instructions, and kind sound says the same', async () => {
    const { tools } = await server();
    const tool = (name: string): Tool => tools.find((t) => t.name === name)!;
    for (const name of ['publish_page', 'update_page']) {
      const assets = tool(name).inputSchema.properties.assets!.description!;
      expect(assets, name).toMatch(/zero-key open-source TTS such as Kokoro 82M.*NO house TTS key/);
      expect(assets, name).toMatch(/NO house TTS key/);
      expect(assets, name).toMatch(/\.mp3\/\.wav\/\.m4a\/\.ogg/);
      expect(assets, name).toContain('<audio src="...">');
      expect(assets, name).toMatch(/sound is ON by default from the first tap/);
      expect(assets, name).toMatch(/NO sound-on button/);
      expect(assets, name).toMatch(/one tap turns it off/);
      expect(tool(name).description, name).toContain(ENDING_SHORT);
      expect(tool(name).inputSchema.properties.html!.description!, name).toMatch(/iPhone Safari at 390x844/);
      expect(tool(name).inputSchema.properties.upload_id!.description!, name).toMatch(/bundle may carry.*audio/i);
    }
    const preview = tool('preview_page');
    expect(preview.inputSchema.properties.html!.description!).toMatch(/iPhone Safari at 390x844/);
    expect(preview.description).toContain('NO_AUDIO_ASSET');
    const kind = tool('find_capabilities').inputSchema.properties.kind!.description!;
    expect(kind).toContain(SOUND_DIRECTIVE);
    expect(kind).toContain(TTS_DIRECTIVE);
    const sound = capabilitiesFor('a night city that plays music', 'sound', false).sound as typeof SOUNDS;
    expect(sound).toEqual(JSON.parse(JSON.stringify(SOUNDS)));
    expect(sound.sound_on).toBe(SOUND_DIRECTIVE);
    expect(sound.own_tts).toBe(TTS_DIRECTIVE);
  });

  it('NO_AUDIO_ASSET: what a page with no audio asset is told, and not one that has it', () => {
    expect(hasAudio('<p>High 06:12</p>')).toBe(false);
    expect(hasAudio('<audio id="silence"></audio>')).toBe(false);
    expect(hasAudio('<audio src="voice.mp3" autoplay loop></audio>', [{ name: 'voice.mp3' }])).toBe(true);
    expect(hasAudio('<audio><source src="voice.wav" type="audio/wav"></audio>', [{ name: 'voice.wav' }])).toBe(true);
    expect(hasAudio('<p>High 06:12</p>', [{ name: 'narration.m4a' }])).toBe(true);
    expect(hasAudio('<script>const a = new Audio("voice.ogg")</script>', [{ name: 'voice.ogg' }])).toBe(true);
    expect(audioAdvice('<p>High 06:12</p>')).toBe(NO_AUDIO_ASSET);
    expect(audioAdvice('<audio src="voice.mp3"></audio>')).toBe(NO_AUDIO_ASSET);
    expect(audioAdvice('<audio src="voice.mp3"></audio>', [{ name: 'voice.mp3' }])).toBeNull();
    expect(NO_AUDIO_ASSET).toMatch(/^NO_AUDIO_ASSET: If this work benefits from narration\/podcast\/sound.*zero-key open-source TTS.*Kokoro 82M.*\.mp3\/\.wav\/\.m4a\/\.ogg.*bundle\/update_page.*NO house TTS key/);

    const ask = { at: [1.5], touch: [] as [number, number][][] }, { names } = previewLoad(ask);
    const out = { ok: true, outputs: names.map((n) => (n.startsWith('atshot') ? '/9j/' + 'A'.repeat(40) : n === 'geometry' || n === 'voids' || n === 'errs' || n === 'after' ? [] : null)) };
    const bare = previewOf('<!doctype html><html><body><p>High 06:12</p></body></html>', [], ask, names, out)!;
    expect(bare.found).toContain(NO_AUDIO_ASSET);
    expect(previewSaid(bare).structuredContent.advice as string[]).toContain(NO_AUDIO_ASSET);
    expect((previewSaid(bare).content[0] as { text: string }).text).toContain('NO_AUDIO_ASSET:');
    const heard = previewOf('<!doctype html><html><body><p>High 06:12</p><audio src="voice.mp3" autoplay></audio></body></html>', [{ name: 'voice.mp3' }], ask, names, out)!;
    expect(heard.found).not.toContain(NO_AUDIO_ASSET);
    expect(previewSaid(heard).structuredContent.advice ?? []).not.toContain(NO_AUDIO_ASSET);
  });

  it('is in the answer to publish_page and update_page: no audio asset first, then narration attached', async () => {
    const phone = { fetch: async () => Response.json({ outs: [{ ok: true, outputs: PHONE.names.map((n) => ({ p1: '/9j/same', p2: '/9j/same', front: [], frames: 4 } as Record<string, unknown>)[n] ?? null), errors: [] }, { ok: false }, { ok: false }, { ok: false }, { ok: false }] }) } as unknown as Fetcher;
    const w = await twinWorld({ CSIDE: phone });
    const page = (audio: string): string => `<!doctype html><html><head><title>Tide</title></head><body><main><h1>Tide table</h1><p>High 06:12</p>${audio}<a href="https://example.org/tides">Source</a></main></body></html>`;
    await w.saw({ html: page('') });
    const up = await w.tool('staging', 'publish_page', { subject: 'Tides', title: 'Tide table', html: page(''), keep_as_is: 'a test' });
    expect(up.error, up.text).toBe(false);
    expect(up.text).toContain('NO_AUDIO_ASSET:');
    expect(up.structured!.advice as string[]).toContain(NO_AUDIO_ASSET);
    const id = up.text.match(/id: (pg_[a-z0-9]+)/)![1]!;
    // A real recording as the file's bytes (ID3 header, past the wake-clip length): the gate reads the bytes (G3f/G3g).
    const recording = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 0x21)]).toString('base64');
    const changed = await w.tool('staging', 'update_page', { id, html: page('<audio src="voice.mp3" autoplay loop></audio>'), assets: [{ name: 'voice.mp3', base64: recording }], change_description: 'Narration added' });
    expect(changed.error, changed.text).toBe(false);
    expect(((changed.structured?.advice as string[] | undefined) ?? [])).not.toContain(NO_AUDIO_ASSET);
    expect(changed.text).not.toContain('NO_AUDIO_ASSET:');
  });
});
