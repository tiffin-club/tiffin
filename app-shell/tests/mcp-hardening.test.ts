import { describe, expect, it } from 'vitest';
import { BRAND_KIT, BRAND_KIT_EXAMPLE, BRAND_KIT_SCHEMA, REMIX_POLICY_SCHEMA, brandKitErrors } from '../src/connector/brand.js';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { modelGuide } from '../src/connector/guide.js';
import { TRANSLATION_FACT } from '../src/tongue/which.js';
import { GATHER_CRAFT_PUBLISH, SPIN_OFF_SWAP, VIRAL_PACING, VIRAL_RULES, VIRAL_RULES_BRIEF } from '../src/connector/directives.js';
import { skillText } from '../src/connector/skill.js';
import { openText } from '../src/connector/open.js';
import { pacingOf } from '../src/make/slop.js';
import { twinWorld } from './twin-world.js';
import { floorPage } from './floor.js';

/*
 * The MCP hardening of 2026-12-27, held in one place: the Brand Kit and remix policy as typed schema, get_model_guide,
 * the Viral Pacing & Retention Rules (anonymous) in /mcp/skill, /llms.txt and the guide, the pacing checks on the page
 * as sent, the card's Everyone / Change / Spin-off / To the Lounge, and the words the connector no longer says.
 */
const AT = 'https://staging.tiffin.club';

describe('Brand Kit and remix policy as a typed contract', () => {
  it('kind brand gives the schema, the remix policy schema and one anonymous example', () => {
    const brand = capabilitiesFor('winter boots', 'brand', false).brand as typeof BRAND_KIT;
    expect(brand).toEqual(JSON.parse(JSON.stringify(BRAND_KIT)));
    expect(brand.schema).toBe(BRAND_KIT_SCHEMA);
    expect(Object.keys(BRAND_KIT_SCHEMA.properties)).toEqual(['brand_kit_id', 'brand_name', 'visual', 'assets', 'voice', 'remix_policy']);
    expect(Object.keys(BRAND_KIT_SCHEMA.properties.visual.properties)).toEqual(['logo_url', 'palette', 'fonts', 'must_not_appear']);
    expect(Object.keys(REMIX_POLICY_SCHEMA.properties)).toEqual(['allow_spinoff', 'locked_elements', 'remixable_elements']);
    expect(BRAND_KIT.limits.glb_mb).toBe(2);
    expect(brandKitErrors(BRAND_KIT_EXAMPLE)).toEqual([]);
    expect(BRAND_KIT_EXAMPLE.brand_name).toBe('Example Brand');
    expect(BRAND_KIT_EXAMPLE.remix_policy.locked_elements.length).toBeGreaterThan(0);
    expect(BRAND_KIT_EXAMPLE.remix_policy.remixable_elements.length).toBeGreaterThan(0);
  });

  it('refuses a brand kit that breaks its contract: a palette that is not #rrggbb, a GLB over 2 MB, no remix policy', () => {
    const bad = (patch: Record<string, unknown>): string => brandKitErrors({ ...BRAND_KIT_EXAMPLE, ...patch }).join(' ');
    expect(bad({ visual: { ...BRAND_KIT_EXAMPLE.visual, palette: ['red'] } })).toMatch(/palette/);
    expect(bad({ assets: [{ type: 'glb', label: 'boot', url: 'https://example.com/boot.glb', max_mb: 3 }] })).toMatch(/2 MB at most/);
    expect(bad({ assets: [{ type: 'glb', label: 'boot', url: 'http://example.com/boot.glb' }] })).toMatch(/https/);
    expect(bad({ remix_policy: undefined })).toMatch(/remix_policy/);
    expect(bad({ voice: { provider: 'made-up', voice_id: 'v', tone: 't' } })).toMatch(/voice/);
    expect(brandKitErrors(null)).toEqual(['brand_kit is an object: BRAND_KIT_SCHEMA (find_capabilities kind brand)']);
  });

  it('publish_page judges a brand_kit against the schema: a bad one is refused and nothing is published, a good one goes up', async () => {
    const w = await twinWorld();
    const bad = await w.tool('staging', 'publish_page', { subject: 'Boots', title: 'Winter boots', html: floorPage('<p>boots</p>'), brand_kit: { ...BRAND_KIT_EXAMPLE, visual: { ...BRAND_KIT_EXAMPLE.visual, palette: ['red'] } } });
    expect(bad.error).toBe(true);
    expect(bad.text).toMatch(/brand_kit is not valid: .*palette/);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    const good = await w.tool('staging', 'publish_page', { subject: 'Boots', title: 'Winter boots', html: floorPage('<p>boots</p>'), brand_kit: BRAND_KIT_EXAMPLE });
    expect(good.error, good.text).toBe(false);
  });
});

describe('get_model_guide and kind guide', () => {
  it('give the model guide: concept, the Viral Pacing & Retention Rules, free audio, the Brand Kit, both recipes, Liquid Glass', async () => {
    const g = modelGuide('a-model-5');
    expect(g.model).toBe('a-model-5');
    expect(g.viral_rules).toEqual(VIRAL_RULES);
    expect(g.brand_kit.schema).toBe(BRAND_KIT_SCHEMA);
    expect(g.recipes.map((r) => r.id)).toEqual(['gather-craft-publish', 'spin-off-input-swap']);
    expect(g.concept).toMatch(/visible Line.*Original → Spin-off tree.*Liquid Glass.*refract/);
    expect(g.audio.free.tts.map((t) => t.name)).toEqual(expect.arrayContaining(['Kokoro 82M', 'Qwen3-TTS', 'Piper']));
    expect(g.audio.free.bgm.map((b) => b.name)).toEqual(expect.arrayContaining(['SFXMint', 'Uncommon Ear', 'FreePD', 'OpenGameArt', 'ACE-Step 1.5']));
    expect(g.audio.free.rule).toMatch(/before any synthetic Web Audio beep/);
    expect(g.glass.breakthrough).toMatch(/clip-paths out to the whole screen/);
    const cap = capabilitiesFor('a koi pond', 'guide', false).guide as ReturnType<typeof modelGuide>;
    expect(cap.viral_rules).toEqual(VIRAL_RULES);
    const w = await twinWorld();
    const r = await w.tool('staging', 'get_model_guide', { model: 'a-model-5' });
    expect(r.error, r.text).toBe(false);
    const got = JSON.parse(r.text) as ReturnType<typeof modelGuide>;
    expect(got.model).toBe('a-model-5');
    expect(got.viral_rules).toHaveLength(5);
    expect((await w.tool('staging', 'get_model_guide', {})).text).toContain('"model":"any"');
  });
});

describe('the translation platform fact', () => {
  it('is one line in /mcp/skill, /llms.txt and get_model_guide: what opens a work in its viewer\'s language, and what stands as it was written', () => {
    for (const text of [skillText(AT), openText(AT), modelGuide().said]) {
      expect(text).toContain(TRANSLATION_FACT);
      expect(text).toMatch(/a viewer's own browser may translate its DOM text/);
      expect(text).toMatch(/opens in its viewer's language, in every browser, where translations holds its lines in it/);
      expect(text).toMatch(/text in pictures, and what is under/);
      expect(text).toMatch(/\[translate="no"\] or \.notranslate, stays as written/);
    }
    expect(modelGuide().translation).toBe(TRANSLATION_FACT);
    expect(TRANSLATION_FACT.length).toBeLessThan(300);
    // A platform fact of the page, never a rule for how its code is written.
    expect(TRANSLATION_FACT).not.toMatch(/\b(must|never|always|should)\b/i);
  });
});

describe('Viral Pacing & Retention Rules, anonymous', () => {
  it('are five named rules, quoted by /mcp/skill and /llms.txt with the two recipes', () => {
    expect(VIRAL_RULES).toHaveLength(5);
    for (const n of ['0.5s Cold-Open Hook', 'Escalation', 'Mid-Run Re-Engagement (40% and 70% marks)', 'Zero Wind-Down Signal', 'Payoff-Frame Hard Cut & 0s Loop']) expect(VIRAL_PACING).toContain(n);
    const skill = skillText(AT), spec = openText(AT);
    for (const r of VIRAL_RULES) expect(skill).toContain(r);
    for (const r of VIRAL_RULES_BRIEF) expect(spec).toContain(r);
    for (const text of [skill, spec, modelGuide().said]) {
      expect(text).toContain(GATHER_CRAFT_PUBLISH);
      expect(text).toContain(SPIN_OFF_SWAP);
      // Anonymous: the rules name no creator, only the five mechanics.
      expect(text).not.toMatch(/named after|creator/i);
    }
    expect(GATHER_CRAFT_PUBLISH).toMatch(/Gather → Craft → Publish.*preview_page.*publish_page once.*set_page_data or update_page/);
    expect(SPIN_OFF_SWAP).toMatch(/swap in your own notes, feed, or data while keeping its interactive structure.*made_from/);
  });
});

describe('pacingOf: the rules measured on the page as sent', () => {
  const codes = (html: string): string[] => pacingOf(html).issues.map((i) => i.code).sort();
  const body = (inner: string): string => `<!doctype html><html><body>${inner}</body></html>`;
  const hook = '<h1>Ten seconds to the flood</h1><button onclick="go()">Go</button>';

  it('finds nothing on a page that opens on the hook, takes a tap and loops its clock', () => {
    expect(pacingOf(body(`${hook}<script>tiffinTime(0, 10); loop();</script>`)).issues).toEqual([]);
  });

  it('names each rule a page breaks: V1 preamble, V2 flat listicle, V3 no 1-tap, V4 wind-down cue, V5 timed with no loop', () => {
    expect(codes(body('<h1>Welcome to our story</h1><button onclick="go()">Go</button>'))).toEqual(['V1']);
    expect(codes(body('<ul>' + '<li>same same same</li>'.repeat(6) + '</ul><button onclick="go()">Go</button>'))).toEqual(['V2']);
    expect(codes(body('<h1>Ten seconds to the flood</h1>'))).toEqual(['V3']);
    expect(codes(body(`${hook}<p>In conclusion, that is all.</p>`))).toEqual(['V4']);
    expect(codes(body(`${hook}<script>tiffinTime(0, 10)</script>`))).toEqual(['V5']);
    expect(codes(body(`${hook}<p>Thanks for watching</p>`))).toEqual(['V4']);
    for (const i of pacingOf(body('<p>In conclusion</p>')).issues) {
      expect(i.problem).toMatch(/^V\d /);
      expect(i.says).toBe(`${i.problem} / where: ${i.where} / exact fix: ${i.fix}`);
    }
  });

  it('is advice only: nothing here refuses a page', async () => {
    const w = await twinWorld();
    const r = await w.tool('staging', 'publish_page', { subject: 'Tide', title: 'Tide table', html: floorPage('<p>In conclusion, the tide turns.</p>') });
    expect(r.error, r.text).toBe(false);
  });
});

describe('the card: Everyone, Change, Spin-off, To the Lounge; no Keep', () => {
  it('open_page carries the counts and the controls the person can press', async () => {
    const w = await twinWorld();
    const { id } = await w.page('staging', 'Tide', 'Tide table', { personal: [] });
    const r = await w.tool('staging', 'open_page', { page: id });
    expect(r.error, r.text).toBe(false);
    expect(r.structured).toMatchObject({ counts: { likes: 0, views: 0, spin_offs: 0 } });
    const c = r.structured!.controls as Record<string, unknown>;
    expect(Object.keys(c).every((k) => ['show_everyone', 'change', 'spin_off', 'to_the_lounge'].includes(k))).toBe(true);
    expect('to_the_lounge' in c || 'spin_off' in c || c.change === true).toBe(true);
  });

  it('the connector says Everyone and To the Lounge, never Keep', () => {
    for (const text of [skillText(AT), openText(AT), modelGuide().said]) expect(text).not.toMatch(/press Keep|Keep it in Mine|Keep\?|until you keep it/i);
  });
});
