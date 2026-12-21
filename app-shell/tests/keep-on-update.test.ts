import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/*
 * 12-21: Brent crude in the Lounge was put up with no keep and stopped moving, and nothing could give it one later: only
 * publish_page read keep. update_page reads it too, as its argument or in the page's head, and agrees the same pipe.
 */
const mcp = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
const update = mcp.slice(mcp.indexOf("if (name === 'update_page') {"), mcp.indexOf("if (name === 'publish_page' || name === 'set_page_data') {"));

describe('a page changed to keep up from an API', () => {
  it('is kept from then on, by keep or by its head', () => {
    expect(update).toMatch(/const keep = up\.args\.keep && typeof up\.args\.keep === 'object' \? up\.args\.keep as Record<string, unknown> : typeof up\.args\.html === 'string' \? keepOfHtml\(up\.args\.html\) : null;/);
    expect(update).toMatch(/const piped = keep \? await pipeFor\(at, person, out\.id, out\.tiffin, out\.title, keep, get\) : '';/);
    expect(update).toMatch(/\+ piped\) as object\), structuredContent/);
  });
  it('is told so in update_page\'s own words and schema', () => {
    const tool = mcp.slice(mcp.indexOf("name: 'update_page'"), mcp.indexOf("name: 'list_page_versions'"));
    expect(tool).toMatch(/gets keep, or declares it in its head \(tiffin-keep\), as for publish_page/);
    expect(tool).toMatch(/keep: \{ type: 'object'/);
  });
});
