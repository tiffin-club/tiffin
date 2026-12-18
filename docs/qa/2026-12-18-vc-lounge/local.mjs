// Plays a local build against the real host: the shell and its built files come from `dist`, every API answer from the host.
import { existsSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
export async function useLocal(ctx, origin, dist) {
  if (!dist) return;
  await ctx.route((u) => u.origin === origin && (u.pathname === '/' || u.pathname.startsWith('/assets/')), (route) => {
    const u = new URL(route.request().url());
    const f = u.pathname === '/' ? join(dist, 'index.html') : join(dist, u.pathname);
    if (!existsSync(f)) return route.continue();
    return route.fulfill({ status: 200, contentType: TYPES[extname(f)] ?? 'application/octet-stream', body: readFileSync(f) });
  });
}
