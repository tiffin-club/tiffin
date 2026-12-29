// A real Claude Code given the line (src/carried/carried.ts) on the real worker, and what the visitor sees of it, timed.
// node tests/carried.agent.mjs <line|ask|getonly> <model> <port>. line: the address in the line; ask: the connector at /mcp/ask;
// getonly: a network that lets reading through and nothing else, the file brought back by hand. SRC=<file.html>: another work.
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { world, HOUSE } from './carried.world.mjs';
/** A Claude Code with nothing of ours on it: no settings, no connector but the one given. */
async function cc(prompt, { model = 'sonnet', allow = ['Bash', 'Read', 'Write', 'Edit'], deny = ['WebFetch', 'WebSearch'], mcp = {}, ms = 300_000, more = [] } = {}) {
  const w = mkdtempSync(tmpdir() + '/carried-');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE_CODE_|CLAUDECODE)/.test(k))), t0 = Date.now();
  const c = spawn('claude', ['-p', prompt, '--model', model, '--strict-mcp-config', '--mcp-config', JSON.stringify({ mcpServers: mcp }), '--setting-sources', '', '--allowedTools', ...allow, ...(deny.length ? ['--disallowedTools', ...deny] : []), ...more, '--no-session-persistence', '--output-format', 'stream-json', '--verbose'], { cwd: w, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let o = ''; c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; }); const t = setTimeout(() => c.kill('SIGKILL'), ms); await new Promise((r) => c.on('close', r)); clearTimeout(t);
  const ev = o.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }), blocks = ev.flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : []));
  return { t0, sec: +((Date.now() - t0) / 1000).toFixed(1), calls: blocks.filter((x) => x.type === 'tool_use').map((x) => x.name + ' ' + JSON.stringify(x.input)), results: blocks.filter((x) => x.type === 'tool_result').map((x) => (typeof x.content === 'string' ? x.content : (x.content ?? []).map((y) => y.text ?? '').join(''))), says: ev.findLast((e) => e.type === 'result')?.result ?? o.slice(-600), init: ev.find((e) => e.subtype === 'init') };
}
const [, , way = 'line', model = 'sonnet', port = '8881'] = process.argv, w = await world(Number(port)), t = (x) => +((x) / 1000).toFixed(1); try {
  const id = await w.put(w.ben, 'Little house', HOUSE); await w.openTo(id); const k = (await w.ben.j(`/api/pages/${id}/link`, 'POST', { next: true })).key, v = w.visitor();
  const said = await v.go('/api/carried', 'POST', { page: id, k, words: '별이 쏟아지는 밤이면 좋겠어', app: 'Claude' }), at = Date.now(), seen = []; let on = true;
  const watch = (async () => { let last = ''; while (on) { const a = (await v.go('/api/carried').catch(() => null))?.j?.asks?.[0]; if (a && a.state !== last) { seen.push([a.state, t(Date.now() - at)]); last = a.state; } await new Promise((r) => setTimeout(r, 400)); } })();
  let line = said.j.line, mcp = {}, allow = ['Bash', 'Read', 'Write', 'Edit'], deny = ['WebFetch', 'WebSearch'], more = [], posts = 0;
  if (way === 'ask') { mcp = { tiffin: { type: 'http', url: w.BASE + '/mcp/ask' } }; allow = ['mcp__tiffin']; deny = ['Bash', 'WebFetch', 'WebSearch']; line = `I was watching "Little house" on tiffin. What I would change: 별이 쏟아지는 밤이면 좋겠어\nMake me that version with tiffin. Code: ${said.j.code}`; }
  if (way === 'getonly') { const p = http.createServer(async (q, r) => { if (q.method !== 'GET' && q.method !== 'HEAD') { posts++; r.writeHead(403, { 'x-deny-reason': 'method_not_allowed' }); return r.end('Method not allowed by this environment\'s network policy'); } const x = await fetch(w.BASE + q.url), b = (await x.text()).replaceAll(w.BASE, 'http://127.0.0.1:' + p.address().port); r.writeHead(x.status, { 'content-type': x.headers.get('content-type') }); r.end(b); }); await new Promise((r) => p.listen(0, '127.0.0.1', r)); line = line.replaceAll(w.BASE, 'http://127.0.0.1:' + p.address().port); }
  const r = await cc(line, { model, allow, deny, mcp, more }); let hand = null;
  if (way === 'getonly') { const b = [...r.says.matchAll(/```html\s*\n([\s\S]*?)\n```/g)].map((m) => m[1]).sort((a, z) => z.length - a.length)[0]; hand = b ? (await v.go('/api/carried/file?ask=' + said.j.ask, 'POST', b, { 'content-type': 'text/html' })).t : 'no file in the answer'; }
  await new Promise((r) => setTimeout(r, 900)); on = false; await watch; const st = (await v.go('/api/carried')).j.asks[0]; let plays = null;
  if (st.made) { const c = await w.browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.goto(w.BASE + `/play/${st.made.page}` + new URL(st.made.link).search.replace(/^\?p=[^&]+&/, '?')); await p.waitForTimeout(2500); if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/${way}-${model}-${port}.png` }); plays = { house: (await Promise.all(p.frames().map((f) => f.evaluate(() => Boolean(document.getElementById('house'))).catch(() => false)))).includes(true), errs }; }
  console.log(JSON.stringify({ way, model, port, sec: r.sec, seen, state: st.state, plays, posts, hand: hand?.slice?.(0, 200), servers: r.init?.mcp_servers, calls: r.calls.map((c) => c.slice(0, 130)), says: r.says.replace(/```[\s\S]*```/g, '[file]').slice(0, 260) }));
} catch (e) { console.log('STOP', e.stack); } finally { await w.done(); process.exit(0); }
