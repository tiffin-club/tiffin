import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { forgetPages, pages, PAGES_A_TIFFIN, withInitialData } from '../src/page/bundle.js';
import { stores } from '../src/store/routes.js';
import { sharedShell } from '../src/page/share.js';
import { d1 } from './d1.js';

const ORIGIN = 'https://staging.tiffin.club';
const HTML = '<!doctype html><html><head><title>Banff</title></head><body><img src="assets/lake.jpg"><script>document.title = String(window.__INITIAL_DATA__.n)</script></body></html>';
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);

/** An R2 bucket in memory that keeps bytes and their content type. */
function bucket() {
  const kept = new Map<string, { bytes: Uint8Array; type: string }>();
  const bytesOf = async (v: unknown): Promise<Uint8Array> => typeof v === 'string' ? new TextEncoder().encode(v) : v instanceof Uint8Array ? v : new Uint8Array(v as ArrayBuffer);
  const r2 = {
    put: async (k: string, v: unknown, o?: { httpMetadata?: { contentType?: string } }) => { kept.set(k, { bytes: await bytesOf(v), type: o?.httpMetadata?.contentType ?? '' }); return {}; },
    list: async (o: { prefix: string }) => ({ objects: [...kept.keys()].filter((k) => k.startsWith(o.prefix)).map((key) => ({ key })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
    get: async (k: string) => {
      const o = kept.get(k);
      return o ? { body: new Blob([o.bytes]).stream(), text: async () => new TextDecoder().decode(o.bytes), arrayBuffer: async () => o.bytes.slice().buffer, httpMetadata: { contentType: o.type } } : null;
    },
  };
  return { r2: r2 as unknown as R2Bucket, kept };
}

/** The web as a page's maker found it: a photo, a page that is not a photo, and a photo too big to keep. */
function web() {
  const asked: string[] = [];
  const get = async (input: string, init?: RequestInit): Promise<Response> => {
    const u = input;
    asked.push(u);
    // An open picture archive answers only a client that names itself (12-20: the largest free one refused tiffin with 403).
    if (u === 'https://archive.example/peak.jpg') return new Headers(init?.headers).get('user-agent')?.includes('tiffin') ? new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } }) : new Response('Please set a user-agent', { status: 403, headers: { 'content-type': 'text/plain' } });
    if (u === 'https://img.example/lake.jpg') return new Response(JPEG, { headers: { 'content-type': 'image/jpeg' } });
    if (u === 'https://img.example/page.html') return new Response('<html>', { headers: { 'content-type': 'text/html' } });
    if (u === 'https://img.example/huge.jpg') return new Response(new Uint8Array(17 * 1024 * 1024), { headers: { 'content-type': 'image/jpeg' } });
    return new Response('no', { status: 404 });
  };
  return { get, asked };
}

/** Two people signed in on staging, sharing one D1 and one bucket; each speaks to the app as the app does. */
async function world() {
  const shared = d1(), { r2, kept } = bucket(), net = web();
  const env = { DB: shared.db, R2: r2, APP_ORIGIN: ORIGIN, STAGING_PASS: 'phrase' };
  const someone = async () => {
    const jar = new Map<string, string>();
    const go = async (path: string, init: { method?: string; body?: unknown; dest?: string; plain?: boolean } = {}): Promise<Response> => {
      const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
      if (init.method && init.method !== 'GET' && !init.plain) headers.set('x-tiffin', '1');
      if (init.dest) headers.set('sec-fetch-dest', init.dest);
      const req = new Request(ORIGIN + path, { method: init.method ?? 'GET', headers, ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}) });
      const r = (await account(req, env as never)) ?? (await pages(req, env, net.get)) ?? (await stores(req, env, []))!;
      for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
      return r;
    };
    await go('/api/me');
    await go('/auth/test', { method: 'POST' });
    await go('/api/age', { method: 'POST', body: { year: 1990 } });
    await go('/api/join', { method: 'POST', body: {} });
    return go;
  };
  return { someone, kept, net, raw: shared.raw, env };
}

type Manifest = { id: string; tiffin: string; title: string; subtitle: string | null; cover: string | null; appUrl: string; updatedAt: number };
const BANFF = { subject: 'Banff trip', title: 'Banff, this week', subtitle: 'Lakes, trails and tables', html: HTML, assets: [{ name: 'lake.jpg', url: 'https://img.example/lake.jpg' }], data: { n: 7 }, cover: 'lake.jpg' };

async function published(w: Awaited<ReturnType<typeof world>>, go: Awaited<ReturnType<Awaited<ReturnType<typeof world>>['someone']>>, title = BANFF.title) {
  const r = await go('/api/pages', { method: 'POST', body: { ...BANFF, title } });
  expect(r.status).toBe(200);
  return (await r.json()) as Manifest;
}

describe('a page is a bundle: its own html, its own files, its own data', () => {
  it('is published in one call and answers with the card a feed shows', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    expect(m.id).toMatch(/^pg_[a-z0-9]{12,}$/);
    expect(m).toMatchObject({ title: 'Banff, this week', subtitle: 'Lakes, trails and tables', cover: `${ORIGIN}/play/${m.id}/assets/lake.jpg`, appUrl: `${ORIGIN}/?p=${m.id}` });
    expect(m.updatedAt).toBeGreaterThan(0);
    // It went into the person's tiffin on that subject, made for it.
    expect(m.tiffin).toBe((w.raw.prepare("SELECT id FROM tracks WHERE subject = 'Banff trip'").get() as { id: string }).id);
    // Besides each version of its data, kept by its hash (tests/runs.test.ts).
    expect([...w.kept.keys()].filter((k) => !k.includes('/data/')).sort()).toEqual([`pages/${m.id}/assets/lake.jpg`, `pages/${m.id}/data.json`, `pages/${m.id}/index.html`]);
    // The card the feed shows; the gates it was judged by are said to the one who published it (tests/upload-gates.test.ts).
    // Where it has problems by screen (devices) is said to the one who published it alone: the card others read has none.
    const { gates: _gates, advice: _advice, about: _about, devices: _devices, ...card } = m as Manifest & { gates?: unknown; advice?: unknown; about?: unknown; devices?: unknown };
    const shown = await (await go(`/api/pages/${m.id}`)).json();
    expect(shown).toMatchObject(card);
    expect(shown).not.toHaveProperty('devices');
  });

  it('brings the pictures home when it is made, so playing it never reaches another site', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    expect(w.net.asked).toEqual(['https://img.example/lake.jpg']);
    const a = await go(`/play/${m.id}/assets/lake.jpg`, { dest: 'image' });
    expect(a.status).toBe(200);
    expect(a.headers.get('content-type')).toBe('image/jpeg');
    expect(a.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await a.arrayBuffer())).toEqual(JPEG);
    expect(w.net.asked).toHaveLength(1);
    expect((await go(`/play/${m.id}/assets/none.jpg`, { dest: 'image' })).status).toBe(404);
  });

  it('takes pictures written into the html as data: addresses out into its own files, each once', async () => {
    const w = await world(), go = await w.someone();
    const b64 = btoa(String.fromCharCode(...JPEG)), photo = `data:image/jpeg;base64,${b64}`;
    // An album page of twelve photos inline, as an agent sent it (12-09): far over 2 MB as html, fine as files.
    const big = (i: number) => btoa(String.fromCharCode(...JPEG) + String.fromCharCode(i).repeat(240_000));
    const html = `<!doctype html><html><body><img src="${photo}"><div style="background:url('${photo}')"></div>${Array.from({ length: 11 }, (_, i) => `<img src="data:image/jpeg;base64,${big(i)}">`).join('')}</body></html>`;
    expect(html.length).toBeGreaterThan(2 * 1024 * 1024);
    const r = await go('/api/pages', { method: 'POST', body: { subject: 'Music editions', title: 'Day01', html } });
    expect(r.status).toBe(200);
    const m = (await r.json()) as Manifest;
    const kept = new TextDecoder().decode(w.kept.get(`pages/${m.id}/index.html`)!.bytes);
    expect(kept).not.toContain('data:image');
    expect(kept).toContain('<img src="assets/inline-1.jpg">');
    expect(kept).toContain("url('assets/inline-1.jpg')");
    expect(new Uint8Array(w.kept.get(`pages/${m.id}/assets/inline-1.jpg`)!.bytes)).toEqual(JPEG);
    expect([...w.kept.keys()].filter((k) => k.includes('/assets/'))).toHaveLength(12);
  });

  it('plays with its tiffin\'s kit in the data, whatever the data says, and keeps none of it', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    const kit = { ground: '#141416', surface: '#F4EFE6', ink: '#F4EFE6', accent: '#D91E2A', accentSoft: '#3A1A1E', fontDisplay: 'Oswald', badgeLabel: 'FCS', crestUrl: null };
    w.raw.prepare('UPDATE tracks SET kit = ? WHERE id = ?').run(JSON.stringify({ palette: ['#111111', '#eeeeee'], type: { display: 'A', text: 'B' }, motif: 'm', ...kit }), m.tiffin);
    // An agent that writes its own kit into the data is not heard: the data is kept without it.
    expect((await go(`/api/pages/${m.id}/data`, { method: 'PATCH', body: { n: 8, kit: { ...kit, accent: '#000000' } } })).status).toBe(200);
    expect(JSON.parse(new TextDecoder().decode(w.kept.get(`pages/${m.id}/data.json`)!.bytes))).toEqual({ n: 8 });
    const html = await (await go(`/play/${m.id}`, { dest: 'iframe' })).text();
    expect(html).toContain(`"kit":${JSON.stringify(kit)}`);
    expect(html).not.toContain('#000000');
  });

  it('plays with its data already in it, from its own files only', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    const r = await go(`/play/${m.id}`, { dest: 'iframe' });
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('window.__INITIAL_DATA__={"n":7}');
    expect(html).toMatch(new RegExp(`<base href="/play/${m.id}/~v[0-9a-f]{10}/">`)); // stamped by its files (link.ts filesAt)
    expect(html.indexOf('__INITIAL_DATA__')).toBeLessThan(html.indexOf('<title>'));
    const csp = r.headers.get('content-security-policy')!;
    expect(csp).toContain('sandbox allow-scripts');
    expect(csp).toContain(`img-src data: blob: ${ORIGIN}/play/${m.id}/`);
    expect(csp).toContain(`media-src data: blob: ${ORIGIN}/play/${m.id}/`);
    expect(csp).not.toMatch(/img-src[^;]* https:(;|\s|$)/);
    expect(csp).toContain('connect-src blob: data:');
    // Opened by itself, it is sent to the app, which opens this page, not the first screen.
    const opened = await go(`/play/${m.id}`, { dest: 'document' });
    expect(opened.status).toBe(302);
    expect(opened.headers.get('location')).toBe(`${ORIGIN}/?p=${m.id}`);
    expect((await go('/play/pg_nothinghere00')).status).toBe(404);
  });

  it('keeps data that says it ends a script from ending one', () => {
    const out = withInitialData('<html><head></head><body></body></html>', { t: '</script><script>alert(1)</script>', u: '\u2028' });
    expect(out).not.toContain('</script><script>alert(1)');
    expect(out).toContain('\\u003c/script');
    expect(out).toContain('\\u2028');
  });

  // The upload pivot (2026-12-19): a web app built by a bundler goes up whole, and plays from its own files only.
  it('takes a built web app whole, its script chunks, styles and SVG, and plays it from its own files', async () => {
    const w = await world(), go = await w.someone();
    const b64 = (t: string): string => btoa(t);
    // Vite's default build writes /assets/... into its html: on a played page that would be the app's files.
    const html = '<!doctype html><html><head><script type="module" crossorigin src="/assets/index-Ds9f.js"></script><link rel="stylesheet" href="./assets/index.CKt.css"></head><body><img src="/assets/note.svg" alt=""><canvas></canvas></body></html>';
    const r = await go('/api/pages', { method: 'POST', body: { subject: 'Beep Bars', title: 'Beep Bars', html, assets: [
      { name: 'index-Ds9f.js', base64: b64("import { notes } from './notes-a1.js'; console.log(notes);") },
      { name: 'notes-a1.js', base64: b64('export const notes = [440];') },
      { name: 'index.CKt.css', base64: b64('body{margin:0}') },
      { name: 'note.svg', base64: b64('<svg xmlns="http://www.w3.org/2000/svg"></svg>') },
    ] } });
    expect(r.status).toBe(200);
    const m = (await r.json()) as Manifest;
    const played = await go(`/play/${m.id}`, { dest: 'iframe' });
    const page = await played.text();
    expect(page).toContain('src="assets/index-Ds9f.js"');
    expect(page).toContain('href="assets/index.CKt.css"');
    expect(page).toContain('src="assets/note.svg"');
    // Its own files, and no one else's: the CSP names this page's own place for scripts and styles.
    const csp = played.headers.get('content-security-policy')!;
    const own = `${ORIGIN}/play/${m.id}/`;
    expect(csp).toMatch(new RegExp(`script-src [^;]*${own.replace(/[/.]/g, '\\$&')}`));
    expect(csp).toMatch(new RegExp(`style-src [^;]*${own.replace(/[/.]/g, '\\$&')}`));
    expect(csp).toContain("connect-src blob: data: " + own);
    // Served by itself, a script runs nothing: sandboxed, and typed as what it is.
    const js = await go(`/play/${m.id}/assets/notes-a1.js`, { dest: 'script' });
    expect(js.headers.get('content-type')).toBe('text/javascript');
    expect(js.headers.get('content-security-policy')).toBe("sandbox; default-src 'none'");
  });

  // The platform's promise: an upload can be taken out as it was sent, whole, at any time (src/page/export.ts).
  it('exports a page to its owner as it was sent, html and every file, as a zip; to nobody else', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const html = '<!doctype html><html><head><script type="module" src="/assets/app.js"></script></head><body><canvas></canvas></body></html>';
    const m = (await (await go('/api/pages', { method: 'POST', body: { subject: 'Beep Bars', title: 'Beep Bars!', html, assets: [{ name: 'app.js', base64: btoa('console.log(1)') }], data: { n: 1 } } })).json()) as Manifest;
    expect((await other(`/api/pages/${m.id}/export`)).status).toBe(403);
    const r = await go(`/api/pages/${m.id}/export`);
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('application/zip');
    expect(r.headers.get('content-disposition')).toBe('attachment; filename="beep-bars.zip"');
    const { mkdtempSync, writeFileSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path'), { execFileSync } = await import('node:child_process');
    const f = join(mkdtempSync(join(tmpdir(), 'export-')), 'p.zip');
    writeFileSync(f, new Uint8Array(await r.arrayBuffer()));
    const read = JSON.parse(execFileSync('python3', ['-c', 'import sys,zipfile,json; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; print(json.dumps({n: z.read(n).decode() for n in z.namelist()}))', f]).toString()) as Record<string, string>;
    // As sent: its /assets/ path as the maker wrote it, not as tiffin rewrote it to play.
    expect(read).toEqual({ 'index.html': html, 'assets/app.js': 'console.log(1)', 'data.json': '{"n":1}' });
  });

  it('names itself when it brings a file, so an archive that answers only named clients gives the picture', async () => {
    const w = await world(), go = await w.someone();
    const r = await go('/api/pages', { method: 'POST', body: { ...BANFF, assets: [{ name: 'peak.jpg', url: 'https://archive.example/peak.jpg' }], cover: 'peak.jpg' } });
    expect(r.status).toBe(200);
  });

  it('refuses what a page must not carry, and keeps nothing of it', async () => {
    const w = await world(), go = await w.someone();
    const bad = async (body: unknown) => { const r = await go('/api/pages', { method: 'POST', body }); return [r.status, ((await r.json()) as { error: string }).error]; };
    // A script is a page's own file since the upload pivot, but an address that answers with a picture is not one.
    expect(await bad({ ...BANFF, assets: [{ name: 'three.js', url: 'https://img.example/lake.jpg' }], cover: 'three.js' })).toEqual([400, 'ASSET_UNREADABLE']);
    expect(await bad({ ...BANFF, assets: [{ name: 'a..js', base64: btoa('1') }] })).toEqual([400, 'BAD_ASSET']);
    expect(await bad({ ...BANFF, assets: [{ name: '../x.jpg', url: 'https://img.example/lake.jpg' }], cover: '../x.jpg' })).toEqual([400, 'BAD_ASSET']);
    expect(await bad({ ...BANFF, assets: [{ name: 'a.jpg', url: 'http://img.example/lake.jpg' }], cover: 'a.jpg' })).toEqual([400, 'BAD_ASSET']);
    expect(await bad({ ...BANFF, assets: [{ name: 'a.jpg', url: 'https://10.0.0.1/lake.jpg' }], cover: 'a.jpg' })).toEqual([400, 'BAD_ASSET']);
    expect(await bad({ ...BANFF, assets: [{ name: 'a.jpg', url: 'https://img.example/page.html' }], cover: 'a.jpg' })).toEqual([400, 'ASSET_UNREADABLE']);
    expect(await bad({ ...BANFF, assets: [{ name: 'a.jpg', url: 'https://img.example/gone.jpg' }], cover: 'a.jpg' })).toEqual([400, 'ASSET_UNREADABLE']);
    expect(await bad({ ...BANFF, assets: [{ name: 'a.jpg', url: 'https://img.example/huge.jpg' }], cover: 'a.jpg' })).toEqual([400, 'ASSET_TOO_BIG']);
    expect(await bad({ ...BANFF, cover: 'other.jpg' })).toEqual([400, 'BAD_COVER']);
    expect(await bad({ ...BANFF, title: '' })).toEqual([400, 'BAD_TITLE']);
    expect(await bad({ ...BANFF, html: '' })).toEqual([400, 'BAD_HTML']);
    expect(await bad({ ...BANFF, html: 'x'.repeat(10_000_000 + 1) })).toEqual([400, 'BAD_HTML']);
    expect(w.kept.size).toBe(0);
    expect((await go('/api/pages', { method: 'POST', body: BANFF, plain: true })).status).toBe(403);
  });

  // Spec 12-16: a person's own uploads, twenty a day (the day's forty pages are for all its makers together).
  it('a person uploads twenty pages a day; the twenty-first is refused and nothing of it is kept', async () => {
    const w = await world(), go = await w.someone();
    for (let i = 0; i < 20; i++) expect((await go('/api/pages', { method: 'POST', body: { ...BANFF, title: `Banff ${i}` } })).status).toBe(200);
    const before = w.kept.size;
    const r = await go('/api/pages', { method: 'POST', body: BANFF });
    expect([r.status, ((await r.json()) as { error: string }).error]).toEqual([429, 'UPLOAD_LIMIT']);
    expect(w.kept.size).toBe(before);
  });

  // Spec 12-16: the house takes a page down (abuse, a rights claim) by setting disabled_at; the page is gone from that
  // moment everywhere it could be reached, for its maker too, and nothing of it is deleted, so it can be put back.
  it('a page the house takes down is gone at once: it plays nowhere, no file of it is served, no feed or link shows it', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    await go(`/api/pages/${m.id}/lounge`, { method: 'POST', body: { on: true } });
    w.raw.prepare('UPDATE pages SET disabled_at = ? WHERE id = ?').run(Date.now(), m.id);
    expect((await go(`/play/${m.id}`, { dest: 'iframe' })).status).toBe(404);
    expect((await other(`/play/${m.id}/assets/lake.jpg`)).status).toBe(404);
    expect((await go(`/api/pages/${m.id}`)).status).toBe(404);
    expect((await go(`/api/pages/${m.id}/lounge`, { method: 'POST', body: { on: true } })).status).toBe(404);
    const feed = async (who: typeof go, tab: string) => ((await (await who(`/api/feed?tab=${tab}`)).json()) as { pages: { id: string }[] }).pages.map((p) => p.id);
    expect(await feed(go, 'mine')).not.toContain(m.id);
    expect(await feed(other, 'lounge')).not.toContain(m.id);
    expect(await sharedShell('<html><head></head><body></body></html>', w.env.DB, m.id, ORIGIN)).toBeNull();
    expect(w.kept.has(`pages/${m.id}/index.html`)).toBe(true);
    w.raw.prepare('UPDATE pages SET disabled_at = NULL WHERE id = ?').run(m.id);
    expect((await go(`/play/${m.id}`, { dest: 'iframe' })).status).toBe(200);
  });

  it('takes its data again without its html: only data.json changes, and only its maker may change it', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    const html = w.kept.get(`pages/${m.id}/index.html`)!.bytes;
    expect((await other(`/api/pages/${m.id}/data`, { method: 'PATCH', body: { n: 9 } })).status).toBe(403);
    const r = await go(`/api/pages/${m.id}/data`, { method: 'PATCH', body: { n: 8 } });
    expect(r.status).toBe(200);
    expect(((await r.json()) as Manifest).updatedAt).toBeGreaterThanOrEqual(m.updatedAt);
    expect(w.kept.get(`pages/${m.id}/index.html`)!.bytes).toBe(html);
    expect(await (await go(`/play/${m.id}`, { dest: 'iframe' })).text()).toContain('window.__INITIAL_DATA__={"n":8}');
  });

  it('marks what came in since its person last looked, for them alone, and only once they looked', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const day1 = { asOf: '2026-12-08', items: [{ title: 'A', source: 'https://a.example/1' }] };
    const day2 = { asOf: '2026-12-09', items: [{ title: 'B', source: 'https://a.example/2' }, ...day1.items] };
    const m = (await (await go('/api/pages', { method: 'POST', body: { ...BANFF, data: day1 } })).json()) as Manifest;
    const play = async (g: typeof go) => { const r = await g(`/play/${m.id}`, { dest: 'iframe' }); expect(r.headers.get('cache-control')).toContain('private'); return r.text(); };
    const load = async (g: typeof go) => ((await (await g(`/api/pages/${m.id}/load`)).json()) as { data: { items: { fresh?: true }[] } }).data;
    // Served, it is not yet looked at: nothing is recorded until the app says the person moved on from it.
    expect(await play(go)).toContain(`window.__INITIAL_DATA__=${JSON.stringify(day1)}`);
    expect((await go(`/api/pages/${m.id}/seen`, { method: 'POST', plain: true })).status).toBe(403);
    expect((await go(`/api/pages/${m.id}/seen`, { method: 'POST' })).status).toBe(200);
    expect((await go(`/api/pages/${m.id}/data`, { method: 'PATCH', body: { ...day2, items: [{ ...day2.items[0], fresh: true }, ...day1.items] } })).status).toBe(200);
    // The agent's own "fresh" is taken off: what is fresh is the app's to say, person by person.
    expect(JSON.parse(new TextDecoder().decode(w.kept.get(`pages/${m.id}/data.json`)!.bytes))).toEqual(day2);
    expect(await play(go)).toContain('"title":"B","source":"https://a.example/2","fresh":true}');
    expect((await load(go)).items.map((i) => i.fresh)).toEqual([true, undefined]);
    // Someone who never looked, once it plays for them (the Lounge, src/page/link.ts), sees nothing marked.
    w.raw.prepare('UPDATE pages SET lounge_at = 1').run();
    expect((await load(other)).items.map((i) => i.fresh)).toEqual([undefined, undefined]);
    await go(`/api/pages/${m.id}/seen`, { method: 'POST' });
    expect((await load(go)).items.map((i) => i.fresh)).toEqual([undefined, undefined]);
    expect((await go('/api/pages/pg_nothinghere00/seen', { method: 'POST' })).status).toBe(404);
  });

  it('keeps what each person did on it between visits, theirs alone', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    const load = async (g: typeof go) => (await (await g(`/api/pages/${m.id}/load`)).json()) as { data: unknown; mine: Record<string, unknown> };
    expect(await load(go)).toEqual({ data: { n: 7 }, mine: {} });
    expect((await go(`/api/pages/${m.id}/action`, { method: 'POST', body: { set: { saved: ['Lake Louise'] } } })).status).toBe(200);
    await go(`/api/pages/${m.id}/action`, { method: 'POST', body: { set: { day: 2 } } });
    expect((await load(go)).mine).toEqual({ saved: ['Lake Louise'], day: 2 });
    w.raw.prepare('UPDATE pages SET lounge_at = 1').run();
    expect((await load(other)).mine).toEqual({});
    expect((await go(`/api/pages/${m.id}/action`, { method: 'POST', body: { set: { big: 'x'.repeat(17 * 1024) } } })).status).toBe(413);
    expect((await go(`/api/pages/${m.id}/action`, { method: 'POST', body: { set: 'no' } })).status).toBe(400);
  });

  it('takes what its person says from inside it into the tiffin\'s alignment, with where the page stood; not from someone it was shared with', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    expect((await go(`/api/pages/${m.id}/feedback`, { method: 'POST', body: { note: 'More quiet lakes, fewer crowds', state: { day: 2 } } })).status).toBe(200);
    expect((await go(`/api/pages/${m.id}/feedback`, { method: 'POST', body: { note: '' } })).status).toBe(400);
    expect((await other(`/api/pages/${m.id}/feedback`, { method: 'POST', body: { note: 'mine' } })).status).toBe(403);
    expect(w.raw.prepare('SELECT track_id, who, text, page_id, state FROM alignment').all()).toEqual([{ track_id: m.tiffin, who: 'person', text: 'More quiet lakes, fewer crowds', page_id: m.id, state: '{"day":2}' }]);
  });

  it('goes into a tiffin that is the person\'s, by id, and a second page into the same subject joins it', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    const again = (await (await go('/api/pages', { method: 'POST', body: { ...BANFF, subject: undefined, tiffin: m.tiffin } })).json()) as Manifest;
    expect(again.tiffin).toBe(m.tiffin);
    expect(((await (await go('/api/pages', { method: 'POST', body: { ...BANFF, subject: 'banff  TRIP' } })).json()) as Manifest).tiffin).toBe(m.tiffin);
    expect(await (await other('/api/pages', { method: 'POST', body: { ...BANFF, subject: undefined, tiffin: m.tiffin } })).json()).toEqual({ error: 'NO_TIFFIN' });
    expect(await (await go('/api/pages', { method: 'POST', body: { ...BANFF, subject: undefined } })).json()).toEqual({ error: 'BAD_TIFFIN' });
  });

  it('keeps what a page cost, as its maker reports it, and tells it to nobody else', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const r = await go('/api/pages', { method: 'POST', body: { ...BANFF, meta: { model: 'gpt-5', turns: 6, tokens_in: 90000, tokens_out: 12000, cost_usd: 0.42, ms: 63000, first_ms: 21000, first_pass: false, extra: 'x' } } });
    const m = (await r.json()) as Manifest;
    // A model name the provider gave, as it gave it, with no price of tiffin's guessed for it; the app's own price is the one it said.
    expect(await (await go(`/api/pages/${m.id}/meta`)).json()).toMatchObject({ source: 'person', reported: true, models: ['gpt-5'], turns: 6, tokens: { in: 90000, out: 12000 }, listUsd: 0.42, costUsd: null, ms: 63000, firstMs: 21000, enriched: true });
    expect((await other(`/api/pages/${m.id}/meta`)).status).toBe(403);
    // What is not a number or a name is left out, never kept.
    const odd = (await (await go('/api/pages', { method: 'POST', body: { ...BANFF, title: 'Banff, again', meta: { model: '<script>', turns: -3, tokens_in: 'many', ms: 1e12 } } })).json()) as Manifest;
    expect(await (await go(`/api/pages/${odd.id}/meta`)).json()).toMatchObject({ models: [], turns: null, tokens: null, ms: null });
  });

  it('forgets every bundle of a person when their data goes', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    const who = (w.raw.prepare('SELECT made_by FROM pages WHERE id = ?').get(m.id) as { made_by: string }).made_by;
    expect(await forgetPages(w.env, who)).toBe(1);
    expect([...w.kept.keys()]).toEqual([]);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages').get()).toEqual({ n: 0 });
    expect((await go(`/play/${m.id}`, { dest: 'iframe' })).status).toBe(404);
  });

  it('is in its maker\'s Mine, and nobody else\'s', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    const mine = async (g: typeof go) => ((await (await g('/api/feed?tab=mine')).json()) as { pages: { id: string; title: string }[] }).pages;
    expect((await mine(go))[0]).toMatchObject({ id: m.id, title: 'Banff, this week', tiffin: 'Banff trip' });
    expect((await mine(other)).some((p) => p.id === m.id)).toBe(false);
  });

  it('carries its picture to Mine, so its card shows the page and not a blank tint (iPhone, 12-13)', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    const got = ((await (await go('/api/feed?tab=mine')).json()) as { pages: { id: string; cover?: string }[] }).pages.find((p) => p.id === m.id);
    expect(got?.cover).toBe(`/play/${m.id}/assets/lake.jpg`);
  });

  it('asks a person to sign in before it keeps anything of theirs', async () => {
    const w = await world(), go = await w.someone();
    const m = await published(w, go);
    for (const path of ['/api/pages', `/api/pages/${m.id}/feedback`]) {
      const r = await pages(new Request(ORIGIN + path, { method: 'POST', headers: { 'x-tiffin': '1' }, body: '{}' }), w.env, w.net.get);
      expect(r?.status).toBe(401);
    }
    // P0-3 (12-21): load and action answer by whether the page plays for nobody; this one is its maker's, so neither is there.
    expect((await pages(new Request(ORIGIN + `/api/pages/${m.id}/action`, { method: 'POST', headers: { 'x-tiffin': '1' }, body: '{}' }), w.env, w.net.get))?.status).toBe(404);
    expect((await pages(new Request(ORIGIN + `/api/pages/${m.id}/load`), w.env, w.net.get))?.status).toBe(404);
  });
});

describe('every tiffin on the rail, and a deep link to any page', () => {
  /** 13 tiffins and 20 pages of one person: the first 7 hold two pages each, the rest one; the newest are the last. */
  async function thirteen() {
    const w = await world(), go = await w.someone();
    const person = (w.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    let at = 1;
    for (let t = 0; t < 13; t++) {
      w.raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(`tr_${t}`, person, `k${t}`, `Tiffin ${t + 1}`);
      for (let k = 0; k < (t < 7 ? 2 : 1); k++) w.raw.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, color, made_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)').run(`pg_t${t}k${k}aaaaaaaaaa`, `tr_${t}`, person, `Page ${k + 1} of ${t + 1}`, '#223344', at, at++);
    }
    return { w, go, person };
  }
  it('Mine carries a page of each of 13 tiffins, not only the newest twelve pages', async () => {
    const { go } = await thirteen();
    const { pages: got } = (await (await go('/api/feed?tab=mine')).json()) as { pages: { id: string; tiffin: string }[] };
    expect(new Set(got.map((p) => p.tiffin)).size).toBe(13);
    expect(got).toHaveLength(20);
    expect(got[0]!.tiffin).toBe('Tiffin 13');
  });
  it('a tiffin of many pages brings its newest dozen, so one tiffin does not crowd out the rest', async () => {
    const { w, go, person } = await thirteen();
    for (let k = 2; k < 30; k++) w.raw.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, color, made_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)').run(`pg_t0k${k}bbbbbbbbbb`, 'tr_0', person, `More ${k}`, '#223344', 100 + k, 100 + k);
    const { pages: got } = (await (await go('/api/feed?tab=mine')).json()) as { pages: { id: string; tiffin: string }[] };
    expect(got.filter((p) => p.tiffin === 'Tiffin 1')).toHaveLength(PAGES_A_TIFFIN);
    expect(new Set(got.map((p) => p.tiffin)).size).toBe(13);
  });
  it('more pages than D1 binds to one query still load, every query asking for 100 values or fewer', async () => {
    const { w, go, person } = await thirteen();
    for (let t = 13; t < 40; t++) {
      w.raw.prepare('INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES (?, ?, ?, ?, 1, 1)').run(`tr_${t}`, person, `k${t}`, `Tiffin ${t + 1}`);
      for (let k = 0; k < 5; k++) w.raw.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, color, made_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)').run(`pg_t${t}k${k}cccccccccc`, `tr_${t}`, person, `P ${k}`, '#223344', 200 + t * 5 + k, 1);
    }
    const prepare = w.env.DB.prepare.bind(w.env.DB);
    let most = 0;
    (w.env.DB as { prepare: unknown }).prepare = (q: string) => { const st = prepare(q); const bind = st.bind.bind(st); return Object.assign(st, { bind: (...v: unknown[]) => { most = Math.max(most, v.length); return bind(...v); } }); };
    const r = await go('/api/feed?tab=mine');
    expect(r.status).toBe(200);
    const { pages: got } = (await r.json()) as { pages: { tiffin: string }[] };
    expect(got.length).toBeGreaterThan(100);
    expect(new Set(got.map((p) => p.tiffin)).size).toBe(40);
    expect(most).toBeLessThanOrEqual(100);
  });
  it('one tiffin alone brings as many pages as Mine did before', async () => {
    const w = await world(), go = await w.someone();
    const person = (w.raw.prepare('SELECT id FROM people').get() as { id: string }).id;
    w.raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_one', ?, 'one', 'One', 1, 1)").run(person);
    for (let k = 0; k < 15; k++) w.raw.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, color, made_at, updated_at) VALUES (?, ?, ?, ?, NULL, ?, ?, ?)').run(`pg_one${k}dddddddddd`, 'tr_one', person, `P ${k}`, '#223344', k + 1, 1);
    const { pages: got } = (await (await go('/api/feed?tab=mine')).json()) as { pages: unknown[] };
    expect(got).toHaveLength(12);
  });
  it('a page asked for by its id tells its maker which tiffin it is in, and no one else', async () => {
    const { w, go } = await thirteen();
    expect(await (await go('/api/pages/pg_t12k0aaaaaaaaaa')).json()).toMatchObject({ id: 'pg_t12k0aaaaaaaaaa', own: { tiffin: 'Tiffin 13', color: '#223344', title: 'Page 1 of 13' } });
    const other = await w.someone();
    expect(((await (await other('/api/pages/pg_t12k0aaaaaaaaaa')).json()) as { own?: unknown }).own).toBeUndefined();
  });
});

/*
 * Owner spec 12-13: the owner hides or deletes a page, and sees how it was made. Hiding takes it out of Mine and can be
 * taken back; deleting (after the app's ten seconds to undo) takes it whole, its files with it. Nobody else may do either,
 * nor read how it was made. A model the app's own agent used is never named to anyone.
 */
/*
 * Owner 12-13: the rail's tray sends the person's own page from Mine to the Lounge, where what people publish gathers;
 * sharing a link out of the app moved to More. Only the owner sends or takes it back; a hidden page is not in the Lounge.
 */
describe('the owner sends a page from Mine to the Lounge', () => {
  const feedOf = async (go: (p: string) => Promise<Response>, tab: string) => ((await (await go(`/api/feed?tab=${tab}`)).json()) as { pages: { id: string; lounge?: true }[] }).pages;
  it('it shows in everyone\'s Lounge, first; nobody else may send it; taken back, it leaves', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    expect((await feedOf(other, 'lounge')).map((p) => p.id)).not.toContain(m.id);
    expect((await other(`/api/pages/${m.id}/lounge`, { method: 'POST', body: { on: true } })).status).toBe(403);
    expect(await (await go(`/api/pages/${m.id}/lounge`, { method: 'POST', body: { on: true } })).json()).toEqual({ ok: true, lounge: 'in', spins: true });
    expect((await feedOf(other, 'lounge'))[0]!.id).toBe(m.id);
    expect((await feedOf(go, 'mine')).find((p) => p.id === m.id)?.lounge).toBe(true);
    // Hidden from Mine (D3), it leaves Mine alone: the Lounge keeps it, and its owner is told it is hidden.
    await go(`/api/pages/${m.id}/hide`, { method: 'POST', body: {} });
    expect((await feedOf(other, 'lounge')).map((p) => p.id)).toContain(m.id);
    expect((await feedOf(go, 'mine')).map((p) => p.id)).not.toContain(m.id);
    expect(((await (await go(`/api/pages/${m.id}`)).json()) as { own?: { hidden?: true } }).own?.hidden).toBe(true);
    expect(((await (await other(`/api/pages/${m.id}`)).json()) as { own?: unknown }).own).toBeUndefined();
    await go(`/api/pages/${m.id}/hide`, { method: 'POST', body: { hidden: false } });
    expect((await feedOf(go, 'mine')).map((p) => p.id)).toContain(m.id);
    expect(((await (await go(`/api/pages/${m.id}`)).json()) as { own?: { hidden?: true } }).own?.hidden).toBeUndefined();
    expect((await go(`/api/pages/${m.id}/lounge`, { method: 'POST', body: { on: false } })).status).toBe(200);
    expect((await feedOf(other, 'lounge')).map((p) => p.id)).not.toContain(m.id);
    expect((await feedOf(go, 'mine')).find((p) => p.id === m.id)?.lounge).toBeUndefined();
  });
  it('Focus\'s rail sends Mine\'s own pages, and Share has its own mark', async () => {
    const { readFileSync } = await import('node:fs');
    const src = (f: string) => readFileSync(new URL(`../web/src/${f}`, import.meta.url), 'utf8');
    expect(src('App.tsx')).toMatch(/const own = page && on === 'mine' && page\.id\.startsWith\('pg_'\) && !page\.kept;/);
    expect(src('App.tsx')).toMatch(/publish=\{own && !page.journal \? placeOf\(page\) : undefined\}/);
    expect(src('Rail.tsx')).toMatch(/p\.on \? 'In the Lounge' : p\.goes \? 'Going to the Lounge. Tap to stop' : p\.waits \? 'Going to the Lounge' : p\.asks \? 'Kept in Mine\. Tap to send' : 'Send to the Lounge'/);
    expect(src('Rail.tsx')).toMatch(/aria-label="Share" title="Share" onClick=\{onShare\}>\{shared \? <Check \/> : <Share size=\{26\} \/>\}<\/button>/);
  });
});

describe('the owner hides or deletes a page, and sees how it was made', () => {
  const mine = async (go: (p: string) => Promise<Response>) => ((await (await go('/api/feed?tab=mine')).json()) as { pages: { id: string }[] }).pages.map((p) => p.id);
  it('hides a page from Mine, and shows it again; nobody else may', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    expect((await other(`/api/pages/${m.id}/hide`, { method: 'POST', body: {} })).status).toBe(403);
    expect((await go(`/api/pages/${m.id}/hide`, { method: 'POST', body: {} })).status).toBe(200);
    expect(await mine(go)).not.toContain(m.id);
    expect((await go(`/api/pages/${m.id}/hide`, { method: 'POST', body: { hidden: false } })).status).toBe(200);
    expect(await mine(go)).toContain(m.id);
  });
  it('deletes a page into the Trash, and erases it whole with its files on Delete forever; nobody else may', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    const keep = await published(w, go, 'Banff, kept');
    expect((await other(`/api/pages/${m.id}`, { method: 'DELETE' })).status).toBe(403);
    expect([...w.kept.keys()].some((k) => k.startsWith(`pages/${m.id}/`))).toBe(true);
    expect((await go(`/api/pages/${m.id}`, { method: 'DELETE' })).status).toBe(200);
    // Delete puts it in the Trash (P0-3): dark everywhere, nothing of it touched; Delete forever erases it whole.
    expect((await go(`/api/pages/${m.id}`)).status).toBe(404);
    expect([...w.kept.keys()].some((k) => k.startsWith(`pages/${m.id}/`))).toBe(true);
    expect((await other(`/api/pages/${m.id}/forever`, { method: 'DELETE' })).status).toBe(403);
    expect((await go(`/api/pages/${m.id}/forever`, { method: 'DELETE' })).status).toBe(200);
    expect(w.raw.prepare('SELECT COUNT(*) AS n FROM pages WHERE id = ?').get(m.id)).toEqual({ n: 0 });
    expect([...w.kept.keys()].filter((k) => k.startsWith(`pages/${m.id}/`))).toEqual([]);
    // The other page, and its files, stay.
    expect([...w.kept.keys()].some((k) => k.startsWith(`pages/${keep.id}/`))).toBe(true);
    expect(await mine(go)).toContain(keep.id);
  });
  it('how a page was made is its owner\'s alone: anyone else is refused', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    expect((await other(`/api/pages/${m.id}/meta`)).status).toBe(403);
  });
  it('a page the app\'s own agent made is said to be measured, and names no model', async () => {
    const { madeByLine } = await import('../web/src/madeby.js');
    const at = Date.UTC(2026, 11, 13, 9, 5);
    expect(madeByLine({ source: 'app', models: ['claude-opus-5-5'], costUsd: 0.0123, listUsd: 0.0123, ms: 42000, reported: false, at })).not.toMatch(/claude|opus|gpt|gemini/i);
    expect(madeByLine({ source: 'app', models: [], costUsd: 0.0123, listUsd: 0.0123, ms: 42000, reported: false, at })).toMatch(/^Made by tiffin · .* · 42 s · \$0\.012 measured$/);
    expect(madeByLine({ source: 'chatgpt', models: ['gpt-5'], costUsd: null, listUsd: 0.42, ms: 63000, reported: true, at })).toMatch(/^Made by ChatGPT · GPT-5 · .* · 63 s · \$0\.42 as ChatGPT reported$/);
    expect(madeByLine({ source: 'hermes', models: [], costUsd: null, listUsd: null, ms: null, reported: true, at })).toMatch(/^Made by Hermes · [^·]+$/);
  });
});

/*
 * Review 12-13: More showed Hide and Delete over a page that was not the person's (a house page, someone else's), because
 * the app took the meta's 404 for its own. Ownership is what the page itself says to its maker alone (`own`).
 */
describe('the owner\'s rows show on the owner\'s page alone', () => {
  it('a page that is not the person\'s, or that is not there, has no owner rows', async () => {
    const { ownerView } = await import('../web/src/madeby.js');
    const made = { source: 'app', models: [], costUsd: 0.01, listUsd: 0.01, ms: 1000, reported: false, at: 1 };
    expect(ownerView({ ok: false }, { ok: false, status: 404 })).toBeNull();
    expect(ownerView({ ok: true }, { ok: false, status: 403 })).toBeNull();
    expect(ownerView({ ok: true, own: { tiffin: 'Sea' } }, { ok: false, status: 404 })).toEqual({ made: null });
    expect(ownerView({ ok: true, own: { tiffin: 'Sea' } }, { ok: true, status: 200, body: made })).toEqual({ made });
  });
  it('a stranger reading a page is not told it is theirs', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    expect(await (await go(`/api/pages/${m.id}`)).json()).toHaveProperty('own');
    expect(await (await other(`/api/pages/${m.id}`)).json()).not.toHaveProperty('own');
  });
});

/*
 * Owner 12-13: a copied link must show its page. /?p=<pg_…> opened by anyone but the maker landed on another page, because
 * the app could not learn which tiffin the page sits in or its colour: only its maker was told (`own`). The page is read by
 * anyone with its link (its html plays for them), so what it looks like on the stage is told to anyone; whose it is, to its maker alone.
 */
describe('a page asked for by its link is shown to whoever holds the link', () => {
  it('a stranger, and someone not signed in, are told its tiffin and colour where it plays for them, and not that it is theirs', async () => {
    const w = await world(), go = await w.someone(), other = await w.someone();
    const m = await published(w, go);
    // A page of Mine is its owner's (src/page/link.ts): the Lounge opens it to anyone.
    expect((await other(`/api/pages/${m.id}`)).status).toBe(403);
    w.raw.prepare('UPDATE pages SET lounge_at = 1').run();
    const look = { tiffin: 'Banff trip', title: 'Banff, this week' };
    expect(await (await other(`/api/pages/${m.id}`)).json()).toMatchObject({ id: m.id, look });
    const anon = await pages(new Request(`${ORIGIN}/api/pages/${m.id}`), w.env, w.net.get);
    const body = await anon!.json() as { look?: { color?: string }; own?: unknown };
    expect(body).toMatchObject({ look });
    expect(body.look?.color).toMatch(/^#/);
    expect(body).not.toHaveProperty('own');
  });
});
