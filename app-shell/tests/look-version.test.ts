import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { handle } from '../src/worker.js';
import config from '../vite.config.js';

// look.js holds the shell back until it is in: asked about again at every opening, it cost a round trip each time.
describe('look.js is kept on the device under a name of its content', () => {
  const ASSETS = { fetch: async () => new Response('x', { headers: { 'cache-control': 'public, max-age=0, must-revalidate' } }) };
  const kept = async (path: string): Promise<string | null> => (await handle(new Request('https://staging.tiffin.club' + path), { ASSETS } as never)).headers.get('cache-control');
  it('is kept for good only where its name says what is in it', async () => {
    expect(await kept('/look.js?v=0123456789')).toBe('public, max-age=31536000, immutable');
    expect(await kept('/look.js')).toBe('public, max-age=0, must-revalidate');
    expect(await kept('/look.js?v=x')).toBe('public, max-age=0, must-revalidate');
    expect(await kept('/wordmark.png?v=0123456789')).toBe('public, max-age=0, must-revalidate');
  });
  it('the build names it by its content', () => {
    const v = createHash('sha256').update(readFileSync(new URL('../web/public/look.js', import.meta.url))).digest('hex').slice(0, 10);
    // vite.config.ts is a function of the mode (mode tvwgt is the TV's local bundle alone): the app build is the other one.
    const app = typeof config === 'function' ? config({ command: 'build', mode: 'production' }) : config;
    const named = (app.plugins as unknown as { name?: string; transformIndexHtml?: (h: string) => string }[]).flat().find((p) => p.name === 'look-version')!;
    expect(named.transformIndexHtml!(readFileSync(new URL('../web/index.html', import.meta.url), 'utf8'))).toContain(`<script src="/look.js?v=${v}"></script>`);
  });
});
