// A build over the works of a host, as the wire carries it: gzip for the build's files, whatever the host sends for the rest. `old`: a server from before the light covers.
import { existsSync, readFileSync, statSync } from 'node:fs'; import { createServer } from 'node:http'; import https from 'node:https'; import { extname, join, normalize } from 'node:path'; import { gzipSync } from 'node:zlib'; import { pathToFileURL } from 'node:url';
import { swapped } from '../iphone/speed.mjs';
const [dist, port, host, old] = process.argv.slice(2), its = (await import(pathToFileURL(`${dist}.play.mjs`).href)).withBridge('<head>'), H = new URL(host).host, agent = new https.Agent({ keepAlive: true, maxSockets: 40 }), kept = new Map();
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.mp3': 'audio/mpeg' };
createServer((q, r) => {
  const u = new URL(q.url, 'http://localhost'), f = join(dist, normalize(u.pathname === '/' ? '/index.html' : u.pathname));
  if (u.pathname === '/api/pace' || q.method !== 'GET') { r.writeHead(204).end(); return; }
  if (f.startsWith(normalize(dist)) && existsSync(f) && statSync(f).isFile()) { const e = extname(f), z = /js|css|html|svg|json/.test(e); if (!kept.has(f)) kept.set(f, z ? gzipSync(readFileSync(f)) : readFileSync(f)); const b = kept.get(f); r.writeHead(200, { 'content-type': TYPES[e] ?? 'application/octet-stream', 'content-length': b.length, ...(z ? { 'content-encoding': 'gzip' } : {}), ...(/fonts|three/.test(f) ? { 'access-control-allow-origin': '*' } : {}), 'cache-control': u.pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache' }); r.end(b); return; }
  const doc = /^\/play\/pg_\w+$/.test(u.pathname), pass = ['accept', 'accept-language', 'user-agent', 'if-none-match', 'range', 'if-range', ...(old ? [] : ['sec-fetch-dest', 'sec-fetch-site'])];
  const headers = { host: H, ...Object.fromEntries(pass.flatMap((k) => (q.headers[k] ? [[k, q.headers[k]]] : []))), 'accept-encoding': doc ? 'identity' : q.headers['accept-encoding'] ?? 'identity' };
  if (doc) { delete headers['if-none-match']; delete headers['sec-fetch-dest']; }
  https.get({ host: H, path: u.pathname + u.search, headers, agent }, (a) => {
    const head = Object.fromEntries(Object.entries(a.headers).filter(([k]) => !/^(connection|keep-alive|set-cookie|strict-transport-security|alt-svc|transfer-encoding)$/.test(k)));
    for (const k of Object.keys(head)) if (k.startsWith('content-security-policy')) head[k] = String(head[k]).replaceAll(host, `http://localhost:${port}`);
    if (doc && a.statusCode === 200) { const c = []; a.on('data', (x) => c.push(x)).on('end', () => { const b = gzipSync(swapped(Buffer.concat(c).toString('utf8'), its)); delete head.etag; delete head['content-length']; r.writeHead(200, { ...head, 'content-encoding': 'gzip', 'content-length': b.length }).end(b); }); return; }
    r.writeHead(a.statusCode, head); a.pipe(r); r.on('close', () => a.destroy());
  }).on('error', () => r.destroy());
}).listen(Number(port), () => console.log(`${dist} on ${port}${old ? ' (old)' : ''}`));
