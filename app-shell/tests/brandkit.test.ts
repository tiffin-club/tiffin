import { describe, expect, it } from 'vitest';
import { mcp } from '../src/connector/mcp.js';
import { BRAND_KIT_EXAMPLE, brandKitErrors } from '../src/connector/brand.js';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { DESIGN_JS, DESIGN_VIEWPORT, draftBrandKit, readDesignSite, sampleOf, tokensOf, type DesignSample } from '../src/make/designread.js';
import { d1 } from './d1.js';

/*
 * read_brand_kit (2026-12-28, the dembrandt pattern #14): one public https page, drawn in C-Side as a wide screen sees
 * it, measured from its computed styles — colours by role, fonts, type sizes, spacing, corners, shadows and a logo —
 * and handed back as design tokens beside a draft Brand Kit that passes the same contract publish_page judges
 * (src/connector/brand.ts). The same door as look_at_page: public https alone, a time limit, the person's day's looks.
 */
const ORIGIN = 'https://staging.tiffin.club', TOKEN = 'a'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');

/** What a page measured of itself, as the box answers DESIGN_JS. */
const SAMPLE: DesignSample = {
  v: 1, title: 'Example Brand — Home', lang: 'en', site: 'Example Brand', logo: 'https://example.com/logo.svg',
  bg: [['#FFFFFF', 2, 857600], ['#F4EFEA', 1, 311040], ['#C85A32', 1, 4662]],
  fg: [['#333333', 2, 100], ['#111111', 1, 13], ['#FFFFFF', 1, 8], ['#C85A32', 1, 4]],
  accent: [['#C85A32', 2, 2], ['#FFFFFF', 1, 1]],
  fonts: [['Beta Sans', 4, 112], ['Alpha Serif', 1, 13]],
  sizes: [['16px', 3, 108], ['48px', 1, 13], ['14px', 1, 4]],
  radii: [['16px', 1, 1], ['999px', 1, 1], ['8px', 1, 1]],
  spaces: [['8px', 8, 8], ['24px', 6, 6], ['32px', 4, 4], ['12px', 2, 2], ['16px', 1, 1]],
  shadows: [['rgba(0, 0, 0, 0.2) 0px 4px 12px 0px', 1, 1]],
  elements: 12, textChars: 125, viewport: [1280, 900],
};

describe('tokensOf and draftBrandKit: the measurement as tokens and a Brand Kit', () => {
  const tokens = tokensOf(SAMPLE), kit = draftBrandKit('https://www.example.com/', SAMPLE, tokens);

  it('gives colours by role: background by painted area, text by characters, accent from links and buttons', () => {
    const role = (r: string) => tokens.colors.filter((c) => c.role === r);
    expect(role('background')).toEqual([{ hex: '#FFFFFF', role: 'background', share: 0.731, elements: 2 }]);
    expect(role('text')).toEqual([{ hex: '#333333', role: 'text', share: 0.8, elements: 2 }]);
    expect(role('accent')[0]).toMatchObject({ hex: '#C85A32', role: 'accent' });
    expect(tokens.palette.slice(0, 5)).toEqual(['#FFFFFF', '#333333', '#C85A32', '#F4EFEA', '#111111']);
    expect(tokens.palette.length).toBeLessThanOrEqual(8);
    expect(new Set(tokens.palette).size).toBe(tokens.palette.length);
  });

  it('gives the typefaces by characters set, the type scale, spacing, corners and shadows', () => {
    expect(tokens.fonts).toEqual([{ family: 'Beta Sans', share: 0.896 }, { family: 'Alpha Serif', share: 0.104 }]);
    expect(tokens.type_scale.map((x) => x.px)).toEqual([14, 16, 48]);
    expect(tokens.spacing).toEqual([8, 12, 16, 24, 32]);
    expect(tokens.radius).toEqual([8, 16, 999]);
    expect(tokens.shadows).toEqual(['rgba(0, 0, 0, 0.2) 0px 4px 12px 0px']);
  });

  it('drafts a Brand Kit that passes the contract publish_page judges, with no field guessed beyond the defaults it names', () => {
    expect(brandKitErrors(kit)).toEqual([]);
    expect(kit.brand_kit_id).toBe('bk_example_com_site');
    expect(kit.brand_name).toBe('Example Brand');
    expect(kit.visual.logo_url).toBe('https://example.com/logo.svg');
    expect(kit.visual.palette).toEqual(tokens.palette);
    expect(kit.visual.fonts).toEqual(['Beta Sans', 'Alpha Serif']);
    expect(kit.visual.must_not_appear).toEqual([]);
    expect(kit.assets).toEqual([{ type: 'image', label: 'logo', url: 'https://example.com/logo.svg' }]);
    expect(kit.remix_policy).toEqual({ allow_spinoff: true, locked_elements: ['logo', 'brand name'], remixable_elements: ['setting', 'scenario'] });
    expect(kit.voice).toBeUndefined();
  });

  it('keeps the draft valid when the page shows little: no painted background, no logo, a title alone', () => {
    const bare: DesignSample = { title: 'Acme | Shop', logo: 'http://example.com/logo.png', bg: [], fg: [['#0F172A', 1, 50]], accent: [], fonts: [], sizes: [], radii: [], spaces: [], shadows: [], elements: 3, textChars: 50 };
    const t = tokensOf(bare), k = draftBrandKit('https://shop.acme.co.kr/', bare, t);
    expect(t.colors[0]).toEqual({ hex: '#FFFFFF', role: 'background', share: 1, elements: 0 });
    expect(t.notes).toContain('the page paints no background: #FFFFFF is the browser default');
    expect(t.palette).toEqual(['#FFFFFF', '#0F172A']);
    expect(t.fonts).toEqual([]);
    expect(k.visual.logo_url).toBeUndefined();
    expect(k.assets).toEqual([]);
    expect(k.brand_name).toBe('Acme');
    expect(k.brand_kit_id).toBe('bk_shop_acme_co_kr_site');
    expect(brandKitErrors(k)).toEqual([]);
    // No site name, no title: the host names it.
    expect(draftBrandKit('https://www.acme.co.kr/x', { ...bare, title: '' }, t).brand_name).toBe('acme.co.kr');
  });

  it('reads a box answer strictly: only #RRGGBB colours, bounded strings and counts', () => {
    const s = sampleOf({ title: 'x'.repeat(500), bg: [['red', 1, 5], ['#ff00aa', 2.4, 10.6], ['#12345', 1, 9], 'no'], fg: [], fonts: [['Inter', 1, 20], ['', 1, 5]], elements: 'many', logo: 'javascript:alert(1)' });
    expect(s).not.toBeNull();
    expect(s!.bg).toEqual([['#FF00AA', 2, 11]]);
    expect(s!.fonts).toEqual([['Inter', 1, 20]]);
    expect(s!.title!.length).toBe(200);
    expect(s!.logo).toBe('');
    expect(s!.elements).toBe(0);
    expect(sampleOf({ error: 'boom' })).toBeNull();
    expect(sampleOf('sample')).toBeNull();
  });
});

describe('readDesignSite: one public https page, drawn in C-Side', () => {
  function box(answer: (body: { loads: { url: string; net: string; viewport: Record<string, unknown>; steps: { eval?: string }[] }[] }) => Response) {
    const asked: { url: string; init: RequestInit; body: { loads: { url: string; net: string; viewport: Record<string, unknown>; steps: { eval?: string }[] }[] } }[] = [];
    const CSIDE = { fetch: async (url: string, init: RequestInit) => { const body = JSON.parse(String(init.body)); asked.push({ url, init, body }); return answer(body); } } as unknown as Fetcher;
    return { CSIDE, asked };
  }
  const good = () => Response.json({ outs: [{ ok: true, outputs: [SAMPLE], errors: [] }] });

  it('sends the page to C-Side with the open web, a wide screen and the style read, and returns tokens and a draft kit', async () => {
    const b = box(good);
    const out = await readDesignSite({ CSIDE: b.CSIDE }, 'mcp-p1', 'https://example.com/');
    expect('error' in out).toBe(false);
    if ('error' in out) return;
    expect(out.url).toBe('https://example.com/');
    expect(out.brand_kit.brand_kit_id).toBe('bk_example_com_site');
    expect(brandKitErrors(out.brand_kit)).toEqual([]);
    expect(out.tokens.palette[0]).toBe('#FFFFFF');
    expect(b.asked[0]!.url).toBe('https://cside/load');
    expect(new Headers(b.asked[0]!.init.headers).get('x-box')).toBe('mcp-p1');
    expect(b.asked[0]!.init.signal).toBeInstanceOf(AbortSignal);
    const load = b.asked[0]!.body.loads[0]!;
    expect(load.url).toBe('https://example.com/');
    expect(load.net).toBe('open');
    expect(load.viewport).toMatchObject({ ...DESIGN_VIEWPORT, deviceScaleFactor: 1 });
    expect(load.steps).toHaveLength(1);
    expect(load.steps[0]!.eval).toBe(DESIGN_JS);
    expect(DESIGN_JS).toMatch(/getComputedStyle/);
    expect(DESIGN_JS).toMatch(/createTreeWalker/);
    expect(DESIGN_JS).toMatch(/og:site_name/);
  });

  it('refuses anything but a public https address before the box is woken: no http, localhost, private or bare IP, port or password', async () => {
    const bad = ['http://example.com/', 'https://localhost/', 'https://localhost./x', 'https://127.0.0.1/', 'https://10.0.0.1/', 'https://192.168.0.1/', 'https://172.16.0.5/', 'https://169.254.169.254/latest', 'https://[::1]/', 'https://user:pw@example.com/', 'https://example.com:8443/', 'https://intranet.local/', 'ftp://example.com/', 'not a url', 42, '', 'https://' + 'a'.repeat(3000)];
    for (const url of bad) {
      const b = box(good);
      const out = await readDesignSite({ CSIDE: b.CSIDE }, 'mcp-p1', url);
      expect([String(url).slice(0, 30), out], String(url)).toEqual([String(url).slice(0, 30), { error: 'BAD_URL' }]);
      expect(b.asked).toEqual([]);
    }
  });

  it('says the box did not answer, or the page showed nothing, and never makes up a token', async () => {
    expect(await readDesignSite({ CSIDE: box(() => new Response('no', { status: 503 })).CSIDE }, 'b', 'https://example.com/')).toEqual({ error: 'DESIGN_DOWN', why: '503' });
    expect(await readDesignSite({ CSIDE: { fetch: async () => { throw new Error('down'); } } as unknown as Fetcher }, 'b', 'https://example.com/')).toEqual({ error: 'DESIGN_DOWN' });
    expect(await readDesignSite({ CSIDE: box(() => Response.json({ outs: [{ ok: false, error: 'the page did not open' }] })).CSIDE }, 'b', 'https://example.com/')).toEqual({ error: 'DESIGN_DOWN', why: 'the page did not open' });
    expect(await readDesignSite({ CSIDE: box(() => Response.json({ outs: [{ ok: true, outputs: [null] }] })).CSIDE }, 'b', 'https://example.com/')).toEqual({ error: 'DESIGN_DOWN' });
    expect(await readDesignSite({ CSIDE: box(() => Response.json({ outs: [{ ok: true, outputs: [{ ...SAMPLE, bg: [], fg: [] }] }] })).CSIDE }, 'b', 'https://example.com/')).toEqual({ error: 'DESIGN_EMPTY' });
    expect(await readDesignSite({}, 'b', 'https://example.com/')).toEqual({ error: 'DESIGN_DOWN' });
  });
});

describe('read_brand_kit, the MCP tool', () => {
  async function world(CSIDE?: Fetcher, extra: Record<string, unknown> = {}) {
    const { db, raw } = d1(), hash = await sha(TOKEN);
    raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
    raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(hash, Date.now() + 3_600_000);
    const env = { DB: db, APP_ORIGIN: ORIGIN, ...(CSIDE ? { CSIDE } : {}), ...extra };
    let n = 0;
    const rpc = async (method: string, params?: unknown) => (await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: ++n, method, ...(params ? { params } : {}) }) }), env as never)).json()) as { result: { tools?: { name: string; annotations?: Record<string, unknown> }[]; content?: { type: string; text?: string }[]; isError?: boolean; structuredContent?: Record<string, unknown> } };
    return { raw, env, rpc, call: (args: unknown) => rpc('tools/call', { name: 'read_brand_kit', arguments: args }) };
  }
  const box = (sample: unknown = SAMPLE) => {
    const asked: { headers: Headers; body: { loads: { url: string; steps: { eval?: string }[] }[] } }[] = [];
    const CSIDE = { fetch: async (_u: string, init: RequestInit) => { asked.push({ headers: new Headers(init.headers), body: JSON.parse(String(init.body)) }); return Response.json({ outs: [{ ok: true, outputs: [sample], errors: [] }] }); } } as unknown as Fetcher;
    return { CSIDE, asked };
  };

  it('is an eye, read-only and open to the web: off the list on demand where C-Side is set up, and holds the look where it is not', async () => {
    const none = await world();
    expect((await none.rpc('tools/list')).result.tools!.map((t) => t.name)).not.toContain('read_brand_kit');
    expect((await none.call({ url: 'https://example.com/' })).result).toBeUndefined();
    const w = await world(box().CSIDE);
    expect((await w.rpc('tools/list')).result.tools!.map((t) => t.name)).not.toContain('read_brand_kit');
    const cat = JSON.parse((await w.rpc('tools/call', { name: 'find_capabilities', arguments: { kind: 'tools' } })).result.content![0]!.text!) as { on_demand: { name: string }[] };
    expect(cat.on_demand.map((x) => x.name)).toContain('read_brand_kit');
    const t = JSON.parse((await w.rpc('tools/call', { name: 'find_capabilities', arguments: { kind: 'tools', about: 'read_brand_kit' } })).result.content![0]!.text!) as { annotations: Record<string, unknown> };
    expect(t.annotations).toMatchObject({ readOnlyHint: true, openWorldHint: true });
  });

  it('answers a public page with its tokens and a draft Brand Kit, in words an app without structured content can pass on', async () => {
    const b = box(), w = await world(b.CSIDE);
    const r = (await w.call({ url: 'https://example.com/' })).result;
    expect(r.isError).toBeUndefined();
    const said = r.content![0]!.text!;
    expect(said).toMatch(/^Read https:\/\/example\.com\/ at 1280x900 in tiffin's browser: 12 elements, 125 text characters/);
    expect(said).toMatch(/palette by role: background #FFFFFF 73\.1%; text #333333 80%; accent #C85A32/);
    expect(said).toMatch(/fonts: "Beta Sans" 89\.6% of set text, "Alpha Serif" 10\.4% of set text/);
    expect(said).toMatch(/spacing: 8, 12, 16, 24, 32 px; corners: 8, 16, 999 px/);
    // The draft is in the text as JSON, and structured beside it, ready for publish_page's own judgment.
    const json = JSON.parse(said.split('\n').find((l) => l.startsWith('{"brand_kit_id"'))!) as typeof BRAND_KIT_EXAMPLE;
    expect(json).toEqual(r.structuredContent!.brand_kit);
    expect(brandKitErrors(json)).toEqual([]);
    expect(r.structuredContent!.brand_kit).toMatchObject({ brand_kit_id: 'bk_example_com_site', brand_name: 'Example Brand' });
    expect((r.structuredContent!.tokens as { palette: string[] }).palette[0]).toBe('#FFFFFF');
    expect(b.asked[0]!.headers.get('x-box')).toBe('mcp-p1');
    expect(b.asked[0]!.body.loads[0]!.url).toBe('https://example.com/');
  });

  it('refuses a non-public address or one that is not https, and spends no look or box on it', async () => {
    const b = box(), w = await world(b.CSIDE);
    for (const url of ['http://example.com/', 'https://localhost/', 'https://127.0.0.1/', 'https://10.1.2.3/', 'https://example.com:8080/', 'file:///etc/passwd']) {
      const r = (await w.call({ url })).result;
      expect(r.isError, url).toBe(true);
      expect(r.content![0]!.text, url).toMatch(/public https address/);
    }
    expect(b.asked).toEqual([]);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM spend").get()).toEqual({ n: 0 });
  });

  it('counts each read against the person\'s day, like a look', async () => {
    const w = await world(box().CSIDE, { LOOKS_PER_DAY: '1' });
    expect((await w.call({ url: 'https://example.com/' })).result.isError).toBeUndefined();
    const second = (await w.call({ url: 'https://example.org/' })).result;
    expect(second.isError).toBe(true);
    expect(second.content![0]!.text).toContain('Enough pages and clips');
  });

  it('tells a box that is down, and a page with nothing to measure, apart from a page read', async () => {
    const down = await world({ fetch: async () => new Response('', { status: 502 }) } as unknown as Fetcher);
    const r1 = (await down.call({ url: 'https://example.com/' })).result;
    expect(r1.isError).toBe(true);
    expect(r1.content![0]!.text).toMatch(/look of that page could not be read/);
    const empty = await world(box({ ...SAMPLE, bg: [], fg: [] }).CSIDE);
    const r2 = (await empty.call({ url: 'https://example.com/' })).result;
    expect(r2.isError).toBe(true);
    expect(r2.content![0]!.text).toMatch(/showed nothing to measure/);
  });

  it('names the tool and the page check in kind brand where the eyes are listed, and leaves them out where they are not', async () => {
    const withEyes = capabilitiesFor('winter boots', 'brand', true).brand as Record<string, unknown>;
    expect(withEyes.read).toMatch(/read_brand_kit\(\{url\}\).*preview_page\(\{\.\.\. brand_kit\}\).*off_token rows/);
    expect(capabilitiesFor('winter boots', 'brand', false).brand).not.toHaveProperty('read');
    const w = await world(box().CSIDE);
    const r = (await w.rpc('tools/call', { name: 'find_capabilities', arguments: { about: 'winter boots', kind: 'brand' } })).result;
    expect(JSON.parse(r.content![0]!.text!).brand.read).toMatch(/read_brand_kit/);
  });
});
