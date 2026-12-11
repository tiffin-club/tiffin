// The curtain with the keyboard up, in a real browser (owner 12-11): build the app, run the worker (wrangler dev), and let
// tools/iphone/keyboard.mjs shrink the visible area the way a phone's keyboard does, on three phone classes, in Safari and as a Home Screen app.
//   node tests/keyboard.e2e.mjs        (SHOTS=<dir> to keep screenshots; ENGINE=webkit for WebKit)
import { execSync, spawn } from 'node:child_process';
const PORT = 8799, BASE = `http://localhost:${PORT}`, CWD = new URL('..', import.meta.url).pathname;
execSync('npx wrangler d1 migrations apply DB --local', { cwd: CWD, stdio: 'ignore' });
const dev = spawn('npx', ['wrangler', 'dev', '--port', String(PORT), '--ip', '127.0.0.1', '--var', 'STAGING_PASS:e2e', '--var', `APP_ORIGIN:${BASE}`], { cwd: CWD, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
const up = async () => { for (let i = 0; i < 120; i++) { try { if ((await fetch(BASE + '/manifest.webmanifest')).ok) return; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); } throw new Error('wrangler dev did not start'); };
let ok = false;
try {
  await up();
  const { run } = await import('../../tools/iphone/keyboard.mjs');
  const r = await run({ base: BASE, engine: process.env.ENGINE ?? 'chromium', out: process.env.SHOTS });
  console.log(r.lines.join('\n'));
  ok = r.ok;
} finally { try { process.kill(-dev.pid); } catch { /* gone */ } }
process.exit(ok ? 0 : 1);
