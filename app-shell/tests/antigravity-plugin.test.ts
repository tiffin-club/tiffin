import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { connector } from '../src/connector/routes.js';
import { zip } from '../src/page/export.js';
import { d1 } from './d1.js';
import { floorPage } from './floor.js';

/*
 * tiffin for Antigravity (plugins/antigravity). A remote agent there is given MCP tools by Marketplace plugins alone, but it
 * has a shell and the skills its person added, so the skill's script calls the same /mcp over HTTPS. It is run here for real,
 * by python3, against the connector itself on a loopback port.
 */
const root = new URL('../../plugins/antigravity/', import.meta.url);
const SCRIPT = fileURLToPath(new URL('skills/tiffin-upload/scripts/tiffin.py', root));
const sha = (s: string | Uint8Array): string => createHash('sha256').update(s).digest('hex');
const zipOf = (files: Record<string, string>): Uint8Array => zip(Object.entries(files).map(([name, t]) => ({ name, bytes: new TextEncoder().encode(t) })));
const open: Server[] = [];
afterEach(() => { for (const s of open.splice(0)) { s.closeAllConnections(); s.close(); } });

function bucket() {
  const kept = new Map<string, Uint8Array>();
  const r2 = {
    put: async (k: string, v: unknown) => { kept.set(k, v instanceof Uint8Array ? v : new TextEncoder().encode(String(v))); return {}; },
    get: async (k: string) => { const o = kept.get(k), text = async () => new TextDecoder().decode(o); return o ? { size: o.byteLength, httpMetadata: {}, arrayBuffer: async () => o.slice().buffer, text, json: async () => JSON.parse(await text()) as unknown, body: new Blob([o.slice()]).stream() } : null; },
    head: async (k: string) => (kept.has(k) ? { size: kept.get(k)!.length } : null),
    list: async (o: { prefix: string }) => ({ objects: [...kept].filter(([k]) => k.startsWith(o.prefix)).map(([key, v]) => ({ key, size: v.byteLength })), truncated: false }),
    delete: async (ks: string | string[]) => { for (const k of [ks].flat()) kept.delete(k); },
  };
  return { kept, r2 };
}

/** tiffin's phone (C-Side) as it answers a look: frames, words and a page that moves. */
const phone = { fetch: async (_: string, init: RequestInit): Promise<Response> => {
  const { steps } = (JSON.parse(String(init.body)) as { loads: { steps: Record<string, unknown>[] }[] }).loads[0]!;
  return Response.json({ outs: [{ ok: true, errors: [], asked: [], seen: steps.filter((s) => s.shot).map((_, i) => ({ moved: i ? 0.25 : null, flat: false })), outputs: steps.map((s) => { const e = String(s.eval ?? '');
    return s.shot ? '/9j/AAAA' : s.touch ? [[10, 10], [80, 20]] : e.includes('tiffinseek') ? [1.5, false] : e.includes('checkVisibility') ? 'words' : e.includes('__tiffinT0') ? 7 : e.includes('__tiffinFrames') ? 4 : []; }) }] });
} };

async function world(more: object = {}) {
  const { db, raw } = d1(), { r2, kept } = bucket(), seen: string[] = [];
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x.y', 'A', '', 0)").run();
  raw.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)').run(sha('session-token-pA'), 'p1', Date.now() + 9e9);
  const env = { DB: db, R2: r2, APP_ORIGIN: '', VAULT_SECRET: btoa('k'.repeat(32)), ...more }, lose = { puts: 0, early: 0, renewals: 0 };
  const server = createServer((q, s) => {
    const parts: Buffer[] = [];
    q.on('data', (c: Buffer) => parts.push(c)).on('end', () => void (async () => {
      const body = Buffer.concat(parts);
      // The sender is cut off while tiffin is still playing the page; or the renewal never arrives at all.
      if (q.method === 'PUT' && lose.early > 0) { lose.early--; q.socket.destroy(); }
      if (q.url === '/oauth/token' && lose.renewals > 0) { lose.renewals--; q.socket.destroy(); return; }
      seen.push(`${q.method} ${q.url!.split('?')[0]} ${q.headers['user-agent']}`);
      const r = (await connector(new Request(env.APP_ORIGIN + q.url, { method: q.method!, headers: q.headers as Record<string, string>, ...(body.length ? { body } : {}) }), env as never))!;
      // The page is up and its answer never comes back, as when a machine's own time runs out.
      if (q.method === 'PUT' && lose.puts > 0) { lose.puts--; q.socket.destroy(); return; }
      s.writeHead(r.status, Object.fromEntries(r.headers)).end(Buffer.from(await r.arrayBuffer()));
    })());
  });
  open.push(server);
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  env.APP_ORIGIN = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const home = mkdtempSync(join(tmpdir(), 'agy-'));
  /** The script as an agent runs it, each time a process of its own. */
  let wait = '0';
  const run = (...args: string[]): Promise<{ code: number; out: string }> => new Promise((ok) => {
    execFile('python3', [SCRIPT, ...args], { env: { PATH: process.env.PATH, HOME: home, TIFFIN_ORIGIN: env.APP_ORIGIN, TIFFIN_WAIT: wait, NO_PROXY: '*' } }, (e, out, err) => ok({ code: e ? Number(e.code) : 0, out: out + err }));
  });
  const code = async (): Promise<string> => ((await (await connector(new Request(env.APP_ORIGIN + '/api/connectors/pair', { method: 'POST', headers: { 'x-tiffin': '1', cookie: 'tf_sess=session-token-pA' } }), env as never))!.json()) as { code: string }).code;
  const keys = join(home, '.gemini/tiffin', `127.0.0.1_${env.APP_ORIGIN.split(':').pop()}.json`);
  const pages = (): { title: string; subtitle: string | null }[] => raw.prepare('SELECT title, subtitle FROM pages ORDER BY title').all() as never;
  return { run, code, pages, kept, seen, raw, keys, home, lose, slow: (s: string) => { wait = s; }, origin: env.APP_ORIGIN };
}

/** A batch as the remote job of 12-25 left it: the manifest names dist/x.zip, and Drive keeps the zips beside it. */
function batch(origin: string, more: object = {}, first: object = {}): string {
  const dir = mkdtempSync(join(tmpdir(), 'batch-'));
  for (const n of ['lumen', 'forma']) writeFileSync(join(dir, `${n}.zip`), zipOf({ 'index.html': floorPage(`<p>${n}</p>`, '<link rel="stylesheet" href="assets/a.css">'), 'assets/a.css': 'body{color:#111}' }));
  writeFileSync(join(dir, 'upload_manifest.json'), JSON.stringify({ target: origin, provenance: { model: 'Gemini4 Neon - medium', thinking: 'medium', disclosure: 'made in code alone' }, ...more, pages: [
    { slug: 'lumen', title: 'LUMEN FORM — light', subtitle: 'A study', bundle: 'dist/lumen.zip', mode: 'play', tags: ['webgl'], ...first },
    { slug: 'forma', title: 'FORMA VIVA — mass', bundle: 'dist/forma.zip', mode: 'play', tags: ['3d'] },
  ] }));
  return dir;
}

describe('the script, from a machine with no tiffin tools', () => {
  it('says it reaches tiffin and is not connected, then connects by one pasted line and lists the tools', async () => {
    const w = await world();
    expect((await w.run('status')).out).toMatch(/reached: yes\nkept from before: nothing[^\n]*\nconnected: no/);
    const code = await w.code(), said = await w.run('pair', `Pairing code: ${code}`);
    expect(said).toEqual({ code: 0, out: expect.stringMatching(/Connected/) });
    expect(said.out).not.toContain(code);
    expect((await w.run('status')).out).toMatch(/kept from before: yes, 20\d\d-[^\n]*\nconnected: yes, \d+ tools/);
    expect((await w.run('tools')).out).toMatch(/^find_capabilities: /m);
    const found = await w.run('call', 'find_capabilities', '{"about":"tea","kind":"frame"}');
    expect([found.code, found.out.length > 200]).toEqual([0, true]);
    expect(w.seen.every((s) => s.endsWith(' tiffin-upload/0.1'))).toBe(true);
  });

  it('keeps its keys for its own user alone, prints none, and takes a spent code as spent', async () => {
    const w = await world(), code = await w.code();
    const first = await w.run('pair', code), kept = JSON.parse(readFileSync(w.keys, 'utf8')) as { access_token: string; refresh_token: string };
    expect(statSync(w.keys).mode & 0o777).toBe(0o600);
    expect(statSync(join(w.home, '.gemini/tiffin')).mode & 0o777).toBe(0o700);
    const all = [first, await w.run('status'), await w.run('tools'), await w.run('pair', code)];
    for (const r of all) for (const k of [kept.access_token, kept.refresh_token]) expect(r.out).not.toContain(k);
    expect(all[3]).toMatchObject({ code: 1 });
    expect(all[3]!.out).toMatch(/works once and for five minutes/);
  });

  it('renews an ended hour once, however many commands run at the same time, and stays connected', async () => {
    const w = await world();
    await w.run('pair', await w.code());
    const old = JSON.parse(readFileSync(w.keys, 'utf8')) as { refresh_token: string; expires_at: number };
    writeFileSync(w.keys, JSON.stringify({ ...old, expires_at: 0 }));
    for (const r of await Promise.all([1, 2, 3, 4].map(() => w.run('status')))) expect(r.out).toMatch(/connected: yes/);
    expect(w.seen.filter((s) => s.startsWith('POST /oauth/token'))).toHaveLength(1);
    expect((JSON.parse(readFileSync(w.keys, 'utf8')) as typeof old).refresh_token).not.toBe(old.refresh_token);
    // Refused before its hour is over (the server let it go): renewed, and the call made again.
    w.raw.prepare("DELETE FROM app_tokens WHERE kind = 'access'").run();
    expect((await w.run('status')).out).toMatch(/connected: yes/);
  });

  it('a renewal that never arrived is asked for again at once, and the connection stands', async () => {
    const w = await world();
    await w.run('pair', await w.code());
    writeFileSync(w.keys, JSON.stringify({ ...JSON.parse(readFileSync(w.keys, 'utf8')) as object, expires_at: 0 }));
    w.lose.renewals = 1;
    expect((await w.run('status')).out).toMatch(/connected: yes/);
  });

  it('switched off or disconnected by its person, says which and what to do', async () => {
    const w = await world();
    await w.run('pair', await w.code());
    w.raw.prepare("INSERT INTO app_paused (person_id, app_id) SELECT person_id, app_id FROM app_tokens LIMIT 1").run();
    expect((await w.run('status')).out).toMatch(/switched this agent off/);
    w.raw.exec('DELETE FROM app_paused; DELETE FROM app_tokens');
    expect((await w.run('status')).out).toMatch(/has ended.*pairing line/);
  });
});

describe('a batch', () => {
  it('checked alone, finds each zip beside the manifest, names what tiffin has no field for, and sends nothing', async () => {
    const w = await world(), r = await w.run('batch', batch(w.origin));
    expect(r).toMatchObject({ code: 0 });
    expect(r.out).toMatch(/lumen: ready\n {2}title: LUMEN FORM — light\n {2}goes into: LUMEN FORM\n {2}made with: Gemini4 Neon - medium, thinking medium\n {2}not sent, tiffin has no such field: mode/);
    expect(w.seen).toEqual([]);
  });

  it('goes up whole on --publish, each with its link; sent again, it makes no second page', async () => {
    const w = await world(), dir = batch(w.origin);
    await w.run('pair', await w.code());
    const r = await w.run('batch', dir, '--publish');
    expect(r.out).toMatch(/2 of 2 up\./);
    expect(r.out).toMatch(new RegExp(`== lumen: up ${w.origin.replaceAll('.', '\\.')}/\\?p=pg_\\w+&k=g1\\.\\S+\n`));
    expect(w.pages()).toEqual([{ title: 'FORMA VIVA — mass', subtitle: null }, { title: 'LUMEN FORM — light', subtitle: 'A study' }]);
    expect([...w.kept.keys()].filter((k) => /^pages\/pg_\w+\/assets\/a\.css$/.test(k))).toHaveLength(2);
    const again = await w.run('batch', dir, '--publish');
    expect(again.out).toMatch(/already up[\s\S]*2 of 2 up\./);
    expect(w.pages()).toHaveLength(2);
  });

  it('previewed, leaves its frames on disk and publishes nothing', async () => {
    const w = await world({ CSIDE: phone, CSIDE_DAY_SECONDS: '18000' }), dir = batch(w.origin), into = join(dir, 'look');
    await w.run('pair', await w.code());
    const r = await w.run('batch', dir, '--preview', into);
    expect(r.out).toMatch(/2 of 2 would be kept; nothing was published\./);
    expect(readdirSync(into).filter((f) => /^(?:lumen|forma)-\d\.jpg$/.test(f)).length).toBeGreaterThanOrEqual(2);
    expect(w.pages()).toEqual([]);
  });

  it('an answer lost on the way is asked for again, and is the one page', async () => {
    const w = await world(), dir = batch(w.origin);
    await w.run('pair', await w.code());
    w.lose.puts = 1;
    const r = await w.run('batch', dir, '--publish');
    expect(r.out).toMatch(/2 of 2 up\./);
    expect(w.pages()).toHaveLength(2);
  });

  it('cut off while tiffin still plays the page, waits for how it went and never calls it up before', async () => {
    const late = (ms: number) => ({ CSIDE: { fetch: async (u: string, i: RequestInit) => { await new Promise((ok) => setTimeout(ok, ms)); return phone.fetch(u, i); } }, CSIDE_DAY_SECONDS: '18000' });
    const one = async (w: Awaited<ReturnType<typeof world>>): Promise<string> => { await w.run('pair', await w.code()); w.lose.early = 1; const dir = batch(w.origin), m = JSON.parse(readFileSync(join(dir, 'upload_manifest.json'), 'utf8')) as { pages: object[] }; writeFileSync(join(dir, 'upload_manifest.json'), JSON.stringify({ ...m, pages: m.pages.slice(0, 1) })); return dir; };
    const w = await world(late(400)), dir = await one(w);
    w.slow('0.3');
    expect((await w.run('batch', dir, '--publish')).out).toMatch(/== lumen: up http[\s\S]*1 of 1 up\./);
    // Asked more than once while it played, and one page came of it.
    expect(w.seen.filter((x) => x.startsWith('PUT')).length).toBeGreaterThan(2);
    expect(w.pages()).toHaveLength(1);
    // Past its bound it says so, and the command fails.
    const never = await world(late(4000)), r = await never.run('batch', await one(never), '--publish');
    expect([r.code, r.out]).toEqual([1, expect.stringMatching(/== lumen: still being checked[\s\S]*0 of 1 up\./)]);
  }, 20_000);

  it('sends nothing at all where one page of it is not ready, or it is for another tiffin', async () => {
    const w = await world();
    await w.run('pair', await w.code());
    const before = w.seen.length;
    const none = await w.run('batch', batch(w.origin, { provenance: {} }), '--publish');
    expect([none.code, none.out]).toEqual([1, expect.stringMatching(/it lacks model; it lacks thinking[\s\S]*Nothing was sent/)]);
    expect((await w.run('batch', batch('https://app.tiffin.club'), '--publish')).out).toMatch(/This batch is for https:\/\/app\.tiffin\.club/);
    expect(w.seen).toHaveLength(before);
  });

  it('takes no file from outside its folder, and never sends a page to the Lounge on a file\'s word', async () => {
    const w = await world(), out = mkdtempSync(join(tmpdir(), 'out-')), dir = batch(w.origin, {}, { bundle: '../secret.zip', lounge: true });
    writeFileSync(join(out, 'secret.zip'), zipOf({ 'index.html': 'x' }));
    symlinkSync(join(out, 'secret.zip'), join(dir, 'secret.zip'));
    const r = await w.run('batch', dir);
    expect(r.out).toMatch(/lumen: no file \.\.\/secret\.zip[\s\S]*no such field: lounge, mode/);
  });

  it('prints the calls for a session that has the tools, and sends each file to the put_url one answers', async () => {
    const w = await world(), dir = batch(w.origin);
    const calls = JSON.parse((await w.run('batch', dir, '--calls', '--private')).out) as { file: string; start_page_upload: { kind: string; then: { tool: string; arguments: Record<string, unknown> } } }[];
    expect(calls.map((c) => c.start_page_upload.then.arguments)).toEqual([
      { title: 'LUMEN FORM — light', subtitle: 'A study', tags: ['webgl'], model: 'Gemini4 Neon - medium', thinking: 'medium', provenance: { disclosure: 'made in code alone' }, subject: 'LUMEN FORM', private: true },
      { title: 'FORMA VIVA — mass', tags: ['3d'], model: 'Gemini4 Neon - medium', thinking: 'medium', provenance: { disclosure: 'made in code alone' }, subject: 'FORMA VIVA', private: true },
    ]);
    await w.run('pair', await w.code());
    const started = await w.run('call', 'start_page_upload', JSON.stringify(calls[0]!.start_page_upload));
    const sent = await w.run('send', calls[0]!.file, started.out.match(/put_url: (\S+)/)![1]!);
    expect([sent.code, sent.out]).toEqual([0, expect.stringMatching(/^up http\S+ \(opens for the person alone\)\n[\s\S]*private, with no link/)]);
    expect(w.pages()).toHaveLength(1);
  });

  it('sends a file to tiffin and to nobody else', async () => {
    const w = await world(), dir = batch(w.origin);
    for (const u of ['https://example.com/mcp/upload/up_1?k=1', 'https://tiffin.club.example.com/x', 'http://staging.tiffin.club/x', 'file:///etc/passwd']) {
      expect(await w.run('send', join(dir, 'lumen.zip'), u)).toEqual({ code: 1, out: expect.stringMatching(/Not an address of tiffin/) });
    }
  });
});

describe('the plugin', () => {
  it('is what Antigravity loads: its manifest, tiffin\'s address, a logo, and a skill named as its folder', () => {
    const manifest = JSON.parse(readFileSync(new URL('plugin.json', root), 'utf8')) as Record<string, string>;
    for (const k of ['name', 'displayName', 'description', 'version', 'logo', 'author']) expect(manifest[k], k).toBeTruthy();
    expect(existsSync(new URL(manifest.logo!, root))).toBe(true);
    const { tiffin } = (JSON.parse(readFileSync(new URL('mcp_config.json', root), 'utf8')) as { mcpServers: { tiffin: object } }).mcpServers;
    expect(tiffin).toEqual({ serverUrl: 'https://staging.tiffin.club/mcp', timeoutSeconds: 300 });
    for (const d of readdirSync(new URL('skills/', root))) expect(readFileSync(new URL(`skills/${d}/SKILL.md`, root), 'utf8')).toMatch(new RegExp(`^---\\nname: ${d}\\n`));
  });
  it('names in its skill only commands the script has, and stands alone: the folder is all a person uploads', async () => {
    const skill = readFileSync(new URL('skills/tiffin-upload/SKILL.md', root), 'utf8');
    const alone = join(mkdtempSync(join(tmpdir(), 'skill-')), 'tiffin-upload');
    mkdirSync(alone); cpSync(fileURLToPath(new URL('skills/tiffin-upload', root)), alone, { recursive: true });
    const help = await new Promise<string>((ok) => execFile('python3', [join(alone, 'scripts/tiffin.py'), '--help'], (_, out) => ok(out)));
    for (const c of ['status', 'pair CODE', 'tools', 'call', 'batch FOLDER', '--preview DIR', '--publish', '--calls', 'send FILE', '--private']) { expect(skill).toContain(c); expect(help).toContain(c); }
  });
});
