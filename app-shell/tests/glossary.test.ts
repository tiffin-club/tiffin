import { describe, expect, it } from 'vitest';
import { capabilitiesFor, KINDS } from '../src/connector/capabilities.js';
import { GLOSSARY, GLOSSARY_CATEGORIES, GLOSSARY_LINE, GLOSSARY_TERMS, glossaryFor } from '../src/connector/glossary.js';
import { modelGuide } from '../src/connector/guide.js';
import { mcp } from '../src/connector/mcp.js';
import { openText } from '../src/connector/open.js';
import { skillText } from '../src/connector/skill.js';
import { d1 } from './d1.js';

/*
 * The multi-domain expert craft glossary (2026-12-28, find_capabilities kind glossary; widened 2026-12-29): an
 * optional vocabulary across every major creation domain — 3D/WebGL and post-processing, product UI and editorial,
 * kinetic web and AI motion, sound and micro-acoustics, interactive 2D/SVG/data craft, game feel, robotics and
 * mechatronics, architecture and spatial craft, physics/nature/weather, music theory and synthesis, racing and
 * ray-traced realism, cinema and virtual production, luxury and fashion lookbook, culinary craft, finance and quant,
 * science and medical visualization — on the on-demand path so no tool-list, initialize or /llms.txt budget grows with it.
 * It keeps the twelve core terms the owner named, verbatim, beside the wider list. Nothing of it is a rule: pick what
 * serves the subject, never all of it on every page.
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

const NEW_DOMAINS: Record<string, readonly string[]> = {
  'Product UI & Editorial Craft': ['Optical sizing & negative tracking', 'Tabular figures', 'Baseline grid & vertical rhythm', 'Editorial asymmetry & negative space', 'Hairline specular edge', 'Saturated backdrop blur', 'Dual-layer ambient + key shadow', 'Subtle surface grain', 'Squircle', 'Contextual gradient scrim', 'Zero layout shift'],
  'Kinetic Web & AI Motion Sites': ['Scrubbed timeline', 'Kinetic variable typography', 'GLSL fragment shader', 'Cinematic camera choreography', 'Clip-path mask reveal', 'Audio-reactive analyser sync', 'Magnetic pointer & 3D tilt parallax', 'Velocity-driven motion trails', 'Critically damped spring physics', 'Shared element transition', 'Staggered choreography', 'Interruptible gesture velocity'],
  'Sound Design & Micro-Acoustics': ['Micro-acoustic sync', 'Harmonic chord progression', 'ADSR envelope shaping', 'Low-pass / band-pass filter sweep', 'Spatial panning & stereo width', 'Dynamic ducking'],
  'Interactive 2D, SVG & Data Craft': ['Morphing SVG path', 'Bespoke micro-sparkline & small multiples', 'Voronoi / Delaunay / force-directed layout', 'Halftone / risograph dither aesthetic', 'Editorial callout & comparative density'],
  'Game Feel & Toyetic Juice': ['Hit-stop', 'Squash & stretch', 'Anticipation & follow-through', 'Coyote time & input buffering', 'Screen-space recoil', 'Tactile drag-snap & magnetic detent'],
  'Robotics & Mechatronics': ['Inverse Kinematics', 'Degrees of Freedom', 'Gait Cycle & Zero Moment Point', 'PID Control', 'Model Predictive Control', 'Compliance & Impedance Control', 'SLAM', 'LiDAR Point Cloud & Voxel Grid', 'Sensor Fusion', 'Joint Torque & Backlash', 'End-Effector & Gripper Force', 'Sim-to-Real / Domain Randomization'],
  'Architecture & Spatial Craft': ['Sectional cutaway', 'Axonometric / Isometric projection', 'Daylight & sun-path study', 'Material tectonics', 'Circulation & sightline'],
  'Physics, Nature & Weather': ['Fluid / Curl-noise advection', 'Cloth & soft-body verlet physics', 'Orbital mechanics & Keplerian paths', 'Atmospheric Rayleigh scattering', 'Procedural terrain erosion'],
  'Music Theory & Synthesis': ['Polyphonic voice allocation', 'FM / Granular synthesis', 'Polyrhythm & Euclidean rhythm', 'Spectral visualizer / FFT bins', 'Reverb impulse response'],
  'Racing, Vehicles & Ray-Traced Realism': ['Clearcoat PBR', 'Real-time ray tracing (SSR + GI)', 'Wet asphalt puddle mask', 'Canopy god rays (volumetric)', '4-wheel suspension (squat · dive · roll)', 'Ackermann steering & counter-steer', 'Tire slip angle & grip curve', 'Speed-dependent downforce', 'Dynamic FOV kick', 'Spring-damped chase cam + look-ahead', 'Wheel spin & radial motion blur', 'Kerb & road rumble shake', 'Water spray & tire smoke particles', 'Brake rotor glow & exhaust backfire', 'Instanced foliage wind shader', 'RPM-linked engine pitch & Doppler'],
  'Cinema & Virtual Production': ['Anamorphic lens flare & oval bokeh', 'Rack focus / pull focus', 'Dutch tilt & dolly zoom (Vertigo effect)', '3-point + motivated practical lighting', 'Storyboard beat & match-cut transition', 'J-cut & L-cut sound lead'],
  'Luxury, Fashion & Editorial Lookbook': ['Fabric weave & sheen (sheenColor, sheenRoughness)', 'Lookbook grid & Swiss typographic hierarchy', 'Tactile paper stock & deckled/foil accent', 'Macro product turntable with softbox rim', 'Couture drape & gravity fold', 'Embossed monogram & deboss stamp'],
  'Culinary, Hospitality & Tactile Craft': ['Steam / aroma curl-noise plume', 'Specular glaze & condensation droplets', 'Warm candlelight flicker (2200K–2700K)', 'Menu tasting-course pacing', 'Viscous pour & sauce ribbon', 'Knife-cut & plated composition'],
  'Finance, Quant & Systems Diagrams': ['Waterfall & Sankey flow conservation', 'Candlestick / order-book depth heatmap', 'Scenario sensitivity matrix (2×2 / 5-axis)', 'Clean tabular delta & monospace tick alignment', 'Monte Carlo fan chart & confidence band', 'Efficient frontier & drawdown path'],
  'Science, Bio & Medical Visualization': ['Cellular / lipid membrane fresnel translucency', 'Molecular ball-and-stick / ribbon instancing', 'Cross-section clipping plane (clippingPlanes)', 'Phase-space / vector field streamlines', 'Pathway network & signalling cascade', 'Kaplan–Meier & dose–response curves'],
  'Art direction & restraint': ['Mid-tone base & tonal headroom', 'Big–medium–small hierarchy & rest area', 'Lead vs. ground chromatic hierarchy', 'Tinted shadows & bounded bounce light', 'One-prop variation & instanced reuse'],
  'Spatial guidance & affordance': ['Lighting contrast over UI arrows', 'Environmental leading lines & funneling', 'Visual affordance & color separation', 'Blocking affordance & plausible barriers', 'Readable landmarks & occluded reveal'],
};

const ART = 'Art direction & restraint', GUIDANCE = 'Spatial guidance & affordance';

describe('the multi-domain craft glossary: its content', () => {
  it('keeps the five visual groups, fifteen domains, art direction and spatial guidance: 161 terms in 22 groups', () => {
    expect(GLOSSARY_CATEGORIES.map((c) => c.name)).toEqual([
      'Surface & tactile detail', 'Lighting & atmosphere', 'Water, glass & reflections', 'Motion, particles & camera', 'Post-processing & color',
      'Product UI & Editorial Craft', 'Kinetic Web & AI Motion Sites', 'Sound Design & Micro-Acoustics', 'Interactive 2D, SVG & Data Craft', 'Game Feel & Toyetic Juice',
      'Robotics & Mechatronics', 'Architecture & Spatial Craft', 'Physics, Nature & Weather', 'Music Theory & Synthesis',
      'Racing, Vehicles & Ray-Traced Realism', 'Cinema & Virtual Production', 'Luxury, Fashion & Editorial Lookbook', 'Culinary, Hospitality & Tactile Craft',
      'Finance, Quant & Systems Diagrams', 'Science, Bio & Medical Visualization',
      ART, GUIDANCE,
    ]);
    expect(GLOSSARY_TERMS.length).toBe(161);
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

  it('covers the expert terms of the new domains: UI, motion, sound, 2D/data, game feel, robotics, architecture, physics/weather, music theory, racing, cinema, luxury, culinary, finance and science', () => {
    for (const [name, terms] of Object.entries(NEW_DOMAINS)) {
      const category = GLOSSARY_CATEGORIES.find((c) => c.name === name)!;
      expect(category.terms.length, name).toBe(terms.length);
      for (const term of terms) expect(category.terms.some((t) => t.term.startsWith(term)), `${name}: ${term}`).toBe(true);
    }
    const cues = GLOSSARY_CATEGORIES.filter((c) => c.name in NEW_DOMAINS).flatMap((c) => c.terms).map((t) => t.cue).join(' ');
    for (const cue of ['font-optical-sizing', 'backdrop-filter', 'feTurbulence', 'font-variation-settings', 'clip-path', 'AnalyserNode', 'BiquadFilterNode', 'StereoPannerNode', 'stroke-dashoffset', 'd3-delaunay', 'prefers-reduced-motion', 'lastGroundedTime', 'Jacobian', 'OrthographicCamera', 'DirectionalLight', 'simplex noise', 'Verlet integration', 'Kepler', 'OscillatorNode', 'ConvolverNode', 'Bjorklund', 'getByteFrequencyData', 'clearcoat', 'Pacejka', 'GodRays', 'BokehPass', 'RectAreaLight', 'CatmullRomCurve3', 'curl-noise', 'tabular-nums', 'clippingPlanes', 'InstancedMesh', 'Hill fit']) expect(cues, cue).toContain(cue);
    expect(cues).not.toMatch(/https?:\/\//);
  });

  it('says art direction and spatial guidance as what to see and how to judge it, with no number to hit', () => {
    for (const t of GLOSSARY_CATEGORIES.filter((c) => c.name === ART || c.name === GUIDANCE).flatMap((c) => c.terms)) {
      expect(`${t.shows} ${t.cue}`.replaceAll('#000', ''), t.term).not.toMatch(/\d+(?:\.\d+)?\s*(?:%|px|ms|MB|fps|°)|\b0?\.\d/);
      expect(`${t.shows} ${t.cue}`, t.term).not.toMatch(/\b(?:must|always)\b/i);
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
    expect(GLOSSARY.how).toMatch(/domains a page can be made in/);
    expect(GLOSSARY.how).toMatch(/two or three.*not all of them on every page/);
    expect(GLOSSARY.how).toMatch(/do not force an unrelated domain/);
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

describe('the multi-domain craft glossary: narrowing by domain', () => {
  it('returns only the matching groups for about "glossary: audio", "glossary: ui" or "glossary: motion"', async () => {
    const narrowed = async (about: string) => (await ask({ about })).glossary as unknown as { categories: readonly { name: string }[]; narrowed_to?: readonly string[]; how: string; budget: string };
    const audio = await narrowed('glossary: audio');
    expect(audio.categories.map((c) => c.name)).toEqual(['Sound Design & Micro-Acoustics']);
    expect(audio.narrowed_to).toEqual(['Sound Design & Micro-Acoustics']);
    expect(audio.how).toBe(GLOSSARY.how);
    expect(audio.budget).toBe(GLOSSARY.budget);
    expect(audio.categories.flatMap((c) => c.name)).not.toContain('Product UI & Editorial Craft');
    const ui = await narrowed('glossary: ui');
    expect(ui.categories.map((c) => c.name)).toEqual(['Product UI & Editorial Craft']);
    expect(ui.narrowed_to).toEqual(['Product UI & Editorial Craft']);
    const motion = await narrowed('glossary: motion');
    expect(motion.categories.map((c) => c.name)).toEqual(['Motion, particles & camera', 'Kinetic Web & AI Motion Sites']);
    expect(motion.narrowed_to).toEqual(['Motion, particles & camera', 'Kinetic Web & AI Motion Sites']);
    const game = await narrowed('glossary: game');
    expect(game.categories.map((c) => c.name)).toEqual(['Game Feel & Toyetic Juice']);
    const data = await narrowed('glossary: data');
    expect(data.categories.map((c) => c.name)).toEqual(['Interactive 2D, SVG & Data Craft']);
    const robotics = await narrowed('glossary: robotics');
    expect(robotics.categories.map((c) => c.name)).toEqual(['Robotics & Mechatronics']);
    expect(robotics.narrowed_to).toEqual(['Robotics & Mechatronics']);
    const roboticsArm = await narrowed('glossary: robot arm');
    expect(roboticsArm.categories.map((c) => c.name)).toEqual(['Robotics & Mechatronics']);
    const architecture = await narrowed('glossary: architecture');
    expect(architecture.categories.map((c) => c.name)).toEqual(['Architecture & Spatial Craft']);
    const weather = await narrowed('glossary: weather');
    expect(weather.categories.map((c) => c.name)).toEqual(['Physics, Nature & Weather']);
    const physics = await narrowed('glossary: physics');
    expect(physics.categories.map((c) => c.name)).toEqual(['Physics, Nature & Weather']);
    const music = await narrowed('glossary: music');
    expect(music.categories.map((c) => c.name)).toEqual(['Sound Design & Micro-Acoustics', 'Music Theory & Synthesis']);
    const synth = await narrowed('glossary: synth');
    expect(synth.categories.map((c) => c.name)).toEqual(['Music Theory & Synthesis']);
    const racing = await narrowed('glossary: racing');
    expect(racing.categories.map((c) => c.name)).toEqual(['Racing, Vehicles & Ray-Traced Realism']);
    expect(racing.narrowed_to).toEqual(['Racing, Vehicles & Ray-Traced Realism']);
    for (const word of ['car', 'porsche', 'raytrace']) expect((await narrowed(`glossary: ${word}`)).categories.map((c) => c.name), word).toEqual(['Racing, Vehicles & Ray-Traced Realism']);
    const cinema = await narrowed('glossary: cinema');
    expect(cinema.categories.map((c) => c.name)).toEqual(['Cinema & Virtual Production']);
    expect((await narrowed('glossary: film')).categories.map((c) => c.name)).toEqual(['Cinema & Virtual Production']);
    const fashion = await narrowed('glossary: fashion');
    expect(fashion.categories.map((c) => c.name)).toEqual(['Luxury, Fashion & Editorial Lookbook']);
    expect((await narrowed('glossary: luxury')).categories.map((c) => c.name)).toEqual(['Luxury, Fashion & Editorial Lookbook']);
    const food = await narrowed('glossary: food');
    expect(food.categories.map((c) => c.name)).toEqual(['Culinary, Hospitality & Tactile Craft']);
    expect((await narrowed('glossary: culinary')).categories.map((c) => c.name)).toEqual(['Culinary, Hospitality & Tactile Craft']);
    const finance = await narrowed('glossary: finance');
    expect(finance.categories.map((c) => c.name)).toEqual(['Finance, Quant & Systems Diagrams']);
    expect((await narrowed('glossary: quant')).categories.map((c) => c.name)).toEqual(['Finance, Quant & Systems Diagrams']);
    const bio = await narrowed('glossary: bio');
    expect(bio.categories.map((c) => c.name)).toEqual(['Science, Bio & Medical Visualization']);
    for (const word of ['science', 'medical']) expect((await narrowed(`glossary: ${word}`)).categories.map((c) => c.name), word).toEqual(['Science, Bio & Medical Visualization']);
  });

  it('narrows by kind glossary with a domain word, and returns the whole glossary for a subject or an unknown word', async () => {
    expect(glossaryFor('audio')).toEqual((await ask({ about: 'glossary: audio' })).glossary);
    expect(glossaryFor('game')).toMatchObject({ narrowed_to: ['Game Feel & Toyetic Juice'] });
    expect(glossaryFor('kinetic')).toMatchObject({ narrowed_to: ['Kinetic Web & AI Motion Sites'] });
    expect(glossaryFor('robotics')).toMatchObject({ narrowed_to: ['Robotics & Mechatronics'] });
    expect(glossaryFor('architecture')).toMatchObject({ narrowed_to: ['Architecture & Spatial Craft'] });
    expect(glossaryFor('weather')).toMatchObject({ narrowed_to: ['Physics, Nature & Weather'] });
    expect(glossaryFor('synth')).toMatchObject({ narrowed_to: ['Music Theory & Synthesis'] });
    expect(glossaryFor('racing')).toMatchObject({ narrowed_to: ['Racing, Vehicles & Ray-Traced Realism'] });
    expect(glossaryFor('cinema')).toMatchObject({ narrowed_to: ['Cinema & Virtual Production'] });
    expect(glossaryFor('luxury')).toMatchObject({ narrowed_to: ['Luxury, Fashion & Editorial Lookbook'] });
    expect(glossaryFor('culinary')).toMatchObject({ narrowed_to: ['Culinary, Hospitality & Tactile Craft'] });
    expect(glossaryFor('finance')).toMatchObject({ narrowed_to: ['Finance, Quant & Systems Diagrams'] });
    expect(glossaryFor('science')).toMatchObject({ narrowed_to: ['Science, Bio & Medical Visualization'] });
    expect((await ask({ about: 'glossary: robotics' })).glossary).toMatchObject({ narrowed_to: ['Robotics & Mechatronics'] });
    expect((await ask({ about: 'game', kind: 'glossary' })).glossary).toMatchObject({ narrowed_to: ['Game Feel & Toyetic Juice'] });
    expect(glossaryFor('a tide pool at dusk')).toBe(GLOSSARY);
    expect(glossaryFor('all')).toBe(GLOSSARY);
    expect((await ask({ about: 'all', kind: 'glossary' })).glossary).toEqual(JSON.parse(JSON.stringify(GLOSSARY)));
    expect((await ask({ about: 'glossary: a tide pool at dusk' })).glossary).toEqual(JSON.parse(JSON.stringify(GLOSSARY)));
  });
});

describe('art direction and spatial guidance: asked by name, never by a word in passing', () => {
  const to = (about: string): readonly string[] | undefined => glossaryFor(about).narrowed_to;
  it('answers about "glossary: art", "direction", "spatial" and "level" with the groups that hold them', async () => {
    for (const about of ['art', 'direction', 'art direction', 'art direction for a quiet library']) expect(to(about), about).toEqual([ART, GUIDANCE]);
    for (const about of ['restraint', 'retouching', 'AI look', 'value structure']) expect(to(about), about).toEqual([ART]);
    for (const about of ['level', 'level design', 'affordance', 'leading lines', 'landmarks']) expect(to(about), about).toEqual([GUIDANCE]);
    // "spatial" keeps the architecture it always gave, beside the new group.
    expect(to('spatial')).toEqual(['Architecture & Spatial Craft', GUIDANCE]);
    for (const about of ['glossary: art', 'glossary: direction', 'glossary: spatial', 'glossary: level']) expect((await ask({ about })).glossary, about).toEqual(JSON.parse(JSON.stringify(glossaryFor(about.slice(10)))));
  });
  it('gives the whole glossary for a subject that only happens to say one of those words', () => {
    for (const about of ['a pixel art museum at night', 'how a level crossing works', 'which direction swallows turn in autumn', 'the look of old ferries', 'a composition for left hand', 'landmarks of Lisbon', 'guidance for new parents', 'a family tree hierarchy']) expect(glossaryFor(about), about).toBe(GLOSSARY);
  });
  it('narrows every subject it narrowed before to the same groups', () => {
    expect(to('spatial craft')).toEqual(['Architecture & Spatial Craft']);
    expect(to('a spatial study of a house')).toEqual(['Architecture & Spatial Craft']);
    expect(to('lighting')).toEqual(['Lighting & atmosphere']);
  });
});

describe('the multi-domain craft glossary: where an agent reads it', () => {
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
    expect(GLOSSARY_LINE).toMatch(/product UI/);
    expect(GLOSSARY_LINE).toMatch(/glossary: audio/);
    expect(GLOSSARY_LINE).toContain('161 terms/22 groups');
    for (const d of ['robotics', 'architecture', 'physics/weather', 'music', 'racing', 'cinema', 'luxury', 'culinary', 'finance', 'science']) expect(GLOSSARY_LINE, d).toContain(d);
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
    for (const text of [fc.description, fc.inputSchema.properties.kind!.description!]) {
      for (const w of ['product UI', 'kinetic', 'sound', '2D/SVG/data', 'game feel', 'robotics', 'architecture', 'physics', 'music', 'racing', 'cinema', 'luxury', 'culinary', 'finance', 'science', 'art direction', 'spatial guidance', 'glossary: audio', 'glossary: robotics']) expect(text, w).toContain(w);
    }
    expect(fc.description).toContain('149 more across 22 groups');
    expect(fc.inputSchema.properties.kind).toMatchObject({ type: 'string', maxLength: 20 });
    expect(fc.inputSchema.properties.kind!.enum).toBeUndefined();
    expect(fc.description.length).toBeLessThan(4096);
    expect(fc.inputSchema.properties.kind!.description!.length).toBeLessThan(4096);
  });

  it('is pointed at by /mcp/skill, /llms.txt and get_model_guide, each within its line and size budget', async () => {
    const skill = skillText(ORIGIN), spec = openText(ORIGIN), guide = modelGuide('a-model-5');
    expect(skill).toContain('find_capabilities({kind: "glossary"})');
    expect(skill).toContain('optional visual vocabulary');
    expect(skill).toContain('robotics, architecture, physics/weather, music');
    expect(skill).toContain('glossary: audio|ui|motion|robotics');
    expect(skill).toContain('racing, cinema, luxury, culinary, finance, science');
    expect(skill).toContain('161 terms/22 groups');
    for (const line of skill.split('\n')) expect(line.length).toBeLessThan(320);
    expect(spec).toMatch(/design \| glossary \|/);
    expect(spec.length).toBeLessThan(13500);
    expect(guide.glossary).toBe(GLOSSARY_LINE);
    expect(guide.said).toContain(GLOSSARY_LINE);
  });
});
