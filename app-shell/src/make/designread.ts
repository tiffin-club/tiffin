import { publicAddress } from '../safety/get.js';
import { plain } from '../safety/outside.js';
import { BRAND_FONTS_MAX, BRAND_PALETTE_MAX, type BrandKit } from '../connector/brand.js';
import type { CSideEnv } from './capture.js';

/*
 * Reading a live website's design system (the dembrandt pattern, #14 in the 2026-12-28 benchmark): the page is drawn in
 * C-Side as a wide screen sees it, and its computed styles are measured, never guessed: the colours that paint it by
 * area and by words, the typefaces and sizes its text is set in, its spacing, corners, shadows and a logo address. The
 * measurement is returned as tokens and as a draft of tiffin's Brand Kit contract (src/connector/brand.ts): the palette
 * (up to 8) and fonts (up to 4) the page was measured with, so the draft passes publish_page's own brandKitErrors.
 * Where the contract asks for what a page cannot show (must_not_appear, remix_policy), the draft carries tiffin's
 * default and says so: the agent reviews it with the person before it goes up.
 *
 * The same door as look_at_page: only a public https address (publicAddress: no user, no port, not a private or local
 * host), a time limit, and C-Side's own public-https check on every request the browser makes (cside/box/server.mjs).
 */
export const DESIGN_VIEWPORT = { width: 1280, height: 900 } as const;
/** How long the read may take, the box's call and its load together. */
export const DESIGN_MS = 45_000;

/** A measured count: [value, elements, weight] — weight is area in px² for paint, characters for text. */
export type Counted = [string, number, number];

export interface DesignSample {
  v?: number; title?: string; lang?: string; site?: string; logo?: string;
  bg?: Counted[]; fg?: Counted[]; accent?: Counted[];
  fonts?: Counted[]; sizes?: Counted[]; radii?: Counted[]; spaces?: Counted[]; shadows?: Counted[];
  elements?: number; textChars?: number; viewport?: [number, number];
}

/**
 * What the page measured of itself, as one expression C-Side evaluates after the page has settled: every visible
 * element's computed background (weighted by its area), every visible text node's colour, typeface and size once
 * (weighted by its characters), the colours of links and buttons, and the spacing, corner radius, shadows and logo the
 * page declares. Nothing is changed on the page and nothing here is trusted: the answer is read back through
 * sampleOf (bounded strings, numbers and lengths) before anything is said of it.
 */
export const DESIGN_JS = String.raw`(function () {
  var out = { v: 1, title: '', lang: '', site: '', logo: '', bg: [], fg: [], accent: [], fonts: [], sizes: [], radii: [], spaces: [], shadows: [], elements: 0, textChars: 0, viewport: [0, 0] };
  try {
    out.title = String(document.title || '').slice(0, 200);
    out.lang = String((document.documentElement && document.documentElement.lang) || '').slice(0, 20);
    out.viewport = [innerWidth, innerHeight];
    var meta = document.querySelector('meta[property="og:site_name"]');
    if (meta) out.site = String(meta.getAttribute('content') || '').slice(0, 120);
    var GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-serif|ui-sans-serif|ui-monospace|ui-rounded|emoji|math|fangsong|-apple-system|blinkmacsystemfont|inherit|initial|unset|revert)$/i;
    function parse(s) {
      if (!s) return null;
      var m = /^rgba?\(([^)]+)\)$/.exec(s);
      if (!m) return null;
      var p = m[1].split(/[,\s\/]+/);
      var r = +p[0], g = +p[1], b = +p[2], a = p.length > 3 ? +p[3] : 1;
      if (!(r >= 0 && r <= 255 && g >= 0 && g <= 255 && b >= 0 && b <= 255 && a >= 0 && a <= 1)) return null;
      return [r, g, b, a];
    }
    function hex(c) {
      var s = '#';
      for (var i = 0; i < 3; i++) { var h = Math.round(c[i]).toString(16).toUpperCase(); s += h.length < 2 ? '0' + h : h; }
      return s;
    }
    function add(map, key, w) {
      if (!key) return;
      var o = map[key];
      if (!o) { o = map[key] = [0, 0]; }
      o[0] += 1; o[1] += w;
    }
    function px(v) { var n = parseFloat(v); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
    function vis(el, cs) {
      if (!cs || cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
      return true;
    }
    var bg = {}, fg = {}, accent = {}, fonts = {}, sizes = {}, radii = {}, spaces = {}, shadows = {};
    var all = [document.documentElement, document.body], nodes = document.querySelectorAll('body *');
    for (var i = 0; i < nodes.length && i < 3000; i++) all.push(nodes[i]);
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (!el || !el.tagName) continue;
      var cs;
      try { cs = getComputedStyle(el); } catch (e) { continue; }
      if (!vis(el, cs)) continue;
      var r = el.getBoundingClientRect(), w = Math.max(0, r.width), h = Math.max(0, r.height);
      out.elements++;
      var c = parse(cs.backgroundColor);
      if (c && c[3] >= 0.5 && w > 0 && h > 0) add(bg, hex(c), Math.min(w, 4000) * Math.min(h, 4000));
      var r1 = cs.borderTopLeftRadius, r2 = cs.borderTopRightRadius, r3 = cs.borderBottomRightRadius, r4 = cs.borderBottomLeftRadius;
      if (r1 && r1 === r2 && r2 === r3 && r3 === r4 && /px$/.test(r1)) { var rv = Math.round(px(r1)); if (rv > 0) add(radii, rv + 'px', 1); }
      if (cs.boxShadow && cs.boxShadow !== 'none') add(shadows, String(cs.boxShadow).slice(0, 100), 1);
      var sp = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft, cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft, cs.rowGap, cs.columnGap];
      for (var k = 0; k < sp.length; k++) { if (sp[k] && /px$/.test(sp[k])) { var sv = Math.round(px(sp[k])); if (sv >= 2 && sv <= 200) add(spaces, sv + 'px', 1); } }
    }
    var tw = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT), node;
    while ((node = tw.nextNode())) {
      var t = String(node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!t) continue;
      var pe = node.parentElement;
      if (!pe || /^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|TITLE|OPTION)$/.test(pe.tagName)) continue;
      var pcs;
      try { pcs = getComputedStyle(pe); } catch (e) { continue; }
      if (!vis(pe, pcs)) continue;
      var rc = pe.getBoundingClientRect();
      if (rc.width <= 0 || rc.height <= 0) continue;
      var n = Math.min(t.length, 400);
      out.textChars += n;
      var fc = parse(pcs.color);
      if (fc && fc[3] >= 0.5) add(fg, hex(fc), n);
      var fam = String(pcs.fontFamily || '').split(',')[0].trim().replace(/^['"]|['"]$/g, '').trim();
      if (fam && fam.length <= 60 && !GENERIC.test(fam)) add(fonts, fam, n);
      var fs = Math.round(px(pcs.fontSize));
      if (fs >= 6 && fs <= 200) add(sizes, fs + 'px', n);
    }
    var act = document.querySelectorAll('a[href], button, [role="button"], input[type="button"], input[type="submit"], summary');
    for (var j = 0; j < act.length && j < 200; j++) {
      var a = act[j], acs;
      try { acs = getComputedStyle(a); } catch (e) { continue; }
      if (!vis(a, acs)) continue;
      var ar = a.getBoundingClientRect();
      if (ar.width <= 0 || ar.height <= 0) continue;
      var cc = parse(acs.backgroundColor);
      if (cc && cc[3] >= 0.5) add(accent, hex(cc), 1);
      var tc = parse(acs.color);
      if (tc && tc[3] >= 0.5) add(accent, hex(tc), 1);
      if (px(acs.borderTopWidth) > 0 && acs.borderTopStyle !== 'none') { var bc = parse(acs.borderTopColor); if (bc && bc[3] >= 0.5) add(accent, hex(bc), 1); }
    }
    var cands = document.querySelectorAll('meta[property="og:logo"], [class*="logo" i] img, img[class*="logo" i], img[id*="logo" i], img[alt*="logo" i], header img, a[href="/"] img, a[href="./"] img, [itemprop="logo"] img, link[rel="apple-touch-icon"], link[rel="icon"]');
    for (var q = 0; q < cands.length && q < 40; q++) {
      var e = cands[q], u = '';
      if (e.tagName === 'META') u = e.getAttribute('content') || '';
      else if (e.tagName === 'LINK') u = e.getAttribute('href') || '';
      else if (e.tagName === 'IMG') u = e.currentSrc || e.src || '';
      if (u && /^https?:\/\//i.test(u)) { out.logo = u.slice(0, 300); break; }
    }
    function top(map, n, byW) {
      var a = [];
      for (var k in map) if (Object.prototype.hasOwnProperty.call(map, k)) a.push([k, map[k][0], map[k][1]]);
      a.sort(function (x, y) { return byW ? y[2] - x[2] : y[1] - x[1]; });
      return a.slice(0, n);
    }
    out.bg = top(bg, 16, true);
    out.fg = top(fg, 16, true);
    out.accent = top(accent, 12, false);
    out.fonts = top(fonts, 8, true);
    out.sizes = top(sizes, 14, true);
    out.radii = top(radii, 10, false);
    out.spaces = top(spaces, 14, false);
    out.shadows = top(shadows, 6, false);
  } catch (err) {
    out.error = String((err && err.message) || err).slice(0, 100);
  }
  return out;
})()`;

const HEX = /^#[0-9A-F]{6}$/;
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const text = (v: unknown, max: number): string => (typeof v === 'string' ? plain(v).replace(/\s+/g, ' ').trim().slice(0, max) : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** The counted pairs of a sample's field, read strictly: up to 32 each, a bounded key and two positive numbers; colours as #RRGGBB. */
function counted(v: unknown, kind: 'color' | 'text'): Counted[] {
  if (!Array.isArray(v)) return [];
  const out: Counted[] = [];
  for (const row of v.slice(0, 32)) {
    if (!Array.isArray(row) || row.length < 3) continue;
    const key = kind === 'color' ? (typeof row[0] === 'string' ? row[0].toUpperCase() : '') : text(row[0], 80);
    const elements = Math.round(num(row[1])), weight = Math.round(num(row[2]));
    if (!key || (kind === 'color' && !HEX.test(key)) || !elements) continue;
    out.push([key, elements, weight]);
  }
  return out;
}

/** A sample the page's browser answered, as a shape tiffin reads: anything of another shape is null. */
export function sampleOf(v: unknown): DesignSample | null {
  if (!obj(v) || v.error) return null;
  const sample: DesignSample = {
    v: 1, title: text(v.title, 200), lang: text(v.lang, 20), site: text(v.site, 120), logo: text(v.logo, 300),
    bg: counted(v.bg, 'color'), fg: counted(v.fg, 'color'), accent: counted(v.accent, 'color'),
    fonts: counted(v.fonts, 'text'), sizes: counted(v.sizes, 'text'), radii: counted(v.radii, 'text'), spaces: counted(v.spaces, 'text'), shadows: counted(v.shadows, 'text'),
    elements: Math.round(num(v.elements)), textChars: Math.round(num(v.textChars)),
  };
  if (sample.logo && !/^https?:\/\//i.test(sample.logo)) sample.logo = '';
  return sample;
}

export type TokenRole = 'background' | 'text' | 'accent' | 'other';
export interface DesignColor { hex: string; role: TokenRole; /** 0..1: share of the paint (background), of the text (text) or of interactive colours (accent). */ share: number; elements: number }
export interface DesignTokens {
  colors: DesignColor[];
  /** The brand palette a Brand Kit takes: background, text, accents, then the rest, up to 8 colours. */
  palette: string[];
  fonts: { family: string; /** 0..1 of the text set in a named typeface. */ share: number }[];
  type_scale: { px: number; share: number }[];
  spacing: number[];
  radius: number[];
  shadows: string[];
  notes: string[];
}

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const sum = (xs: readonly Counted[]): number => xs.reduce((n, x) => n + x[2], 0);
const chromaOf = (hex: string): number => { const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16); return Math.max(r, g, b) - Math.min(r, g, b); };
const pxOf = (key: string): number => { const m = /^(\d+(?:\.\d+)?)px$/.exec(key); return m ? Math.round(Number(m[1])) : 0; };
/** A spacing, radius or type-size scale, by the most used first, then smallest first; the values alone. */
const scaleOf = (list: readonly Counted[], min: number, max: number, most: number): number[] => {
  const by = new Map<number, number>();
  for (const [key, , weight] of list) { const n = pxOf(key); if (n >= min && n <= max) by.set(n, (by.get(n) ?? 0) + Math.max(1, weight)); }
  return [...by.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, most).map(([n]) => n).sort((a, b) => a - b);
};

/** The measurement as tokens: colours by role and share, the palette, fonts, type scale, spacing, corners and shadows. */
export function tokensOf(s: DesignSample): DesignTokens {
  const bg = (s.bg ?? []).filter(([h, , w]) => HEX.test(h) && w > 0), fg = (s.fg ?? []).filter(([h, , w]) => HEX.test(h) && w > 0);
  const bgTotal = sum(bg), fgTotal = sum(fg), accent = (s.accent ?? []).filter(([h, , w]) => HEX.test(h) && w > 0), accentTotal = sum(accent);
  const notes: string[] = [];
  const bgShare = new Map(bg.map(([h, , w]) => [h, w / bgTotal] as const));
  const fgShare = new Map(fg.map(([h, , w]) => [h, w / fgTotal] as const));
  const els = new Map<string, number>();
  for (const [h, n] of [...bg, ...fg, ...accent]) els.set(h, Math.max(els.get(h) ?? 0, n));

  const background = bg[0]?.[0] ?? (fg.length ? '#FFFFFF' : '');
  if (bg.length === 0 && background) notes.push('the page paints no background: #FFFFFF is the browser default');
  const textColor = fg[0]?.[0] ?? '';
  const colors: DesignColor[] = [];
  const seen = new Set<string>();
  const push = (hex: string, role: TokenRole, share: number): void => {
    if (!hex || seen.has(hex)) return;
    seen.add(hex);
    colors.push({ hex, role, share: r3(share), elements: els.get(hex) ?? 0 });
  };
  if (background) push(background, 'background', bg.length ? bgShare.get(background)! : 1);
  if (textColor) push(textColor, 'text', fgShare.get(textColor) ?? 0);
  // Accents: the colours links and buttons wear first; where none are declared, the most saturated colour that is neither paint nor text.
  const accentCands = accent.filter(([h]) => h !== background && h !== textColor).slice(0, 3);
  if (accentCands.length) for (const [h, , w] of accentCands) push(h, 'accent', accentTotal > 0 ? w / accentTotal : 0);
  else {
    const other = [...bgShare.keys(), ...fgShare.keys()].filter((h) => h !== background && h !== textColor && chromaOf(h) >= 40)
      .sort((a, b) => Math.max(bgShare.get(b) ?? 0, fgShare.get(b) ?? 0) - Math.max(bgShare.get(a) ?? 0, fgShare.get(a) ?? 0)).slice(0, 2);
    for (const h of other) push(h, 'accent', Math.max(bgShare.get(h) ?? 0, fgShare.get(h) ?? 0));
  }
  const rest = [...new Set([...bgShare.keys(), ...fgShare.keys()])].filter((h) => !seen.has(h))
    .sort((a, b) => Math.max(bgShare.get(b) ?? 0, fgShare.get(b) ?? 0) - Math.max(bgShare.get(a) ?? 0, fgShare.get(a) ?? 0));
  for (const h of rest) push(h, 'other', Math.max(bgShare.get(h) ?? 0, fgShare.get(h) ?? 0));
  const palette = colors.map((c) => c.hex).slice(0, BRAND_PALETTE_MAX);
  if (!palette.length) palette.push('#FFFFFF');

  const fontTotal = sum(s.fonts ?? []);
  const fonts = (s.fonts ?? []).slice(0, 8).map(([f, , w]) => ({ family: f, share: r3(fontTotal > 0 ? w / fontTotal : 0) }))
    .filter((f) => f.family.length <= 60).slice(0, BRAND_FONTS_MAX);
  const sizeTotal = sum(s.sizes ?? []);
  const type_scale = (s.sizes ?? []).map(([k, , w]) => ({ px: pxOf(k), share: r3(sizeTotal > 0 ? w / sizeTotal : 0) })).filter((x) => x.px >= 6)
    .sort((a, b) => b.share - a.share || b.px - a.px).slice(0, 8).sort((a, b) => a.px - b.px);
  const shadows = [...new Set((s.shadows ?? []).map(([v]) => text(v, 100)).filter(Boolean))].slice(0, 4);
  return {
    colors, palette, fonts, type_scale,
    spacing: scaleOf(s.spaces ?? [], 2, 200, 6), radius: scaleOf(s.radii ?? [], 1, 9999, 5), shadows, notes,
  };
}

/** The brand's name as the page writes it: og:site_name, else the first part of its title, else its host. */
export function brandNameOf(s: DesignSample, host: string): string {
  const site = text(s.site, 60);
  if (site) return site;
  const title = text(s.title, 80), first = title.split(/\s[|—–·]\s|\s-\s|[:|｜]/)[0]?.trim() ?? '';
  return (first || title || host).slice(0, 60) || host.slice(0, 60);
}

/** What tiffin fills where a page cannot show the contract: the agent reviews it with the person before it goes up. */
export const BRAND_KIT_DRAFT_DEFAULTS = { must_not_appear: [] as string[], remix_policy: { allow_spinoff: true, locked_elements: ['logo', 'brand name'], remixable_elements: ['setting', 'scenario'] } } as const;

/** A draft Brand Kit from the measurement: tiffin's own contract, ready for preview_page or publish_page as brand_kit. */
export function draftBrandKit(url: string, sample: DesignSample, tokens: DesignTokens): BrandKit {
  let host = '';
  try { host = new URL(url).hostname.replace(/^www\./i, '').toLowerCase(); } catch { host = 'site'; }
  const slug = host.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 36).replace(/_+$/, '') || 'site';
  const logo = sample.logo && publicAddress(sample.logo) ? sample.logo : '';
  return {
    brand_kit_id: `bk_${slug}_site`,
    brand_name: brandNameOf(sample, host),
    visual: { ...(logo ? { logo_url: logo } : {}), palette: tokens.palette.slice(0, BRAND_PALETTE_MAX), fonts: tokens.fonts.map((f) => f.family).slice(0, BRAND_FONTS_MAX), must_not_appear: [] },
    assets: logo ? [{ type: 'image', label: 'logo', url: logo }] : [],
    remix_policy: { allow_spinoff: BRAND_KIT_DRAFT_DEFAULTS.remix_policy.allow_spinoff, locked_elements: [...BRAND_KIT_DRAFT_DEFAULTS.remix_policy.locked_elements], remixable_elements: [...BRAND_KIT_DRAFT_DEFAULTS.remix_policy.remixable_elements] },
  };
}

export interface DesignRead { url: string; sample: DesignSample; tokens: DesignTokens; brand_kit: BrandKit; ms: number }
export type DesignReadFailure = { error: 'BAD_URL' | 'DESIGN_DOWN' | 'DESIGN_EMPTY'; why?: string };

/**
 * The look of one public https page, read in C-Side: null-box where C-Side is not bound is DESIGN_DOWN. Only a public
 * https address is ever sent to the box (publicAddress), within DESIGN_MS, and the box's own network rule allows the
 * open web alone (net: 'open').
 */
export async function readDesignSite(env: CSideEnv, box: string, raw: unknown): Promise<DesignRead | DesignReadFailure> {
  const u = typeof raw === 'string' && raw.length <= 2000 ? publicAddress(raw) : null;
  if (!u) return { error: 'BAD_URL' };
  if (!env.CSIDE) return { error: 'DESIGN_DOWN' };
  const t0 = Date.now();
  let body: { outs?: ({ ok?: boolean; outputs?: unknown[]; error?: string } | null)[] };
  try {
    const r = await env.CSIDE.fetch('https://cside/load', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-box': box.replace(/[^\w-]/g, '').slice(0, 80) },
      body: JSON.stringify({ loads: [{
        url: u.href, net: 'open', settleMs: 4000, maxMs: DESIGN_MS - 5000,
        viewport: { ...DESIGN_VIEWPORT, deviceScaleFactor: 1 },
        steps: [{ eval: DESIGN_JS }],
      }] }),
      signal: AbortSignal.timeout(DESIGN_MS),
    });
    if (!r.ok) return { error: 'DESIGN_DOWN', why: `${r.status}` };
    body = await r.json() as typeof body;
  } catch { return { error: 'DESIGN_DOWN' }; }
  const o = body?.outs?.[0];
  if (!o?.ok || !Array.isArray(o.outputs)) return { error: 'DESIGN_DOWN', ...(o?.error ? { why: text(o.error, 160) } : {}) };
  const sample = sampleOf(o.outputs[0]);
  if (!sample) return { error: 'DESIGN_DOWN' };
  if (!sample.elements || (!sample.bg?.length && !sample.fg?.length)) return { error: 'DESIGN_EMPTY' };
  const tokens = tokensOf(sample), brand_kit = draftBrandKit(u.href, sample, tokens);
  return { url: u.href, sample, tokens, brand_kit, ms: Date.now() - t0 };
}

const pct = (x: number): string => `${Math.round(x * 1000) / 10}%`;

/** What the read says in words: the measurement by role, then the draft brand_kit as JSON, ready to send on. */
export function designReadSaid(d: DesignRead): string {
  const t = d.tokens, byRole = (role: TokenRole): DesignColor[] => t.colors.filter((c) => c.role === role);
  const bg = byRole('background')[0], tx = byRole('text')[0], accents = byRole('accent'), others = t.colors.filter((c) => c.role === 'other').slice(0, 4);
  const palette = [bg ? `background ${bg.hex} ${pct(bg.share)}` : '', tx ? `text ${tx.hex} ${pct(tx.share)}` : '', ...accents.map((c) => `accent ${c.hex} ${pct(c.share)} of interactive colours`)].filter(Boolean);
  return [
    `Read ${d.url} at ${DESIGN_VIEWPORT.width}x${DESIGN_VIEWPORT.height} in tiffin's browser: ${d.sample.elements} elements, ${d.sample.textChars} text characters, ${d.ms} ms. Nothing was kept.`,
    `palette by role: ${palette.join('; ') || 'none measured'}${others.length ? `; then ${others.map((c) => `${c.hex} ${pct(c.share)}`).join(', ')}` : ''}.`,
    `fonts: ${t.fonts.length ? t.fonts.map((f) => `"${f.family}" ${pct(f.share)} of set text`).join(', ') : 'no named typeface measured'}.`,
    `type size: ${t.type_scale.length ? t.type_scale.map((x) => `${x.px}px ${pct(x.share)}`).join(', ') : 'none measured'}; spacing: ${t.spacing.join(', ') || 'none'} px; corners: ${t.radius.join(', ') || 'none'} px; shadows: ${t.shadows.length}.`,
    ...t.notes.map((n) => `note: ${n}.`),
    `brand_kit (a draft that passes BRAND_KIT_SCHEMA, find_capabilities kind brand; give it to preview_page or publish_page as brand_kit):`,
    JSON.stringify(d.brand_kit),
    `must_not_appear is empty and remix_policy is tiffin's default (allow_spinoff true), which a page cannot show: review them with the person before publish_page. The title and site name come from the page and are its authors' words. preview_page({... brand_kit}) measures a page against the kit and names colours and fonts outside it as worst-first off_token rows.`,
  ].join('\n');
}
