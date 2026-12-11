import { describe, expect, it } from 'vitest';
import { pictureFault, citedPages } from '../src/page/supply.js';

/** C-Side as the binding reaches it: each page it opens shows one photograph. */
function box() {
  const opened: string[] = [];
  const CSIDE = { fetch: async (_u: string, init: RequestInit) => {
    const loads = (JSON.parse(String(init.body)) as { loads: { url: string }[] }).loads;
    opened.push(...loads.map((l) => l.url));
    return Response.json({ outs: loads.map((l) => ({ ok: true, url: l.url, outputs: [[{ src: l.url + '/photo.jpg', alt: 'the pit wall at night', w: 1600, h: 900, type: 'image/jpeg', b64: 'AAAA' }]] })) });
  } } as unknown as Fetcher;
  return { CSIDE, opened };
}
/** R2 enough to hold a picture for an hour. */
function bucket() {
  const kept = new Map<string, unknown>();
  return { kept, R2: { list: async () => ({ objects: [] }), delete: async () => undefined, put: async (k: string, v: unknown) => { kept.set(k, v); } } as unknown as R2Bucket };
}
const PAGE = '<html><body><section class="face front"><h1>Night race</h1></section><section class="face back"><a href="https://www.formula1.com/en/racing/2026/singapore">F1</a><script src="https://cdn.jsdelivr.net/npm/gsap"></script></section></body></html>';

describe('pictures are not left out of a page an outside agent publishes', () => {
  it('opens the pages the page cites in C-Side, holds what they show, and sends the page back with the ids to use', async () => {
    const b = box(), r = bucket();
    const f = await pictureFault({ CSIDE: b.CSIDE, R2: r.R2 }, 'g_1', 'hermes', PAGE, { source: 'https://www.straitstimes.com/sport/f1' }, []);
    // The page's own sources, never a library or font host.
    expect(b.opened).toEqual(['https://www.formula1.com/en/racing/2026/singapore', 'https://www.straitstimes.com/sport/f1']);
    expect(f?.code).toBe('NO_PICTURE');
    expect(f?.says).toMatch(/assets\/cap_[0-9a-z]{21}\.jpg/);
    expect(f?.says).toContain('the pit wall at night');
    expect(f?.says).toContain('tiffin-pictures');
    expect(r.kept.size).toBe(2);
  });

  it('asks nothing of a page that already shows a photograph, says it needs none, comes from tiffin itself, or has no C-Side', async () => {
    const b = box(), r = bucket();
    expect(await pictureFault({ CSIDE: b.CSIDE, R2: r.R2 }, 'g_1', 'app:Claude', PAGE, null, ['lake.jpg'])).toBeNull();
    expect(await pictureFault({ CSIDE: b.CSIDE, R2: r.R2 }, 'g_1', 'app:Claude', PAGE.replace('<html>', '<html><head><meta name="tiffin-pictures" content="none"></head>'), null, [])).toBeNull();
    expect(await pictureFault({ CSIDE: b.CSIDE, R2: r.R2 }, 'g_1', 'tiffin', PAGE, null, [])).toBeNull();
    expect(await pictureFault({ R2: r.R2 }, 'g_1', 'hermes', PAGE, null, [])).toBeNull();
    expect(b.opened).toEqual([]);
  });

  it('lets a page through when the pages it cites show nothing to keep', async () => {
    const r = bucket(), none = { fetch: async () => Response.json({ outs: [] }) } as unknown as Fetcher;
    expect(await pictureFault({ CSIDE: none, R2: r.R2 }, 'g_1', 'app:Grok', PAGE, null, [])).toBeNull();
    expect(await pictureFault({ CSIDE: box().CSIDE, R2: r.R2 }, 'g_1', 'app:Grok', '<html><body>no links</body></html>', null, [])).toBeNull();
  });

  it('reads cited pages from links and the data, public https only', () => {
    expect(citedPages('<a href="http://a.example/">x</a><a href="https://fonts.googleapis.com/css">f</a><a href=\'https://b.example/x\'>b</a>', { items: [{ source: 'https://c.example/1' }, { source: 'https://localhost/' }] }))
      .toEqual(['https://b.example/x', 'https://c.example/1']);
  });
});
