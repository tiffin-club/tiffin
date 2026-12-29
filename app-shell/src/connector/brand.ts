/*
 * Brand Kit & remix policy (2026-12-27): a brand's consistent package an agent reads before it makes an edition, and the
 * rule for what a spin-off may change. The schema is a contract (types, JSON Schema, a validator and one anonymous
 * example), read by find_capabilities kind brand, get_model_guide and the spec, never prose alone.
 *
 * A brand kit is the brand's: palette, fonts, what must not appear, its assets (a GLB of 2 MB at most, as a page's own
 * 3D file), its voice preset, and its remix policy: what a spin-off keeps locked and what it may swap.
 */
export const BRAND_KIT_MAX_GLB_MB = 2;
export const BRAND_KIT_MAX_ASSETS = 12;
export const BRAND_PALETTE_MAX = 8;
export const BRAND_FONTS_MAX = 4;
export const BRAND_LINES_MAX = 12;

export type BrandAssetType = 'glb' | 'image' | 'audio' | 'video' | 'font';
export const BRAND_ASSET_TYPES: readonly BrandAssetType[] = ['glb', 'image', 'audio', 'video', 'font'];
export const BRAND_VOICE_PROVIDERS = ['kokoro', 'qwen3-tts', 'piper', 'ace-step', 'own'] as const;
export type BrandVoiceProvider = (typeof BRAND_VOICE_PROVIDERS)[number];

export interface BrandAsset { type: BrandAssetType; label: string; url: string; /** MB; a glb is 2 MB at most. */ max_mb?: number }
export interface BrandVoice { provider: BrandVoiceProvider; voice_id: string; tone: string }
export interface BrandVisual { logo_url?: string; palette: string[]; fonts: string[]; must_not_appear: string[] }
export interface RemixPolicy {
  allow_spinoff: boolean;
  /** What a spin-off keeps exactly as it is here: the logo, the brand name, the product's price and specs. */
  locked_elements: string[];
  /** What a spin-off may swap: the setting, the season, the scenario, the comparison, a mini-game's rule. */
  remixable_elements: string[];
}
export interface BrandKit {
  brand_kit_id: string;
  brand_name: string;
  visual: BrandVisual;
  assets: BrandAsset[];
  voice?: BrandVoice;
  remix_policy: RemixPolicy;
}

/** JSON Schema of a remix policy, as publish_page's brand_kit takes it. */
export const REMIX_POLICY_SCHEMA = {
  type: 'object',
  description: 'What a spin-off of an edition of this brand may change and what it keeps. allow_spinoff false closes the door: nobody may make one.',
  properties: {
    allow_spinoff: { type: 'boolean', description: 'Whether others may make spin-offs of an edition of this brand' },
    locked_elements: { type: 'array', maxItems: BRAND_LINES_MAX, items: { type: 'string', maxLength: 80 }, description: 'What every spin-off keeps as it is: the logo, the brand name, the product\'s price and specs' },
    remixable_elements: { type: 'array', maxItems: BRAND_LINES_MAX, items: { type: 'string', maxLength: 80 }, description: 'What a spin-off may swap: the setting, the season, the scenario, the comparison, a mini-game\'s rule' },
  },
  required: ['allow_spinoff', 'locked_elements', 'remixable_elements'],
  additionalProperties: false,
} as const;

/** JSON Schema of a brand kit, as publish_page's brand_kit takes it. */
export const BRAND_KIT_SCHEMA = {
  type: 'object',
  description: 'A brand\'s consistent package: palette, fonts, what must not appear, its assets (a GLB of 2 MB at most), its voice preset and its remix policy. Read find_capabilities kind brand for the example; never invent a fact of the brand that is not in it.',
  properties: {
    brand_kit_id: { type: 'string', maxLength: 48, description: 'bk_ and lower-case letters, digits or _, such as bk_example_winter_boots' },
    brand_name: { type: 'string', maxLength: 60, description: 'The brand, as it writes itself' },
    visual: {
      type: 'object',
      properties: {
        logo_url: { type: 'string', description: 'https address of the logo' },
        palette: { type: 'array', minItems: 1, maxItems: BRAND_PALETTE_MAX, items: { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' }, description: 'The brand colours, as #rrggbb' },
        fonts: { type: 'array', maxItems: BRAND_FONTS_MAX, items: { type: 'string', maxLength: 60 }, description: 'Its typefaces, by family name (hosted or Google Fonts)' },
        must_not_appear: { type: 'array', maxItems: BRAND_LINES_MAX, items: { type: 'string', maxLength: 80 }, description: 'What a work of this brand never shows: a cheap neon gradient, another brand\'s logo' },
      },
      required: ['palette', 'fonts', 'must_not_appear'],
      additionalProperties: false,
    },
    assets: {
      type: 'array', maxItems: BRAND_KIT_MAX_ASSETS,
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', enum: [...BRAND_ASSET_TYPES] },
          label: { type: 'string', maxLength: 80 },
          url: { type: 'string', description: 'https address of the asset' },
          max_mb: { type: 'number', minimum: 0.01, maximum: BRAND_KIT_MAX_GLB_MB, description: 'MB; a GLB is 2 MB at most (a page\'s 3D file)' },
        },
        required: ['type', 'label', 'url'],
        additionalProperties: false,
      },
      description: 'Its assets: a GLB of 2 MB at most, pictures, clips, sound, a font file',
    },
    voice: {
      type: 'object',
      description: 'Its voice preset: a zero-key open-source TTS voice or a brand\'s own',
      properties: {
        provider: { type: 'string', enum: [...BRAND_VOICE_PROVIDERS] },
        voice_id: { type: 'string', maxLength: 80 },
        tone: { type: 'string', maxLength: 160, description: 'How it sounds, in one line: calm and trustworthy narration' },
      },
      required: ['provider', 'voice_id', 'tone'],
      additionalProperties: false,
    },
    remix_policy: REMIX_POLICY_SCHEMA,
  },
  required: ['brand_kit_id', 'brand_name', 'visual', 'assets', 'remix_policy'],
  additionalProperties: false,
} as const;

/** One anonymous example, generic and invented: no real brand, person or place. */
export const BRAND_KIT_EXAMPLE: BrandKit = {
  brand_kit_id: 'bk_example_winter_boots',
  brand_name: 'Example Brand',
  visual: { logo_url: 'https://example.com/logo.svg', palette: ['#111111', '#F4EFEA', '#C85A32'], fonts: ['Pretendard', 'Newsreader'], must_not_appear: ['cheap neon gradients', 'another brand\'s logo'] },
  assets: [
    { type: 'glb', label: 'the product in 3D', url: 'https://example.com/boot.glb', max_mb: 2 },
    { type: 'image', label: 'hero shot', url: 'https://example.com/hero.jpg' },
  ],
  voice: { provider: 'kokoro', voice_id: 'en-warm-narrator', tone: 'calm, trustworthy brand narration' },
  remix_policy: { allow_spinoff: true, locked_elements: ['logo', 'brand name', 'product price and specs'], remixable_elements: ['season and setting', 'use scenario', 'what it is compared with', 'mini-game rule'] },
};

const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const strings = (v: unknown, max: number, line: number): boolean => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'string' && x.trim() !== '' && x.length <= line);
const web = (v: unknown): boolean => { if (typeof v !== 'string' || v.length > 500) return false; try { const u = new URL(v); return u.protocol === 'https:' && u.hostname.includes('.'); } catch { return false; } };

/**
 * What is wrong with a brand kit, as short lines an agent can act on; [] where it is one. The same rules every time:
 * a palette of #rrggbb, a GLB of 2 MB at most, an https address for every asset, a remix policy that says what is locked
 * and what may be swapped.
 */
export function brandKitErrors(v: unknown): string[] {
  const out: string[] = [];
  if (!object(v)) return ['brand_kit is an object: BRAND_KIT_SCHEMA (find_capabilities kind brand)'];
  if (typeof v.brand_kit_id !== 'string' || !/^bk_[a-z0-9_]{1,45}$/.test(v.brand_kit_id)) out.push('brand_kit_id: bk_ and lower-case letters, digits or _, up to 48');
  if (typeof v.brand_name !== 'string' || !v.brand_name.trim() || v.brand_name.length > 60) out.push('brand_name: 1 to 60 characters');
  const vis = v.visual;
  if (!object(vis)) out.push('visual: {logo_url?, palette, fonts, must_not_appear}');
  else {
    if (!Array.isArray(vis.palette) || vis.palette.length < 1 || vis.palette.length > BRAND_PALETTE_MAX || !vis.palette.every((c) => typeof c === 'string' && /^#[0-9A-Fa-f]{6}$/.test(c))) out.push(`visual.palette: 1 to ${BRAND_PALETTE_MAX} colours as #rrggbb`);
    if (!strings(vis.fonts, BRAND_FONTS_MAX, 60)) out.push(`visual.fonts: up to ${BRAND_FONTS_MAX} family names`);
    if (!strings(vis.must_not_appear, BRAND_LINES_MAX, 80)) out.push(`visual.must_not_appear: up to ${BRAND_LINES_MAX} lines of 80 characters`);
    if (vis.logo_url !== undefined && !web(vis.logo_url)) out.push('visual.logo_url: an https address');
  }
  if (!Array.isArray(v.assets) || v.assets.length > BRAND_KIT_MAX_ASSETS) out.push(`assets: up to ${BRAND_KIT_MAX_ASSETS}`);
  else for (const [i, a] of v.assets.entries()) {
    if (!object(a)) { out.push(`assets[${i}]: {type, label, url, max_mb?}`); continue; }
    if (!BRAND_ASSET_TYPES.includes(a.type as BrandAssetType)) out.push(`assets[${i}].type: one of ${BRAND_ASSET_TYPES.join(', ')}`);
    if (typeof a.label !== 'string' || !a.label.trim() || a.label.length > 80) out.push(`assets[${i}].label: 1 to 80 characters`);
    if (!web(a.url)) out.push(`assets[${i}].url: an https address`);
    if (a.type === 'glb' && a.max_mb !== undefined && (typeof a.max_mb !== 'number' || a.max_mb <= 0 || a.max_mb > BRAND_KIT_MAX_GLB_MB)) out.push(`assets[${i}].max_mb: a GLB is ${BRAND_KIT_MAX_GLB_MB} MB at most`);
  }
  if (v.voice !== undefined) {
    const x = v.voice;
    if (!object(x) || !BRAND_VOICE_PROVIDERS.includes(x.provider as BrandVoiceProvider) || typeof x.voice_id !== 'string' || !x.voice_id.trim() || x.voice_id.length > 80 || typeof x.tone !== 'string' || !x.tone.trim() || x.tone.length > 160) out.push(`voice: {provider: ${BRAND_VOICE_PROVIDERS.join(' | ')}, voice_id, tone}`);
  }
  const r = v.remix_policy;
  if (!object(r) || typeof r.allow_spinoff !== 'boolean' || !strings(r.locked_elements, BRAND_LINES_MAX, 80) || !strings(r.remixable_elements, BRAND_LINES_MAX, 80)) out.push('remix_policy: {allow_spinoff: boolean, locked_elements: [], remixable_elements: []}');
  return out;
}

/** The brand kit as a capability says it: its schema, its remix policy's schema, one anonymous example, and the rules. */
export const BRAND_KIT = {
  how: 'A Brand Kit is a brand\'s consistent package, read before an edition of that brand is made and handed to publish_page as brand_kit. Its visual keeps the palette, the fonts and what must never appear; its assets carry the brand\'s own files, a GLB of 2 MB at most; its voice picks a zero-key open-source TTS voice; its remix_policy says what a spin-off keeps locked and what it may swap. tiffin runs no generator: the brand\'s own model, film or sound is one more asset of the page.',
  schema: BRAND_KIT_SCHEMA,
  remix_policy_schema: REMIX_POLICY_SCHEMA,
  example: BRAND_KIT_EXAMPLE,
  limits: { glb_mb: BRAND_KIT_MAX_GLB_MB, assets: BRAND_KIT_MAX_ASSETS, palette: BRAND_PALETTE_MAX, fonts: BRAND_FONTS_MAX, lines: BRAND_LINES_MAX },
  rules: [
    'Every edition of the brand uses its palette and fonts as given, and never shows what is in must_not_appear.',
    'Locked elements stay exactly as the kit gives them in every spin-off; remixable elements are what a spin-off swaps.',
    'A GLB is 2 MB at most and pauses off screen; the page\'s 3D budget is shared with it.',
    'Where the person gives no brand kit, leave brand_kit out: never invent one.',
  ],
} as const;
/** The brand kit in one line, for the whole find_capabilities answer (kind brand gives the whole contract). */
export const BRAND_KIT_LINE = 'kind brand: a Brand Kit as typed JSON Schema (visual: palette, fonts, must_not_appear; assets with a GLB of 2 MB at most; voice preset; remix_policy: allow_spinoff, locked_elements, remixable_elements) with an anonymous example.';

/** What the eyes lend the Brand Kit (read_brand_kit, preview_page's brand_kit): read where they are listed (capabilities.ts). */
export const BRAND_READ = 'read_brand_kit({url}) reads a public page as it is drawn into design tokens and a draft Brand Kit to review with the person: palette by role up to 8, fonts up to 4, type scale, spacing, radius, shadows and a logo asset, measured from computed styles, never guessed. preview_page({... brand_kit}) measures the page against the kit it was given and names colours and fonts outside it as worst-first off_token rows (advice only; nothing is refused). A URL read into a kit may also cover the brand\'s live site where no kit was given.';
