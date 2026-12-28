import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { BRAND_KIT_EXAMPLE, type BrandKit } from '../src/connector/brand.js';
import { brandDrift, brandDriftSaid, DRIFT_COLOR_SHARE, DRIFT_FONT_SHARE, DRIFT_ROWS_MAX, type BrandDriftReport } from '../src/make/branddrift.js';
import { askOf, previewLoad, previewOf } from '../src/page/preview.js';
import { DESIGN_JS } from '../src/make/designread.js';
import { d1 } from './d1.js';
import { sentTo } from './box.js';

/*
 * The Brand Kit drift sensor (2026-12-28, the dembrandt check_tokens pattern #14): where preview_page is given a
 * brand_kit, the page's own computed styles — the look it already played — are measured against the kit's palette and
 * fonts, and what falls outside them comes back as objective, worst-first off_token rows. Advice only: nothing here
 * refuses a page, invents a figure or asks for anything beyond the exact fix (use the palette, or add the colour).
 */
const kit = BRAND_KIT_EXAMPLE; // palette #111111, #F4EFEA, #C85A32; fonts Pretendard, Newsreader

/** A page measured as DESIGN_JS reads it: painted backgrounds by area, text colours and typefaces by characters. */
const DRIFT_SAMPLE = {
  v: 1, bg: [['#111111', 1, 500000], ['#3B82F6', 1, 100000], ['#1E293B', 1, 20000]],
  fg: [['#F4EFEA', 1, 900], ['#FF0000', 1, 100]],
  fonts: [['Pretendard', 5, 800], ['Inter', 2, 150], ['Arial', 1, 50]],
  accent: [], sizes: [], radii: [], spaces: [], shadows: [], elements: 10, textChars: 1000,
};
const CLEAN_SAMPLE = {
  v: 1, bg: [['#111111', 1, 900000], ['#F4EFEA', 1, 100000]], fg: [['#F4EFEA', 1, 1000], ['#C85A32', 1, 100]],
  fonts: [['Pretendard', 1, 600], ['Pretendard Variable', 1, 200], ['newsreader', 1, 200]],
  accent: [], sizes: [], radii: [], spaces: [], shadows: [], elements: 10, textChars: 1000,
};

describe('brandDrift: the page measured against its Brand Kit', () => {
  it('names the colours and typefaces outside the kit worst first, with the share each covers and the exact fix', () => {
    const d = brandDrift(kit, DRIFT_SAMPLE);
    expect(d.rows).toHaveLength(DRIFT_ROWS_MAX);
    expect(d.rows[0]).toEqual({
      problem: 'off_token_color: #3B82F6 covers 16.1% of the background and is not in the brand palette (#111111, #F4EFEA, #C85A32)',
      where: 'the phone screen, from computed styles (background)',
      fix: 'use one of the brand palette, or add #3B82F6 to brand_kit visual.palette',
    });
    // A colour used as text is measured by the characters it sets.
    expect(d.rows[1]!.problem).toBe('off_token_color: #FF0000 covers 10% of the text and is not in the brand palette (#111111, #F4EFEA, #C85A32)');
    expect(d.rows[1]!.where).toContain('(text)');
    expect(d.rows[2]).toEqual({
      problem: 'off_token_font: "Inter" sets 15% of the text and is not in the brand fonts (Pretendard, Newsreader)',
      where: 'the text, from computed font-family on the phone screen',
      fix: 'set the text in Pretendard or Newsreader, or add "Inter" to brand_kit visual.fonts',
    });
    expect(d.report).toEqual({
      brand_kit_id: 'bk_example_winter_boots', brand_name: 'Example Brand', measured: true,
      off_palette: [{ hex: '#3B82F6', role: 'background', share: 0.161 }, { hex: '#FF0000', role: 'text', share: 0.1 }],
      off_fonts: [{ family: 'Inter', share: 0.15 }], colors: 5, fonts: 3,
    });
  });

  it('says nothing where the page uses only the kit\'s palette and fonts, folding case and a Variable cut', () => {
    const d = brandDrift(kit, CLEAN_SAMPLE);
    expect(d.rows).toEqual([]);
    expect(d.report).toMatchObject({ measured: true, off_palette: [], off_fonts: [] });
    expect(brandDriftSaid(d.report)).toBe('brand_kit bk_example_winter_boots (Example Brand): measured 3 colours and 3 typefaces on the phone screen; everything measured is in its palette and fonts.');
  });

  it('leaves out what covers less than a twentieth of the paint or the text, and a tenth of the type', () => {
    expect(DRIFT_COLOR_SHARE).toBe(0.05);
    expect(DRIFT_FONT_SHARE).toBe(0.1);
    const edge = brandDrift(kit, { bg: [['#111111', 1, 95000], ['#ABCDEF', 1, 5000]], fg: [], fonts: [['Pretendard', 1, 900], ['Georgia', 1, 100]], elements: 5, textChars: 1000 });
    expect(edge.report.off_palette).toEqual([{ hex: '#ABCDEF', role: 'background', share: 0.05 }]);
    expect(edge.report.off_fonts).toEqual([{ family: 'Georgia', share: 0.1 }]);
    const under = brandDrift(kit, { bg: [['#111111', 1, 95100], ['#ABCDEF', 1, 4900]], fg: [], fonts: [['Pretendard', 1, 901], ['Georgia', 1, 99]], elements: 5, textChars: 1000 });
    expect(under.rows).toEqual([]);
  });

  it('checks no typeface where the kit declares none, and measures nothing where the look was cut before it', () => {
    const noFonts: BrandKit = { ...kit, visual: { ...kit.visual, fonts: [] } };
    const d = brandDrift(noFonts, DRIFT_SAMPLE);
    expect(d.rows.every((r) => r.problem.startsWith('off_token_color'))).toBe(true);
    expect(d.report.off_fonts).toEqual([]);
    for (const raw of [null, undefined, 'not a sample', { error: 'cut' }]) {
      const none = brandDrift(kit, raw);
      expect(none.rows).toEqual([]);
      expect(none.report.measured).toBe(false);
      expect(brandDriftSaid(none.report)).toMatch(/ran out of time before its styles were measured, so nothing was compared/);
    }
    expect(brandDriftSaid(brandDrift(kit, DRIFT_SAMPLE).report)).toMatch(/3 outside the kit \(#3B82F6, #FF0000, "Inter"\), worst first above/);
  });

  it('keeps its rows apart by problem, so the delta of a preview can tell which were resolved', () => {
    const d = brandDrift(kit, DRIFT_SAMPLE);
    expect(new Set(d.rows.map((r) => r.problem.slice(0, 44).toLowerCase())).size).toBe(d.rows.length);
    expect(d.rows.every((r) => r.problem && r.where && r.fix)).toBe(true);
  });
});

/* ---- preview_page with a brand_kit: the box, asked once more for the page's computed styles ---- */
const ORIGIN = 'https://staging.tiffin.club', T = 'a'.repeat(32), JPG = '/9j/AAAA';
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Said = { content: { type: string; text?: string; data?: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> };
type Sent = { page: string; files: { name: string }[]; loads: { steps: Record<string, unknown>[]; maxMs: number }[] };

async function world(fetchBox: (body: Sent, raw: string) => Promise<Response> | Response) {
  const { db, raw } = d1(), kept = new Map<string, Uint8Array>(), sent: Sent[] = [];
  const bytes = (v: unknown): Uint8Array => (v instanceof Uint8Array ? v : new TextEncoder().encode(String(v)));
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, bytes(v)); return {}; },
    get: async (k: string) => { const o = kept.get(k); return o ? { size: o.length, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text: async () => new TextDecoder().decode(o) } : null; },
    list: async (o: { prefix: string }) => ({ objects: [...kept].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); }, head: async () => null,
  };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(T), Date.now() + 3_600_000);
  const CSIDE = { fetch: async (_: string, init: RequestInit) => { const j = await sentTo(init) as unknown as Sent, b = JSON.stringify(j); sent.push(j); return fetchBox(j, b); } };
  const ASSETS = { fetch: async () => new Response('', { status: 404 }) };
  const env = { DB: db, R2: r2, CSIDE, APP_ORIGIN: ORIGIN, ASSETS };
  let n = 0;
  const rpc = async (method: string, params: unknown) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, params }) }), env as never)).json()) as { result: Said }).result;
  return { raw, sent, rpc, call: (args: object) => rpc('tools/call', { name: 'preview_page', arguments: args }) };
}
/** The box as it answers: the Brand Kit's style read is answered with `sample`, every other step as preview.test's box does. */
const answers = (sample: unknown) => (b: Sent): Response => {
  const steps = b.loads[0]!.steps, outputs = steps.map((s) => {
    const e = String(s.eval ?? '');
    if (e.includes('textChars')) return sample;
    return s.shot ? JPG : s.touch ? [[10, 10], [80, 20]] : e.includes('tiffin') ? [1.5, false] : e.includes('checkVisibility') ? 'The shortest day' : e.includes('__tiffinT0') ? 7 : e.includes('__tiffinFrames') ? 4 : [];
  });
  return Response.json({ outs: [{ ok: true, outputs, errors: [], asked: [], seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })) }] });
};
const text = (r: Said): string => r.content.filter((c) => c.type === 'text').map((c) => c.text).join('\n');
/** A page that passes every quality check the mock can measure, so the drift rows are alone in the worst-first list. */
const HTML = '<!doctype html><html><head><title>Winter boots</title></head><body><a href="https://example.com/source">Source</a><img src="a.jpg" alt="a"><audio src="a.mp3" autoplay loop></audio><p>The shortest day</p></body></html>';
/** a.mp3 carries a real recording's bytes (ID3 header, past the wake-clip length): the gate reads the bytes (G3f/G3g). */
const ASSETS = [{ name: 'a.jpg', base64: btoa('jpg') }, { name: 'a.mp3', base64: Buffer.concat([Buffer.from('ID3'), Buffer.alloc(1200, 0x21)]).toString('base64') }];

describe('preview_page with a brand_kit: the drift sensor on the page as it played', () => {
  it('reads the page\'s computed styles once, after the look, and puts the off-token colours and fonts in worst first', async () => {
    const w = await world(answers(DRIFT_SAMPLE));
    const r = await w.call({ html: HTML, assets: ASSETS, brand_kit: kit });
    expect(r.isError, text(r)).toBeUndefined();
    const steps = w.sent[0]!.loads[0]!.steps;
    const at = steps.map((s) => String(s.eval ?? '')).filter((e) => e.includes('textChars'));
    expect(at).toHaveLength(1);
    expect(at[0]).toContain('getComputedStyle');
    // It stands right before the steps after the look (the wider tongue's, when they are there): six at most.
    expect([0, 6]).toContain(steps.length - 1 - steps.indexOf(steps.find((s) => String(s.eval ?? '').includes('textChars'))!));
    // The tablet and the web loads do not measure styles again.
    expect(w.sent.slice(1).every((s) => !s.loads.some((l) => l.steps.some((x) => String(x.eval ?? '').includes('textChars'))))).toBe(true);

    const sc = r.structuredContent as { brand: BrandDriftReport; worst: { problem: string; where: string; fix: string }[] };
    expect(sc.brand).toEqual({
      brand_kit_id: 'bk_example_winter_boots', brand_name: 'Example Brand', measured: true,
      off_palette: [{ hex: '#3B82F6', role: 'background', share: 0.161 }, { hex: '#FF0000', role: 'text', share: 0.1 }],
      off_fonts: [{ family: 'Inter', share: 0.15 }], colors: 5, fonts: 3,
    });
    expect(sc.worst.map((x) => x.problem.split(':')[0]).slice(0, 3)).toEqual(['off_token_color', 'off_token_color', 'off_token_font']);
    expect(sc.worst.slice(3).every((x) => !x.problem.startsWith('off_token'))).toBe(true);
    expect(text(r)).toMatch(/Worst first \(measured, at most five — fix in this order\):\n1\. off_token_color: #3B82F6 covers 16\.1% of the background and is not in the brand palette \(#111111, #F4EFEA, #C85A32\) \/ where: the phone screen, from computed styles \(background\) \/ exact fix: use one of the brand palette, or add #3B82F6 to brand_kit visual\.palette/);
    expect(text(r)).toContain('brand_kit bk_example_winter_boots (Example Brand): measured 5 colours and 3 typefaces on the phone screen; 3 outside the kit (#3B82F6, #FF0000, "Inter"), worst first above.');
    // Advice only: the page is still one publish_page would keep.
    expect(r.structuredContent!.kept).toBe(true);
    expect(r.structuredContent!.refused).toBeNull();
  });

  it('measures nothing and says nothing of a Brand Kit when the page was given none', async () => {
    const w = await world(answers(DRIFT_SAMPLE));
    const r = await w.call({ html: HTML, assets: ASSETS });
    expect(r.isError, text(r)).toBeUndefined();
    expect(w.sent[0]!.loads[0]!.steps.every((s) => !String(s.eval ?? '').includes('textChars'))).toBe(true);
    expect(r.structuredContent).not.toHaveProperty('brand');
    expect(text(r)).not.toMatch(/off_token|brand_kit/);
  });

  it('adds no row where the page keeps to the kit, and still says what it measured', async () => {
    const w = await world(answers(CLEAN_SAMPLE));
    const r = await w.call({ html: HTML, assets: ASSETS, brand_kit: kit });
    expect(r.isError, text(r)).toBeUndefined();
    const sc = r.structuredContent as { brand: BrandDriftReport; worst: unknown[] };
    expect(sc.brand.measured).toBe(true);
    expect(sc.brand.off_palette).toEqual([]);
    expect(sc.brand.off_fonts).toEqual([]);
    expect(sc.worst.some((x) => (x as { problem: string }).problem.startsWith('off_token'))).toBe(false);
    expect(text(r)).toContain('brand_kit bk_example_winter_boots (Example Brand): measured 3 colours and 3 typefaces on the phone screen; everything measured is in its palette and fonts.');
  });

  it('refuses a brand_kit that breaks its contract before any box is woken, like publish_page does', async () => {
    const w = await world(answers(DRIFT_SAMPLE));
    const r = await w.call({ html: HTML, assets: ASSETS, brand_kit: { ...kit, visual: { ...kit.visual, palette: ['red'] } } });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/^brand_kit is not valid/);
    expect(text(r)).toMatch(/BRAND_KIT at brand_kit: visual\.palette/);
    expect(w.sent).toHaveLength(0);
  });

  it('a look whose time ran out at the style read is a whole look, with no drift claimed', async () => {
    const ask = askOf({})!, { names } = previewLoad(ask, undefined, true);
    expect(names[names.length - 1]).toBe('brand');
    expect(previewLoad(ask, undefined, false).names).not.toContain('brand');
    // The box's own answer: the time ran out at the style read, everything before it was taken.
    const cutAtBrand = (b: Sent): Response => {
      const steps = b.loads[0]!.steps, at = steps.findIndex((s) => String(s.eval ?? '').includes('textChars'));
      if (b.loads.length > 1 || at < 0) return answers(DRIFT_SAMPLE)(b);
      const outputs = steps.map((s, i) => (i >= at ? null : s.shot ? JPG : s.touch ? [[10, 10], [80, 20]] : String(s.eval ?? '').includes('tiffin') ? [1.5, false] : String(s.eval ?? '').includes('checkVisibility') ? 'The shortest day' : String(s.eval ?? '').includes('__tiffinT0') ? 7 : String(s.eval ?? '').includes('__tiffinFrames') ? 4 : []));
      return Response.json({ outs: [{ ok: true, cut: true, cutAt: at, ms: 34_000, loadMs: 2_000, outputs, errors: [], asked: [], seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })) }] });
    };
    const w = await world(cutAtBrand);
    const r = await w.call({ html: HTML, assets: ASSETS, brand_kit: kit });
    expect(r.isError, text(r)).toBeUndefined();
    expect(text(r)).not.toMatch(/The time ran out before everything asked was seen/);
    expect(text(r)).toContain('brand_kit bk_example_winter_boots (Example Brand): the look ran out of time before its styles were measured, so nothing was compared with the kit.');
    const sc = r.structuredContent as { brand: BrandDriftReport; worst: { problem: string }[] };
    expect(r.structuredContent).not.toHaveProperty('stopped');
    expect(sc.brand).toMatchObject({ brand_kit_id: 'bk_example_winter_boots', measured: false, off_palette: [], off_fonts: [] });
    expect(sc.worst.some((x) => x.problem.startsWith('off_token'))).toBe(false);
  });

  it('the kit is not written into the page the box plays: the drift sensor reads the page itself, not its kit', async () => {
    const w = await world(answers(DRIFT_SAMPLE));
    await w.call({ html: HTML, assets: ASSETS, brand_kit: kit });
    expect(w.sent[0]!.page).not.toContain('bk_example_winter_boots');
    expect(w.sent[0]!.files.map((f) => f.name).sort()).toEqual(['a.jpg', 'a.mp3']);
  });
});

/** The page's own styles, checked in the real browser when one is here (CI has none: skipped). */
const chrome = [process.env.CHROMIUM_PATH, '/opt/pw-browsers/chromium', '/usr/bin/google-chrome'].find((p) => p && existsSync(p));
const runnable = Boolean(chrome) && existsSync(new URL('../../cside/box/node_modules/playwright-core', import.meta.url));
describe.skipIf(!runnable)('DESIGN_JS on a real page', () => {
  it('measures what paints and sets the text: colours, typefaces, sizes, spacing, corners, and nothing hidden', async () => {
    const { spawn } = await import('node:child_process');
    const { fileURLToPath } = await import('node:url');
    const port = 42000 + Math.floor(Math.random() * 9000);
    const box = spawn(process.execPath, [fileURLToPath(new URL('../../cside/box/server.mjs', import.meta.url))], { env: { ...process.env, PORT: String(port), CHROMIUM_PATH: chrome }, stdio: 'ignore' });
    try {
      for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 100)); }
      const page = `<!doctype html><html lang="en"><head><title>Example Brand — Home</title><meta property="og:site_name" content="Example Brand"><style>
        html,body{margin:0;background:#ffffff;color:#545454;font-family:"Alpha Serif",Georgia,serif}
        .hero{width:390px;height:200px;background:#f4efea;padding:32px;border-radius:16px}
        h1{font-family:"Alpha Serif";font-size:48px;margin:0 0 16px}
        p{font-family:"Beta Sans",Arial,sans-serif;font-size:16px;color:#333333;margin:0}
        button{background:#c85a32;color:#ffffff;border-radius:999px;padding:12px 24px;border:0;font-family:"Beta Sans";font-size:16px}
        .hidden{display:none;background:#000000}
      </style></head><body><header><img class="brand-logo" src="https://example.com/logo.svg" width="40" height="40"></header>
      <main><section class="hero"><h1>Example Brand</h1><p>Everything here is made by hand and shipped the same day from our workshop.</p><button>Shop now</button><div class="hidden">never seen</div></section></main></body></html>`;
      const r = await fetch(`http://127.0.0.1:${port}/load`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ loads: [{ html: page, net: 'work', settleMs: 200, viewport: { width: 1280, height: 900 }, steps: [{ eval: DESIGN_JS }] }] }) });
      const out = ((await r.json()) as { outs: { ok: boolean; outputs: unknown[] }[] }).outs[0]!;
      expect(out.ok).toBe(true);
      const s = out.outputs[0] as { bg: [string, number, number][]; fg: [string, number, number][]; fonts: [string, number, number][]; sizes: [string, number, number][]; radii: [string, number, number][]; spaces: [string, number, number][]; site: string; logo: string; textChars: number; elements: number };
      expect(s.bg.map((x) => x[0])).toEqual(expect.arrayContaining(['#FFFFFF', '#F4EFEA', '#C85A32']));
      expect(s.bg.map((x) => x[0])).not.toContain('#000000');
      expect(s.fg.map((x) => x[0])).toEqual(expect.arrayContaining(['#333333', '#545454']));
      expect(s.fonts.map((x) => x[0])).toEqual(expect.arrayContaining(['Alpha Serif', 'Beta Sans']));
      expect(s.fonts.map((x) => x[0])).not.toEqual(expect.arrayContaining(['serif']));
      expect(s.sizes.map((x) => x[0])).toEqual(expect.arrayContaining(['48px', '16px']));
      expect(s.radii.map((x) => x[0])).toEqual(expect.arrayContaining(['16px', '999px']));
      expect(s.spaces.map((x) => x[0])).toEqual(expect.arrayContaining(['32px', '24px', '16px', '12px']));
      expect(s.site).toBe('Example Brand');
      expect(s.logo).toBe('https://example.com/logo.svg');
      expect(s.textChars).toBeGreaterThan(50);
    } finally { box.kill(); }
  }, 40_000);
});
