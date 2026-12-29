import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { KINDS, NOT_KEPT, OFFERED, READING, WORDS, capabilitiesFor } from '../src/connector/capabilities.js';
import { CATALOG } from '../src/make/catalog.js';
import { sourceOf } from '../src/track/sources.js';
import { SCRIPT_HOSTS, granted } from '../src/play/serve.js';
import { THREE_VERSION } from '../src/play/three.js';
import { THREE_ADDONS } from '../src/play/three.gen.js';
import { kindOf } from '../src/page/bundle.js';
import { termsOf } from '../src/page/terms.js';
import { LIBRARIES, OPEN_TOOLS, SESSION, SKILLS } from '../src/connector/tools.js';
import { DESIGN, EFFECTS, LOOKS } from '../src/connector/design.js';
import { INSTRUMENTS, READY, SOUNDS } from '../src/connector/sounds.js';
import { CRAFT_LINE, RECIPES } from '../src/connector/craft.js';
import { CHANGE, CHANGE_MOVES } from '../src/connector/change.js';
import { FRAME } from '../src/connector/frame.js';
import { SCROLL, SCROLL_MOVES } from '../src/connector/scroll.js';
import { d1 } from './d1.js';

/*
 * find_capabilities (2026-12-21): a connected agent asks what tiffin can give a page on its subject, and is answered from
 * tiffin's own lists, by plain code: the keyless APIs of the 100-API catalog that keep can feed a page from, where real
 * pictures come from, and what a page can load as it plays. Nothing is fetched and no model is asked.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

async function rpc(method: string, params: object, cside = false): Promise<{ result: Record<string, unknown> }> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p', 'p@x', 'p', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p', 'c_1', ?)").run(await sha(TOKEN), Date.now() + 60_000);
  const env = { DB: db, APP_ORIGIN: ORIGIN, ...(cside ? { CSIDE: {} } : {}) };
  const never = (() => { throw new Error('find_capabilities fetched'); }) as unknown as typeof fetch;
  const r = await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) }), env as never, never);
  return (await r.json()) as { result: Record<string, unknown> };
}
const call = async (args: object, cside = false): Promise<{ isError?: boolean; text: string }> => {
  const { result } = await rpc('tools/call', { name: 'find_capabilities', arguments: args }, cside);
  return { isError: result.isError as boolean | undefined, text: (result.content as { text: string }[])[0]!.text };
};
const item = (id: string) => CATALOG.find((c) => c.id === id)!;

describe('find_capabilities', () => {
  it('is listed, read-only and closed-world, with or without the eyes', async () => {
    for (const cside of [false, true]) {
      const tools = (await rpc('tools/list', {}, cside)).result.tools as { name: string; annotations: Record<string, unknown> }[];
      const t = tools.find((x) => x.name === 'find_capabilities');
      expect(t?.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: false });
    }
  });

  it('answers a space subject with keyless space APIs, the probes\' own first, each with its sample address', async () => {
    const { isError, text } = await call({ about: 'Voyager probes in deep space' });
    expect(isError).toBeFalsy();
    const a = JSON.parse(text) as ReturnType<typeof capabilitiesFor>;
    const ids = a.data!.apis.map((x) => x.id);
    expect(ids[0]).toBe('jpl-horizons');
    expect(ids).not.toContain('usgs-earthquake');
    // No picture API knows the probes: the ones that search any subject come first.
    expect(a.pictures!.apis[0]!.id).toBe('wikimedia-commons');
    for (const x of a.data!.apis) {
      expect(item(x.id).category).toBe('space');
      expect(x.sample).toBe(item(x.id).sampleEndpoint);
    }
  });

  // Owner 2026-12-22: tiffin updates without its people noticing. ChatGPT keeps the tool list it read when it connected until
  // someone presses Refresh, and refuses a value that list does not name, so a part added later is asked for in about, a plain
  // string since the first day.
  it('gives every part to a connection that still holds an older tool list, and lists no kinds a client would freeze', async () => {
    const tools = (await rpc('tools/list', {})).result.tools as { name: string; inputSchema: { properties: Record<string, { type?: string; enum?: unknown }> } }[];
    const { kind } = tools.find((x) => x.name === 'find_capabilities')!.inputSchema.properties;
    expect(kind).toMatchObject({ type: 'string' });
    expect(kind!.enum).toBeUndefined();
    for (const k of KINDS) {
      const asked = JSON.parse((await call({ about: `${k}: a koi pond in the rain` })).text) as object;
      expect(asked, k).toEqual(JSON.parse((await call({ about: 'a koi pond in the rain', kind: k })).text));
    }
    // The whole answer says so, in words that hold for a client of any age.
    const whole = JSON.parse((await call({ about: 'a koi pond in the rain' })).text) as ReturnType<typeof capabilitiesFor>;
    expect(whole.sound).toContain('"sound:');
    expect(whole.frame).toContain('"frame:');
    expect(whole.rendering!.open_tools).toContain('"motion:');
    // A subject that only holds such a word, or a kind tiffin does not know, is answered whole.
    for (const args of [{ about: 'sound of rain on a roof' }, { about: 'Dune: Part Two' }, { about: 'koi', kind: 'smell' }]) {
      const a = JSON.parse((await call(args)).text) as ReturnType<typeof capabilitiesFor>;
      expect(a.subject).toBe(args.about);
      expect(a.reading && a.pictures && a.rendering).toBeTruthy();
    }
  });

  it('offers nothing that needs a key, is broken or is non-commercial, and at most a handful', () => {
    for (const subject of ['Voyager probes in deep space', 'Seoul subway', 'weather in Seoul', 'paintings of the sea', 'bitcoin price', 'books', 'earthquake']) {
      const apis = capabilitiesFor(subject, undefined, false).data!.apis;
      expect(apis.length).toBeLessThanOrEqual(5);
      for (const x of apis) {
        const c = item(x.id);
        expect([x.id, c.authType]).toEqual([x.id, 'none']);
        expect(c.verifiedStatus === 'ok' || c.verifiedStatus === 'rate_limited').toBe(true);
        expect(c.license).not.toBe('noncommercial');
        expect(x.license).toBe(c.license);
        expect(x.commercial_safe).toBe(c.commercialSafe);
      }
    }
  });

  it('every keep it offers passes keep\'s own rule, as publish_page reads it', () => {
    const seen = new Set<string>();
    for (const c of CATALOG) {
      for (const x of capabilitiesFor(c.name, 'data', false).data!.apis) {
        if (!x.keep) continue;
        seen.add(x.id);
        expect(x.keep.url).toBe(item(x.id).sampleEndpoint);
        expect(sourceOf({ kind: 'api', ...x.keep })).not.toBeNull();
        // With the agent's own pick and into, it is the pipe publish_page agrees (pipeFor).
        expect(sourceOf({ kind: 'api', ...x.keep, pick: ['a.b'], into: { 'x': 'a.b' }, page: 'pg_x' })).not.toBeNull();
      }
    }
    expect(seen.size).toBeGreaterThan(30);
    // An answer that is not JSON, or that redirects, is never kept by tiffin: offered for the making, with no keep.
    for (const id of ['arxiv', 'frankfurter']) expect(seen.has(id)).toBe(false);
  });

  it('a subject it has no API for still says what kinds tiffin has, and the rest, with no error', async () => {
    const { isError, text } = await call({ about: 'zzqx florp' });
    expect(isError).toBeFalsy();
    const a = JSON.parse(text) as ReturnType<typeof capabilitiesFor>;
    expect(a.data!.apis).toEqual([]);
    expect(Object.keys(a.data!.kinds!).length).toBeGreaterThan(5);
    expect(a.rendering!.three.version).toBe(THREE_VERSION);
    expect(a.rendering!.libraries_from).toEqual([...SCRIPT_HOSTS]);
  });

  it('finds every API it offers by words of its own, and names only APIs of the catalog', () => {
    for (const c of OFFERED) expect([c.id, typeof WORDS[c.id]]).toEqual([c.id, 'string']);
    for (const id of [...Object.keys(WORDS), ...Object.keys(NOT_KEPT)]) expect(CATALOG.some((c) => c.id === id), id).toBe(true);
  });

  it('names Seoul\'s place APIs for a Seoul subject', () => {
    // Datasets are hidden (owner 12-21): said where an agent looks for data, and not while they are on.
    expect(capabilitiesFor('Seoul subway', 'data', false).data!.rows).toMatch(/Datasets.*switched off here/);
    expect(capabilitiesFor('Seoul subway', 'data', false, true).data!.rows).toMatch(/create_dataset/);
    const ids = capabilitiesFor('Seoul subway', undefined, false).data!.apis.map((x) => x.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids.some((id) => ['wikipedia-rest', 'nominatim', 'photon'].includes(id))).toBe(true);
  });

  it('names the eyes only where they are listed', async () => {
    expect((await call({ about: 'lake louise', kind: 'pictures' })).text).not.toMatch(/look_at_page|watch_video/);
    expect((await call({ about: 'lake louise', kind: 'pictures' }, true)).text).toMatch(/look_at_page[\s\S]*watch_video/);
  });

  it('says where recorded sound comes from, by kind sound, and in a line otherwise (2026-12-22: no Lounge page played a recording)', async () => {
    const { text } = await call({ about: 'a night city that plays music', kind: 'sound' });
    const a = JSON.parse(text) as ReturnType<typeof capabilitiesFor>;
    expect(a.sound).toEqual(JSON.parse(JSON.stringify(SOUNDS)));
    expect([a.data, a.pictures, a.rendering]).toEqual([undefined, undefined, undefined]);
    const line = capabilitiesFor('a night city that plays music', undefined, false).sound as string;
    expect(line).toMatch(/kind sound/);
    expect(line.length).toBeLessThan(500);
    // Every file it names is one publish_page takes by its address, as a kind of sound a page carries.
    const files = [...INSTRUMENTS.map((x) => x.sample), SOUNDS.places.sample, ...READY.storm.map((x) => x.url)];
    for (const u of files) {
      expect(new URL(u).href, u).toBe(u);
      expect(new URL(u).protocol).toBe('https:');
      expect(kindOf('a.' + u.split('.').pop()), u).toMatch(/^audio\/(mp4|mpeg)$/);
    }
    // What every answer says of craft leads to the recorded instrument, and so does the first recipe for sound.
    expect(CRAFT_LINE).toMatch(/recorded piano/); expect(SOUNDS.made_as_it_plays).toMatch(/sound-instrument/);
    // Each source says its licence; an instrument's note list is beside it, with # written as an address takes it.
    for (const x of [SOUNDS.instruments, SOUNDS.places, SOUNDS.scores, SOUNDS.search]) expect(x.license).not.toBe('');
    for (const x of INSTRUMENTS) expect(x.sfz, x.name).toMatch(/^https:[^#]+\.sfz$/);
  });

  it('says whose each recording it hands out is, as a page names it, and never tiffin where tiffin only keeps the file', async () => {
    const a = JSON.parse((await call({ about: 'a rainy night walk in Seoul', kind: 'sound' })).text) as { sound: { ready: typeof READY; instruments: { open_source: object } } }, { ready, instruments } = a.sound;
    const notice = readFileSync(new URL('../craft/NOTICE.md', import.meta.url), 'utf8').replace(/[*\n]+ */g, ' ').replace(/ +/g, ' ');
    // What is told is sent back as it stands: publish_page takes it, and Details name the library, not the address the file came from.
    const piano = ready.piano.open_source;
    expect(termsOf({ open_source: [piano] })).toEqual({ open_source: [piano] });
    expect(instruments.open_source).toEqual(piano);
    for (const x of [piano.name, piano.url, piano.license]) expect(notice, x).toContain(x);
    for (const x of ready.storm) {
      expect(termsOf({ provenance: { attribution: x.credit } }), x.name).toEqual({ provenance: { attribution: x.credit } });
      const [title, by] = x.credit.split(/ by |, /);
      for (const said of [title!, by!, `storm/${x.name}.m4a`]) expect(notice, x.name).toContain(said);
    }
    expect(ready.how).toMatch(/open_source.*attribution.*not their source/);
    // The recipe that plays the piano is read alone too, and says the same.
    const how = RECIPES.find((r) => r.id === 'sound-instrument')!.how.join(' ');
    for (const x of [piano.name, piano.url, piano.license]) expect(how, x).toContain(x);
    expect(how).toMatch(/open_source.*not their source/);
  });

  it('gives what plays a recording with where it is, in the one answer of kind sound (owner 12-26: what was gathered is for agents to use)', async () => {
    const a = JSON.parse((await call({ about: 'a rainy night walk in Seoul', kind: 'sound' })).text) as ReturnType<typeof capabilitiesFor>;
    const ids = (a.craft as { recipes: { id: string }[] }).recipes.map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining(['sound-instrument', 'sound-transport', 'sound-phrasing', 'sound-theory']));
    expect(ids).toEqual(RECIPES.filter((r) => r.category === 'sound').map((r) => r.id));
    // What it calls ready is in this repository, under the name it gives, and nothing kept there is left untold.
    const kept = (dir: string): string[] => readdirSync(new URL(`../craft/${dir}/`, import.meta.url)).sort();
    const at = 'https://cdn.jsdelivr.net/gh/tiffin-club/tiffin@main/app-shell/craft/';
    expect(READY.storm.map((x) => x.url.replace(at + 'storm/', '')).sort()).toEqual(kept('storm'));
    expect(READY.piano.pitches.map((p) => READY.piano.url.replace('<pitch>', String(p)).replace(at + 'piano/', '')).sort()).toEqual(kept('piano'));
    // A voice: words into a recording in the agent's own session, shown as words too, and said to be made.
    expect(SOUNDS.voice.how).toMatch(/kokoro-js.*generate.*\.m4a.*shows the words too.*made one/);
    expect(SOUNDS.voice.license).toBe('Apache-2.0');
    expect(capabilitiesFor('quakes', undefined, false).sound).toMatch(/rain, thunder and a grand piano.*voice.*recipes/);
  });

  it('says how what an agent makes in its own session goes up: a 3D model with its animation, and a film', () => {
    // Owner 12-21: what a session checked on staging (an animated GLB in three.js; a ManimGX film at the phone's ratio)
    // is told to every connected agent, not only to the plugin's skills.
    const made = capabilitiesFor('a robot that dances', '3d', false).rendering!.made!;
    expect(made.model_3d).toMatch(/GLTFLoader[\s\S]*AnimationMixer[\s\S]*Box3[\s\S]*fit again on resize/);
    expect(made.film).toMatch(/1080x1920[\s\S]*muted playsinline/);
    for (const ext of ([] as string[]).concat(made.model_3d.match(/\.(glb|gltf|bin|ktx2|hdr|wasm)\b/g)!, made.film.match(/\.(mp4|webm)\b/g)!)) expect(kindOf('x' + ext), ext).not.toBeNull();
    for (const addon of made.model_3d.match(/three\/addons\/([\w/]+\.js)/g)!) expect(THREE_ADDONS, addon).toContain(addon.replace('three/addons/', ''));
    expect(capabilitiesFor('quakes', 'motion', false).rendering!.made).toEqual(made);
  });
  it('names open tools as facts: each with a version, a licence and where it is, none it would refuse to play', () => {
    for (const l of LIBRARIES) {
      expect(granted(l.module), l.name).toBe(true);
      expect(l.module, l.name).toMatch(/@\d+\.\d+\.\d+\//);
      expect(l.license, l.name).not.toBe('');
    }
    for (const t of SESSION) {
      expect(t.repo, t.name).toMatch(/^https:\/\//);
      for (const k of ['version', 'license', 'get', 'needs', 'gives'] as const) expect(t[k], `${t.name} ${k}`).not.toBe('');
      // A file it gives is one a page may carry, or the line says how it goes up.
      for (const ext of t.gives.match(/\.(glb|gltf|hdr|mp4)\b/g) ?? []) expect(kindOf('x' + ext), `${t.name} ${ext}`).not.toBeNull();
    }
    // Rive's own files: a .riv is not a kind a page carries, .bin and .wasm are, and its line says so.
    expect([kindOf('a.riv'), kindOf('a.bin') !== null, kindOf('rive.wasm') !== null]).toEqual([null, true, true]);
    expect(LIBRARIES.find((l) => l.name === 'Rive')!.note).toMatch(/setWasmUrl.*\.bin/);
    // An effect exported as a module goes up as one of the page's own files, and its line says which three.js it met.
    const vfx = SESSION.find((t) => t.name === 'Eteru ThreeJS VFX')!;
    expect(kindOf('fx/swell.mjs')).not.toBeNull();
    expect(`${vfx.gives} ${vfx.get} ${vfx.note}`).toMatch(/\.mjs[\s\S]*threejs-module[\s\S]*three\.js tiffin serves/);
    // Licences that are not the usual are said.
    const say = JSON.stringify(OPEN_TOOLS);
    expect(say).toMatch(/not open source/);
    expect(say).toMatch(/GPL and LGPL parts/);
    expect(say).toMatch(/AGPL-3\.0/);
    // Owner 12-22: the open 3D generators he found go to every agent, each with what its licence allows of what it makes.
    const by = (n: string) => SESSION.find((t) => t.name === n)!;
    expect(by('ActionMeshV2').license).toMatch(/research only, its outputs too/);
    expect(by('Hunyuan3D 2.1').license).toMatch(/South Korea/);
    expect(by('ActionMeshV2').get).toMatch(/on_mode[\s\S]*on_own_files[\s\S]*on_animate/);
    for (const n of ['TRELLIS.2', 'TripoSG', 'Hunyuan3D 2.1', 'Stable Fast 3D', 'ActionMeshV2']) expect(by(n).needs, n).toMatch(/Hugging Face token/);
    expect(by('Blender').ran).toBe(true);
    // A splat renderer, and the splat files it reads go up as the page's own.
    expect(LIBRARIES.find((l) => l.name === 'GaussianSplats3D')!.note).toMatch(/three\.js tiffin serves[\s\S]*sharedMemoryForWorkers: false[\s\S]*SceneFormat/);
    const splats = capabilitiesFor('a room', '3d', false).rendering!.made!.splats;
    for (const ext of splats.match(/\.(ply|spz|splat)\b/g)!) expect(kindOf('x' + ext), ext).not.toBeNull();
  });

  it('starts a person in 3D from four repositories, each with its licence, as a start and not a rule (owner 12-23)', () => {
    const four = ['Handcraft', 'Mesh2Hair', 'charbaby', 'Humanoit'];
    for (const n of four) {
      expect(SESSION.find((t) => t.name === n)!.repo, n).toMatch(/^https:\/\/github\.com\//);
      expect(OPEN_TOOLS.characters, n).toContain(n);
      expect(capabilitiesFor('a card game', undefined, false).rendering!.people_in_3d, n).toContain(n);
    }
    expect(OPEN_TOOLS.characters).toMatch(/starting point, not a rule/);
    expect(SESSION.find((t) => t.name === 'Humanoit')!.license).toMatch(/character models.*not in that grant/);
    expect(SESSION.find((t) => t.name === 'charbaby')!.ran).toBe(false);
  });

  it('names the looks and effects a person may ask by, and where to look by kind of place, naming no service (owner 12-24)', async () => {
    const a = JSON.parse((await call({ about: 'design: a launch page' })).text) as ReturnType<typeof capabilitiesFor>;
    expect(a.design).toEqual(JSON.parse(JSON.stringify(DESIGN)));
    expect([a.data, a.pictures, a.rendering]).toEqual([undefined, undefined, undefined]);
    expect(capabilitiesFor('a launch page', 'motion', false).design).toEqual(DESIGN);
    expect(capabilitiesFor('a chair', '3d', false).design).toBeUndefined();
    // Ten effects and, beside them, the looks; none twice.
    expect(EFFECTS).toHaveLength(10);
    const names = [...EFFECTS, ...LOOKS].map((x) => x.name);
    expect(new Set(names).size).toBe(names.length);
    const line = capabilitiesFor('a launch page', undefined, false).design as string;
    for (const e of EFFECTS) expect(line).toContain(e.name);
    expect(line).toContain('"design:');
    expect(line.length).toBeLessThan(500);
    // Names to choose from, never a rule; a commercial service is told by its kind and not by name.
    const say = JSON.stringify(DESIGN) + line;
    expect(say).not.toMatch(/\b(must|never|always)\b/i);
    expect(say).not.toMatch(/https?:|webzibition|supahero|gdweb|refero|awwwards|cosmos|figma|canva|framer|notion/i);
  });

  it('names agent skills and two more 3D sources, each with its licence and limits, none as run here (owner 12-24)', () => {
    for (const t of SKILLS) {
      expect(t.repo, t.name).toMatch(/^https:\/\/github\.com\//);
      for (const k of ['version', 'license', 'get', 'needs', 'gives'] as const) expect(t[k], `${t.name} ${k}`).not.toBe('');
      expect(t.ran, t.name).toBe(false);
    }
    expect(SKILLS.map((t) => t.name)).toEqual(['Emil Kowalski skills', 'Motion AI Kit', 'motiscope', 'Pixel Worlds', 'sprite-gen']);
    expect(OPEN_TOOLS.skills.list).toBe(SKILLS);
    expect(OPEN_TOOLS.skills.how).toMatch(/read it before you add it/);
    const by = (n: string) => [...SESSION, ...SKILLS].find((t) => t.name === n)!;
    expect(by('GNM').license).toBe('Apache-2.0');
    expect(by('GNM').note).toMatch(/preview[\s\S]*no clothes or hair/);
    expect(by('anime-train').license).toMatch(/CC BY 4\.0[\s\S]*films are under neither/);
    expect(by('Motion AI Kit').license).toMatch(/paid/);
    expect(by('sprite-gen').note).toMatch(/billed per call[\s\S]*credits/);
    expect(by('Pixel Worlds').note).toMatch(/three\/webgpu[\s\S]*bundle/);
  });

  it('gives the open tools whole to a kind that makes, and in a line otherwise', () => {
    expect(capabilitiesFor('a moon', 'motion', false).rendering!.open_tools).toEqual(OPEN_TOOLS);
    expect(capabilitiesFor('a moon', '3d', false).rendering!.open_tools).toEqual(OPEN_TOOLS);
    const line = capabilitiesFor('a moon', undefined, false).rendering!.open_tools as string;
    expect(line).toMatch(/kind motion or 3d.*GSAP.*Playwright/);
    expect(line.length).toBeLessThan(500);
  });

  it('names the movements a scroll can drive, to choose two or three from (owner 12-23: "a scroll effect" only slides up)', async () => {
    const eight = ['zoom out', 'scroll snap', 'stacking cards', 'text fill', 'reading progress bar', 'background colour change', 'video scrub', 'image expand'];
    expect(SCROLL_MOVES.map((m) => m.name)).toEqual(eight);
    const whole = JSON.parse((await call({ about: 'motion: a mountain railway' })).text) as ReturnType<typeof capabilitiesFor>;
    expect(whole.rendering!.scroll).toEqual(JSON.parse(JSON.stringify(SCROLL)));
    // Every name is in the plain answer too: the make-page skill asks with no kind.
    const line = capabilitiesFor('a mountain railway', undefined, false).rendering!.scroll as string;
    for (const n of eight) expect(line).toContain(n);
    expect(line).toMatch(/[Tt]wo or three/);
    expect(line).toContain('"motion:');
    expect(line.length).toBeLessThan(500);
    expect(capabilitiesFor('a chair', '3d', false).rendering!.scroll).toBeUndefined();
    // Names to choose from, never a rule on how a page is made (owner 12-21), and none of it in the frame.
    expect(JSON.stringify(SCROLL) + line).not.toMatch(/\b(must|never|always)\b/i);
    expect(SCROLL.how).toMatch(/any other movement, or none, is as welcome/);
    expect(JSON.stringify(capabilitiesFor('a railway', 'frame', false).frame)).not.toMatch(/stacking cards|video scrub/);
    // What it says of tiffin holds: the box that scrolls is what the check asks for, and the library plays here.
    expect(SCROLL.on_tiffin.box).toMatch(/one box inside it.*not the document/);
    // The short forms were tried and stood still in this layout, in both engines.
    expect(SCROLL.on_tiffin.css).toMatch(/scroll-timeline on the box, view-timeline on a scene, and timeline-scope[\s\S]*they stood still/);
    for (const u of SCROLL.on_tiffin.libraries.match(/https:[^\s,)]+/g)!) expect(granted(u), u).toBe(true);
  });

  it('names the movements a change in data can drive (owner 12-23: an agent playing shares by the quarter found none)', async () => {
    const whole = JSON.parse((await call({ about: 'motion: chip market share by quarter' })).text) as ReturnType<typeof capabilitiesFor>;
    expect(whole.rendering!.change).toEqual(JSON.parse(JSON.stringify(CHANGE)));
    const line = capabilitiesFor('chip market share by quarter', undefined, false).rendering!.change as string;
    for (const m of CHANGE_MOVES) expect(line).toContain(m.name);
    expect(line.length).toBeLessThan(500);
    expect(capabilitiesFor('a chair', '3d', false).rendering!.change).toBeUndefined();
    // Names to choose from, never a rule on how a page is made (owner 12-21).
    expect(JSON.stringify(CHANGE) + line).not.toMatch(/\b(must|never|always)\b/i);
    expect(CHANGE.how).toMatch(/any other movement, or none, is as welcome/);
    // Whose a drag is, as the bridge decides it (axis: claimed ? ... along ? turns : "keep"): the turning way is the app's while browsing.
    expect(CHANGE_MOVES.find((m) => m.name === 'time scrub')!.on_tiffin).toMatch(/opened whole[\s\S]*every drag[\s\S]*While people browse, the way the app turns is the app's/);
    expect(readFileSync(new URL('../src/play/bridge.client.js', import.meta.url), 'utf8')).toMatch(/if \(inside\(\)\) \{[\s\S]*?axis = claimed \? \(scrolls \|\| settling \? "no" : along \? turns : "keep"\)/);
    // The clock it points at is the one the bridge listens for, told in the frame.
    const clock = CHANGE_MOVES.find((m) => m.name === 'timeline play')!.on_tiffin!;
    for (const w of ['tiffinTime', 'tiffinhold', 'tiffinresume', 'tiffinseek']) { expect(clock).toContain(w); expect(FRAME.in_the_page.clock).toContain(w); }
  });

  it('says where a subject\'s facts are read, before what a page can load (owner 12-22: the informative editorial had gone)', () => {
    for (const subject of ['history of the Suez canal', 'zzqx florp']) {
      const a = capabilitiesFor(subject, undefined, false);
      expect(Object.keys(a).slice(0, 2)).toEqual(['subject', 'reading']);
      expect(a.reading!.apis.map((x) => x.id)).toEqual(READING);
    }
    // Each one searches any subject, needs no key, and is the catalog's own.
    for (const id of READING) expect(OFFERED.some((c) => c.id === id), id).toBe(true);
    expect(capabilitiesFor('quakes', 'reading', false).rendering).toBeUndefined();
    expect(capabilitiesFor('quakes', '3d', false).reading).toBeUndefined();
    expect(capabilitiesFor('quakes', 'reading', false).reading!.how).not.toMatch(/watch_video/);
    expect(capabilitiesFor('quakes', 'reading', true).reading!.how).toMatch(/watch_video/);
  });

  it('says how a film they bring goes up, and how it is made again to be touched', () => {
    expect(capabilitiesFor('a trailer', 'motion', false).rendering!.film_brought).toMatch(/goes up as it is[\s\S]*one a second[\s\S]*stays film[\s\S]*made_from/);
    const line = capabilitiesFor('a trailer', undefined, false).rendering!.film_brought;
    expect(line).toMatch(/kind motion/);
    expect(line.length).toBeLessThan(500);
  });

  it('a kind narrows the answer to it', () => {
    const a = capabilitiesFor('a spinning globe', '3d', false);
    expect(a.data).toBeUndefined();
    expect(a.pictures).toBeUndefined();
    expect(a.rendering!.three.addons.length).toBeGreaterThan(0);
    expect(capabilitiesFor('quakes', 'data', false).rendering).toBeUndefined();
  });
});
