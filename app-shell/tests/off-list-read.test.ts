import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CORE_TOOLS } from '../src/connector/mcp/list.js';
import { fakeClock, html, world } from './look-world.js';

/*
 * The four read tools the 30-day review found answering "Unknown tool" on one connection (2026-12-28): tools/list
 * carries the core tools alone (#1475), and every other tool answers tools/call by its name all the same — the list a
 * client holds is its own cache, never what tools/call goes by. The fourth, page_status, is listed since 2026-12-29
 * (page-status-listed.test.ts). This locks that of the rest: none of these is on tools/list, and
 * each answers a call with its page, and its schema is read from find_capabilities on ask.
 */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });

describe('the read tools left off tools/list', () => {
  const READ = ['tiffin_pages', 'list_page_versions', 'get_page_version'];

  it('answer tools/call by name, never "Unknown tool", and their schema is on ask', async () => {
    const w = world({ phone: 1000, rest: 1000 }), id = ((await w.put()).out[0] as { id: string }).id;
    await w.rest();
    for (const name of READ) expect(CORE_TOOLS, name).not.toContain(name);
    for (const [name, args] of [['tiffin_pages', { tiffin: id }], ['list_page_versions', { id }], ['get_page_version', { id }]] as const) {
      const got = (await w.call(name, args as Record<string, unknown>)).out;
      expect(got.content[0]!.text, name).not.toBe('Unknown tool');
      expect(got.content[0]!.text.length, name).toBeGreaterThan(0);
      const asked = (await w.call('find_capabilities', { kind: 'tools', about: `tools: ${name}` })).out;
      expect(asked.content[0]!.text, name).toContain(name);
    }
  });
});
