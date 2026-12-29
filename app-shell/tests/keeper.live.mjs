// The real GitHub, asked as src/page/keeper.ts asks it, by a real person's key: GITHUB_TOKEN=… node tests/keeper.live.mjs https://github.com/owner/name
// Says whether that person administers or maintains it, and never the key. A key of the app tiffin signs people in with proves the most.
import { build } from 'esbuild';
const { outputFiles } = await build({ entryPoints: [new URL('../src/page/keeper.ts', import.meta.url).pathname], bundle: true, write: false, format: 'esm', platform: 'neutral', external: ['cloudflare:*'], logLevel: 'silent' });
const { asksGitHub } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].text).toString('base64')), seen = [];
const get = async (u, o) => { const r = await fetch(u, o); seen.push([new URL(u).pathname, r.status, r.headers.get('x-oauth-scopes')]); return r; };
const said = await asksGitHub(process.env.GITHUB_TOKEN ?? '', process.argv[2], get); console.log(JSON.stringify({ said, seen }));
