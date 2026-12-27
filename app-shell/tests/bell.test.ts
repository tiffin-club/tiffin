import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/* The bell (bell/) is a Worker of its own, deployed apart from the app, so what the two say of each other is held here. */
const read = (p: string): string => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('the bell', () => {
  it('has its lines held by the runtime, and keeps nothing', () => {
    const src = read('bell/src/index.ts');
    expect(src).toContain('ctx.acceptWebSocket('); expect(src).not.toMatch(/\.accept\(\)|setTimeout|setInterval|storage/);
  });

  it('is one for the twins and one for production, each deployed by its own workflow', () => {
    const toml = read('bell/wrangler.toml'), flow = read('.github/workflows/bell.yml');
    expect([...toml.matchAll(/^name = "([^"]+)"/gm)].map((m) => m[1]).filter((n) => n!.startsWith('tiffin'))).toEqual(['tiffin-bell', 'tiffin-bell-production']);
    expect(toml).toContain('new_sqlite_classes = ["Bell"]');
    expect(flow).toContain('wrangler@4 deploy\n'); expect(flow).toContain('wrangler@4 deploy --env production');
  });
});
