// "Make the first" of an open source project's channel, by a real Claude Code connected to the real worker: is its work filed under the project?
// node tests/first.agent.mjs <model> <port> [https://github.com/owner/name] [name] [npm package]
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { world } from './carried.world.mjs';
const [, , model = 'sonnet', port = '8941', url = 'https://github.com/rough-stuff/rough', name = 'Rough.js', npm = 'roughjs'] = process.argv, w = await world(Number(port)), cwd = mkdtempSync(tmpdir() + '/first-');
const line = `Make the first work on tiffin built with ${name}, ${url} (npm: ${npm}). Show what it does best, for one hand on a phone, and put it on tiffin with ${name} in its open_source.`;
try {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE_CODE_|CLAUDECODE)/.test(k))), t0 = Date.now(), seen = {};
  const watch = setInterval(() => { try { if (!seen.up && w.row('SELECT 1 FROM page_open_sources WHERE url = ?', url.toLowerCase())) seen.up = (Date.now() - t0) / 1000; } catch { /* busy */ } }, 300);
  const before = await (await fetch(`${w.BASE}/api/built?url=${encodeURIComponent(url)}`)).json();
  const c = spawn('claude', ['-p', line, '--model', model, '--strict-mcp-config', '--mcp-config', JSON.stringify({ mcpServers: { tiffin: { type: 'http', url: w.BASE + '/mcp', headers: { authorization: 'Bearer ' + w.ana.token } } } }), '--setting-sources', '', '--allowedTools', 'mcp__tiffin', 'Bash', 'Read', 'Write', 'Edit', '--no-session-persistence', '--output-format', 'stream-json', '--verbose'], { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  let o = ''; c.stdout.on('data', (d) => { o += d; }); const t = setTimeout(() => c.kill('SIGKILL'), 540_000); await new Promise((r) => c.on('close', r)); clearTimeout(t); clearInterval(watch);
  const ev = o.split('\n').flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }), calls = ev.flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : [])).filter((x) => x.type === 'tool_use');
  const rows = w.rows('SELECT s.page_id, s.url, s.name, s.license, p.lounge_at FROM page_open_sources s JOIN pages p ON p.id = s.page_id'), id = rows.find((r) => r.url === url.toLowerCase())?.page_id;
  // The Lounge's own look is not on this machine: the work is put there by hand, as it goes there by itself on a real host.
  if (id) w.run('UPDATE pages SET lounge_at = ? WHERE id = ?', Date.now(), id);
  const after = await (await fetch(`${w.BASE}/api/built?url=${encodeURIComponent(url)}`)).json();
  if (id && process.env.SHOTS) { const p = await w.browser.newPage({ viewport: { width: 390, height: 844 } }); await p.goto(`${w.BASE}/play/${id}`); await p.waitForTimeout(3500); await p.screenshot({ path: `${process.env.SHOTS}/first-${model}.png` }); }
  console.log(JSON.stringify({ model, sec: (Date.now() - t0) / 1000, up: seen.up, before: before.pages.length, after: after.pages?.length, lead: Boolean(id) && after.lead === id, rows, sent: calls.filter((x) => /publish_page|update_page/.test(x.name)).map((x) => [x.name.replace('mcp__tiffin__', ''), x.input.open_source ?? null]), refused: ev.flatMap((e) => (Array.isArray(e.message?.content) ? e.message.content : [])).filter((x) => x.type === 'tool_result' && x.is_error).map((x) => JSON.stringify(x.content).slice(0, 160)), calls: calls.map((x) => x.name.replace('mcp__tiffin__', '')).join(' '), says: ev.findLast((e) => e.type === 'result')?.result?.slice(0, 300) }));
} catch (e) { console.log('STOP', e.stack); } finally { await w.done(); process.exit(0); }
