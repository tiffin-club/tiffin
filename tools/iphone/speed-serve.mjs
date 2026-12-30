// A build of the app on this machine, over the pages and the API of a host that runs: so two builds are timed on the same works at the same time.
// What runs inside each work is the build's too, not the host's: <dist>.play.mjs, bundled from app-shell/src/play/bridge.ts.
//   node tools/iphone/speed-serve.mjs <dist> <port> <https://host>
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { Readable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { swapped } from './speed.mjs';
const [dist, port, host] = process.argv.slice(2);
const its = existsSync(`${dist}.play.mjs`) ? (await import(pathToFileURL(`${dist}.play.mjs`).href)).withBridge('<head>') : null;
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json' };
createServer(async (q, r) => {
  const u = new URL(q.url, 'http://localhost'), f = join(dist, normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (u.pathname === '/api/pace') { r.writeHead(204).end(); return; }
  if (q.method === 'GET' && f.startsWith(normalize(dist)) && existsSync(f) && statSync(f).isFile()) { r.writeHead(200, { 'content-type': TYPES[extname(f)] ?? 'application/octet-stream', 'cache-control': u.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }); createReadStream(f).pipe(r); return; }
  if (q.method !== 'GET') { r.writeHead(204).end(); return; }
  try {
    const a = await fetch(host + u.pathname + u.search, { headers: Object.fromEntries(['accept', 'accept-language', 'user-agent', 'if-none-match', 'if-range', 'range', 'sec-fetch-dest', 'sec-fetch-site'].flatMap((k) => (q.headers[k] ? [[k, q.headers[k]]] : []))), redirect: 'manual' }), head = Object.fromEntries([...a.headers].filter(([k]) => !/^(content-encoding|content-length|transfer-encoding|connection|set-cookie|strict-transport-security|alt-svc)$/.test(k)));
    // A page's own rules name the host it came from.
    for (const k of Object.keys(head)) if (k.startsWith('content-security-policy')) head[k] = head[k].replaceAll(host, `http://localhost:${port}`);
    if (its && a.status === 200 && u.pathname.startsWith('/play/') && /^text\/html/.test(head['content-type'] ?? '')) { delete head.etag; r.writeHead(200, head).end(swapped(await a.text(), its)); return; }
    r.writeHead(a.status, head); if (a.body) Readable.fromWeb(a.body).on('error', () => r.destroy()).pipe(r); else r.end();
  } catch { r.writeHead(502).end(); }
}).listen(Number(port), () => console.log(`${dist} on http://localhost:${port} over ${host}`));
