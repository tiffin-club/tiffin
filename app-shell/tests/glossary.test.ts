import { describe, expect, it } from 'vitest';
import { capabilitiesFor, KINDS } from '../src/connector/capabilities.js';
import { GLOSSARY, GLOSSARY_CATEGORIES, GLOSSARY_LINE, GLOSSARY_TERMS } from '../src/connector/glossary.js';
import { modelGuide } from '../src/connector/guide.js';
import { mcp } from '../src/connector/mcp.js';
import { openText } from '../src/connector/open.js';
import { skillText } from '../src/connector/skill.js';
import { d1 } from './d1.js';

/*
 * The visual craft glossary (2026-12-28, find_capabilities kind glossary): an optional visual vocabulary for 3D, WebGL,
 * Canvas and post-processing craft, on the on-demand path so no tool-list, initialize or /llms.txt budget grows with it.
 * It holds the twelve core terms the owner named, verbatim, beside the wider list, and every surface that points at it
 * says the same thing. Nothing of it is a rule: pick what serves the scene, never all of it on every page.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

/** The twelve core terms the owner asked for, as they were written. */
const CORE = ['Procedural noise', 'Normal map', 'Roughness map', 'Ambient occlusion (AO/SSAO)', 'HDRI sky', 'Soft shadows', 'Planar reflection', 'Subsurface scattering (SSS)', 'Particles', 'Volumetric light (God rays)', 'Motion blur', 'Color grading'];

async function rpc(method: string, params: object): Promise<{ result: Record<string, unknown> }> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p', 'p@x', 'p', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p', 'c_1', ?)").run(await sha(TOKEN), Date.now() + 60_000);
  const env = { DB: db, APP_ORIGIN: ORIGIN };
  const never = (() => { throw new Error('find_capabilities fetched'); }) as unknown as typeof fetch;
  const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never, never);
  return (await r.json()) as { result: Record<string, unknown> };
}
const ask = async (args: object): Promise<ReturnType<typeof capabilitiesFor>> => JSON.parse(((await rpc('tools/call', { name: 'find_capabilities', arguments: args })).result.content as { text: string }[])[0]!.text) as ReturnType<typeof capabilitiesFor>;

describe('the visual craft glossary: its content', () => {
  it('is five groups of surface, light, water and glass, motion and camera, post-processing, with 35 to 45 terms', () => {
    expect(GLOSSARY_CATEGORIES.map((c) => c.name)).toEqual(['Surface & tactile detail', 'Lighting & atmosphere', 'Water, glass & reflections', 'Motion, particles & camera', 'Post-processing & color']);
    expect(GLOSSARY_TERMS.length).toBeGreaterThanOrEqual(35);
    expect(GLOSSARY_TERMS.length).toBeLessThanOrEqual(45);
    expect(GLOSSARY_TERMS.length).toBe(GLOSSARY_CATEGORIES.reduce((n, c) => n + c.terms.length, 0));
    for (const c of GLOSSARY_CATEGORIES) expect(c.terms.length, c.name).toBeGreaterThanOrEqual(5);
    const names = GLOSSARY_TERMS.map((t) => t.term);
    expect(new Set(names).size).toBe(names.length);
    for (const t of GLOSSARY_TERMS) {
      // Each term says what it looks like and one cue that makes it; none is a stub.
      expect(t.shows.length, t.term).toBeGreaterThan(50);
      expect(t.cue.length, t.term).toBeGreaterThan(50);
      expect(t.term.length, t.term).toBeLessThan(60);
    }
  });

  it('holds the twelve core terms verbatim: procedural noise, normal map, roughness map, AO/SSAO, HDRI sky, soft shadows, planar reflection, SSS, particles, god rays, motion blur, color grading', () => {
    const all = JSON.stringify(GLOSSARY);
    for (const term of CORE) expect(all, term).toContain(term);
    // Each core term begins a term of its own, not only a word inside another's cue.
    for (const term of CORE) expect(GLOSSARY_TERMS.some((t) => t.term.startsWith(term)), term).toBe(true);
  });

  it('is framed as optional, with the phone budget beside it: never a checklist for every page', () => {
    expect(GLOSSARY.how).toMatch(/optional visual vocabulary/i);
    expect(GLOSSARY.how).toMatch(/two or three.*not all of them on every page/);
    expect(GLOSSARY.how).toMatch(/any, or none, is as welcome/);
    expect(GLOSSARY.how).not.toMatch(/\b(must|always|never)\b/i);
    expect(GLOSSARY.budget).toMatch(/60 fps/);
    expect(GLOSSARY.budget).toMatch(/pixelRatio/);
    expect(GLOSSARY.budget).toMatch(/1\.5/);
    expect(GLOSSARY.budget).toMatch(/2 MB/);
    expect(GLOSSARY.budget).toMatch(/off screen/);
  });

  it('names its cue in the open build tiffin serves or in standard GLSL, with no library it would refuse to play', () => {
    const cues = GLOSSARY_TERMS.map((t) => t.cue).join(' ');
    for (const n of ['three.js', 'GLSL', 'EffectComposer', 'MeshPhysicalMaterial', 'InstancedMesh', 'PMREMGenerator']) expect(cues, n).toContain(n);
    expect(cues).not.toMatch(/https?:\/\//);
  });
});

describe('the visual craft glossary: where an agent reads it', () => {
  it('is a kind of its own, answered whole by find_capabilities kind glossary and by about opening "glossary:"', async () => {
    expect(KINDS).toContain('glossary');
    const whole = await ask({ about: 'a tide pool at dusk', kind: 'glossary' });
    expect(whole.glossary).toEqual(JSON.parse(JSON.stringify(GLOSSARY)));
    expect([whole.reading, whole.data, whole.pictures, whole.rendering, whole.design]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    // A connection that still holds an older tool list reaches it through about, a plain string since the first day.
    expect(await ask({ about: 'glossary: a tide pool at dusk' })).toEqual(whole);
    expect(capabilitiesFor('a tide pool at dusk', 'glossary', false)).toEqual(whole);
  });

  it('is a line in every whole answer, under 500 characters, with the core terms by name and no full entries', async () => {
    expect(GLOSSARY_LINE.length).toBeLessThan(500);
    for (const term of CORE) expect(GLOSSARY_LINE, term).toContain(term);
    expect(GLOSSARY_LINE).toMatch(/kind glossary/);
    expect(GLOSSARY_LINE).toMatch(/"glossary:"/);
    expect(GLOSSARY_LINE).toMatch(/two or three/);
    const whole = await ask({ about: 'a tide pool at dusk' });
    expect(whole.glossary).toBe(GLOSSARY_LINE);
    // The whole answer points at the glossary; it does not carry it.
    expect(JSON.stringify(whole)).not.toContain(GLOSSARY_TERMS[0]!.cue);
    // The line is named beside the other lines and their kinds.
    for (const k of ['design:', 'motion:', 'glossary', '"design:', '"glossary:']) expect(JSON.stringify(whole), k).toContain(k);
  });

  it('is named in the tool list an agent loads up front: the find_capabilities description and its kind field', async () => {
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; description: string; inputSchema: { properties: Record<string, { type?: string; description?: string; enum?: unknown }> } }[];
    const fc = tools.find((t) => t.name === 'find_capabilities')!;
    for (const text of [fc.description, fc.inputSchema.properties.kind!.description!]) expect(text).toContain('glossary');
    for (const n of ['procedural noise', 'normal map', 'roughness map', 'ambient occlusion (AO/SSAO)', 'HDRI sky', 'soft shadows', 'planar reflection', 'subsurface scattering (SSS)', 'particles', 'volumetric light (God rays)', 'motion blur', 'color grading']) expect(fc.description.toLowerCase(), n).toContain(n.toLowerCase());
    expect(fc.inputSchema.properties.kind!.description!).toMatch(/glossary \(optional visual vocabulary.*three\.js cue.*two or three/);
    expect(fc.inputSchema.properties.kind).toMatchObject({ type: 'string', maxLength: 20 });
    expect(fc.inputSchema.properties.kind!.enum).toBeUndefined();
    expect(fc.description.length).toBeLessThan(4096);
    expect(fc.inputSchema.properties.kind!.description!.length).toBeLessThan(4096);
  });

  it('is pointed at by /mcp/skill, /llms.txt and get_model_guide, each within its line and size budget', async () => {
    const skill = skillText(ORIGIN), spec = openText(ORIGIN), guide = modelGuide('a-model-5');
    expect(skill).toContain('find_capabilities({kind: "glossary"})');
    expect(skill).toContain('optional visual vocabulary');
    for (const line of skill.split('\n')) expect(line.length).toBeLessThan(320);
    expect(spec).toMatch(/design \| glossary \|/);
    expect(spec.length).toBeLessThan(13500);
    expect(guide.glossary).toBe(GLOSSARY_LINE);
    expect(guide.said).toContain(GLOSSARY_LINE);
  });
});
