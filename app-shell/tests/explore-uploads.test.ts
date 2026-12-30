import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { httpsLinks, kindOf, pages } from '../src/page/bundle.js';
import { hygiene } from '../src/make/hygiene.js';
import { GOOGLE_DIR, PRESETS, googleFontFile, googleFontUrls, namedPresets, slugOf, withGoogleHome, withPresets } from '../src/play/googlefonts.js';
import { placeLine, titleOf } from '../src/connector/mcp/place.js';
import { d1 } from './d1.js';

/*
 * Explore-class works copied to tiffin (owner 12-21, nine claude.ai chats): what stopped them that the platform can
 * take. Google Fonts were taken out by hand on every page, data and notices as .txt/.md/.csv/.pdf were refused, a credit
 * link to http:// refused a whole page, and three chats could not tell that the connector named "tiffin" was staging.
 */
const ORIGIN = 'https://staging.tiffin.club';
const MB = 1024 * 1024;

function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type: string }>();
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => {
      const bytes = typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : v instanceof ReadableStream ? new Uint8Array(await new Response(v).arrayBuffer()) : new Uint8Array(v as ArrayBuffer);
      kept.set(k, { bytes, type: o?.httpMetadata?.contentType ?? '' }); return {};
    },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.bytes.length } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept.entries()].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.bytes.length })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    get: async (k: string, opt?: { range?: Headers }) => {
      const o = kept.get(k);
      if (!o) return null;
      const m = /bytes=(\d+)-(\d*)/.exec(opt?.range?.get('range') ?? '');
      const offset = m ? Number(m[1]) : 0, end = m && m[2] ? Number(m[2]) + 1 : o.bytes.length;
      const part = o.bytes.slice(offset, end);
      return { size: o.bytes.length, httpEtag: '"e"', ...(m ? { range: { offset, length: part.length } } : {}), body: new Blob([part]).stream(), text: async () => new TextDecoder().decode(part), httpMetadata: { contentType: o.type } };
    },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

async function world(get: (u: string, i?: RequestInit) => Promise<Response> = async () => new Response('no', { status: 404 })) {
  const shared = d1(), { r2, kept } = bucket();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const jar = new Map<string, string>();
  const go = async (path: string, init: { method?: string; body?: BodyInit; json?: unknown; headers?: Record<string, string> } = {}): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; '), ...init.headers });
    if (init.method && init.method !== 'GET') headers.set('x-tiffin', '1');
    const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.json !== undefined ? { body: JSON.stringify(init.json) } : init.body !== undefined ? { body: init.body } : {}) });
    const r = (await account(req, env as never)) ?? (await pages(req, env, get as never))!;
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await go('/api/me'); await go('/auth/test', { method: 'POST' }); await go('/api/age', { method: 'POST', json: { year: 1990 } }); await go('/api/join', { method: 'POST', json: {} });
  return { go, kept };
}


const CSS2 = 'https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap';
const FILE = 'https://fonts.gstatic.com/s/barlow/v13/7cHpv4kjgoGqM7EPC8E46HsxnA.woff2';
/** Google, as tiffin's fetch sees it: one stylesheet naming one woff2, and the woff2. Counts what it is asked. */
function google(ok = true) {
  const asked: string[] = [];
  const get = async (u: string): Promise<Response> => {
    asked.push(u);
    if (!ok) return new Response('no', { status: 500 });
    if (u.startsWith('https://fonts.googleapis.com/')) return new Response(`@font-face { font-family: 'Barlow'; font-weight: 400; src: url(${FILE}) format('woff2'); }`, { headers: { 'content-type': 'text/css; charset=utf-8' } });
    if (u.startsWith('https://fonts.gstatic.com/')) return new Response(new Uint8Array([119, 79, 70, 50, 1, 2, 3]), { headers: { 'content-type': 'font/woff2' } });
    return new Response('no', { status: 404 });
  };
  return { get, asked };
}
const withLinks = `<!doctype html><html><head><title>T</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${CSS2.replace(/&/g, '&amp;')}">
<style>@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap'); body{font-family:Barlow}</style>
</head><body><a href="http://medicaldecathlon.com/">MSD</a><a href="#top">top</a><script src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js"></script><canvas></canvas><script>fetch('ct.txt')</script></body></html>`;

describe('Google Fonts on a page are kept by tiffin and served from it', () => {
  it('finds a stylesheet by link (with &amp;) and by @import, quoted or not', () => {
    expect(googleFontUrls(withLinks)).toEqual([CSS2]);
    expect(googleFontUrls(`<style>@import url(${CSS2});@import "${CSS2.replace('Barlow', 'Lora')}";</style>`)).toEqual([CSS2, CSS2.replace('Barlow', 'Lora')]);
  });
  it('points the page home, drops the preconnects and keeps each font file once', async () => {
    const { r2, kept } = bucket(), g = google();
    const out = await withGoogleHome(r2, withLinks, g.get);
    expect(out.advice).toEqual([]);
    expect(out.html).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    expect(out.html).toMatch(new RegExp(`<link rel="stylesheet" href="${GOOGLE_DIR}u-[0-9a-f]{24}\\.css">`));
    expect(out.html).toMatch(new RegExp(`@import url\\("${GOOGLE_DIR}u-[0-9a-f]{24}\\.css"\\);`));
    const css = [...kept].find(([k]) => /^fonts\/g\/u-.*\.css$/.test(k))!;
    expect(new TextDecoder().decode(css[1].bytes)).toMatch(new RegExp(`url\\(${GOOGLE_DIR}f/[0-9a-f]{32}\\.woff2\\)`));
    expect([...kept.keys()].filter((k) => k.startsWith('fonts/g/f/'))).toHaveLength(1);
    // The second page asks Google nothing: the stylesheet is kept.
    const again = google();
    expect((await withGoogleHome(r2, withLinks, again.get)).html).toBe(out.html);
    expect(again.asked).toEqual([]);
  });
  it('takes out a stylesheet Google did not give, and says so', async () => {
    const { r2 } = bucket();
    const out = await withGoogleHome(r2, withLinks, google(false).get);
    expect(out.html).not.toContain('fonts.googleapis.com');
    expect(out.advice[0]).toMatch(/fallback typeface/);
  });
  it('reads only Google\'s own stylesheets and font files', async () => {
    const { r2 } = bucket(), g = google();
    const other = '<link rel="stylesheet" href="https://example.com/css2?family=Barlow">';
    expect((await withGoogleHome(r2, other, g.get)).html).toBe(other);
    expect(g.asked).toEqual([]);
  });
});

describe('preset families need only their name', () => {
  it('links a preset a page names in font-family or the font shorthand, not one it only says in words', () => {
    expect(namedPresets('<style>h1{font-family:"Space Grotesk",sans-serif} p{font:600 14px/1.4 Inter, system-ui}</style>')).toEqual(['Space Grotesk', 'Inter']);
    expect(namedPresets('<p>International Inter-city Oswald</p>')).toEqual([]);
    const out = withPresets('<html><head><style>body{font-family:Fraunces}</style></head></html>');
    expect(out).toContain(`<head><link rel="stylesheet" href="${GOOGLE_DIR}fraunces.css">`);
    expect(withPresets(out)).toBe(out);
  });
  it('serves a preset, read from Google the first time, across origins and for a year', async () => {
    const { r2 } = bucket(), g = google();
    const r = (await googleFontFile(r2, `${GOOGLE_DIR}${slugOf('Barlow')}.css`, g.get))!;
    expect(r.status).toBe(200);
    expect(g.asked[0]).toBe(`https://fonts.googleapis.com/css2?family=${PRESETS['Barlow']}&display=swap`);
    expect(r.headers.get('access-control-allow-origin')).toBe('*');
    expect(r.headers.get('cache-control')).toContain('immutable');
    const file = (await r.text()).match(/f\/[0-9a-f]{32}\.woff2/)![0];
    expect((await googleFontFile(r2, GOOGLE_DIR + file, g.get))!.headers.get('content-type')).toBe('font/woff2');
    expect((await googleFontFile(r2, `${GOOGLE_DIR}../../x.css`, g.get))!.status).toBe(404);
    expect((await googleFontFile(r2, `${GOOGLE_DIR}not-a-preset.css`, g.get))!.status).toBe(404);
  });
});

describe('files a page reads or links go up as they are', () => {
  it('takes txt, md, csv, xml, pdf, ttf and otf', () => {
    for (const [n, t] of [['ct.txt', 'text/plain'], ['LICENSE.md', 'text/markdown'], ['runs.csv', 'text/csv'], ['feed.xml', 'application/xml'], ['guide.pdf', 'application/pdf'], ['f/Inter.ttf', 'font/ttf'], ['f/x.otf', 'font/otf']]) expect(kindOf(n)).toMatch(new RegExp('^' + t));
    expect(kindOf('x.html')).toBeNull();
    expect(kindOf('x.exe')).toBeNull();
  });
  it('reads a notice for a secret, and a base64 block of data not', () => {
    const blob = Buffer.alloc(8000, 7).toString('base64') + 'AIzaSyA1234567890abcdefghijklmnopqrstuv';
    expect(hygiene('', [{ name: 'ct.txt', text: blob }]).refuse).toEqual([]);
    expect(hygiene('', [{ name: 'NOTES.md', text: 'key AIzaSyA1234567890abcdefghijklmnopqrstuv' }]).refuse).toHaveLength(1);
  });
});

describe('an http link is made https, not refused', () => {
  it('changes links only, and says which', () => {
    const out = httpsLinks('<a href="http://medicaldecathlon.com/">a</a><a class="x" href=\'http://b.org\'>b</a><img src="http://c.org/x.png"><a href="https://d.org">d</a>');
    expect(out.html).toBe('<a href="https://medicaldecathlon.com/">a</a><a class="x" href=\'https://b.org\'>b</a><img src="http://c.org/x.png"><a href="https://d.org">d</a>');
    expect(out.advice[0]).toContain('http://medicaldecathlon.com/');
  });
});

describe('a copied Explore page publishes whole', () => {
  it('with Google Fonts, an http credit link and its data as .txt, kept as sent for export', async () => {
    const g = google(), w = await world(g.get);
    const r = await w.go('/api/pages', { method: 'POST', json: { subject: 'Spine', title: 'Trajectory Lab', html: withLinks, assets: [{ name: 'ct.txt', base64: Buffer.from(Buffer.alloc(5000, 3).toString('base64')).toString('base64') }, { name: 'LICENSE.md', base64: Buffer.from('CC BY-SA 4.0').toString('base64') }] } });
    const body = await r.json() as { id: string; advice?: string[] };
    expect(r.status).toBe(200);
    expect(body.advice?.join(' ')).toMatch(/made https/);
    const stored = new TextDecoder().decode(w.kept.get(`pages/${body.id}/index.html`)!.bytes);
    expect(stored).not.toMatch(/fonts\.googleapis|http:\/\//);
    expect(new TextDecoder().decode(w.kept.get(`pages/${body.id}/sent.html`)!.bytes)).toBe(withLinks);
    expect(w.kept.get(`pages/${body.id}/assets/ct.txt`)!.type).toMatch(/^text\/plain/);
  });
});

describe('the connector says where it publishes', () => {
  it('names staging as a test twin, and production plainly', () => {
    expect(placeLine('https://staging.tiffin.club')).toMatch(/^This connector publishes to staging\.tiffin\.club, tiffin's staging twin/);
    expect(titleOf('https://staging.tiffin.club')).toBe('tiffin staging');
    expect(titleOf('https://hermes.tiffin.club')).toBe('tiffin hermes');
    expect(placeLine('https://app.tiffin.club')).toBe('This connector publishes to app.tiffin.club. ');
    expect(titleOf('https://app.tiffin.club')).toBe('tiffin');
  });
});

describe('over 30 MB an agent is told how to make it smaller, never to cut it (owner 12-21: 30 MB with compression guidance)', () => {
  it('names the lossless ways and forbids dropping content', async () => {
    const { COMPRESS, PAGE_ALL_MAX } = await import('../src/page/limits.js');
    expect(PAGE_ALL_MAX).toBe(30_000_000);
    for (const w of ['wasm-opt', '.woff2', '.webp', 'gltf-transform', 'cdn.jsdelivr.net', 'source maps']) expect(COMPRESS).toContain(w);
    expect(COMPRESS).toMatch(/Never drop a scene/);
  });
});
