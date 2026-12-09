import { describe, expect, it } from 'vitest';
import { readArticles, readWords, DRAWN_JS } from '../src/make/see.js';

/*
 * An article is read plainly first: most sites send their words in the page itself, and a browser is only needed for one
 * that draws them with scripts (owner 12-09). Measured 12-09 on 16 live articles (thelec, semiengineering, tomshardware,
 * eetimes): read plainly in 0.05–1.5 s, the same words C-Side read in 2.3–7 s for the 12 it could open, and eetimes' 4,
 * which C-Side could not open at all.
 */
const article = (words: string) => `<!doctype html><html><head><title>HBM4 orders</title></head><body>
  <header><nav>Home News Subscribe</nav></header>
  <main><h1>HBM4 orders double</h1><p>${words}</p></main>
  <footer>© outlet</footer><div class="cookie-banner">We use cookies</div></body></html>`;
const LONG = 'SK hynix said on Tuesday that orders for HBM4 doubled from the last quarter, and that its Cheongju line will add 40,000 wafers a month by June. '.repeat(4);
const DRAWN = '<!doctype html><html><head><title>App</title></head><body><div id="root"></div><script>render()</script></body></html>';

const box = () => {
  const asked: { url: string; steps: unknown[] }[][] = [];
  return { asked, env: { CSIDE: { fetch: async (_u: string, init?: RequestInit) => {
    const loads = (JSON.parse(String(init?.body)) as { loads: { url: string; steps: unknown[] }[] }).loads;
    asked.push(loads);
    return Response.json({ outs: loads.map((l) => ({ ok: true, url: l.url, outputs: [article('Drawn by the browser: ' + LONG)] })) });
  } } as unknown as Fetcher } };
};

describe('reading the articles a make opens', () => {
  it('reads the words of a page\'s main part without its chrome', () => {
    const r = readWords(article(LONG));
    expect(r.title).toBe('HBM4 orders');
    expect(r.text).toContain('40,000 wafers a month');
    expect(r.text).not.toMatch(/Subscribe|cookies|© outlet/);
  });

  it('reads plainly what the page itself carries, and opens in the browser only a page drawn by scripts', async () => {
    const b = box(), got: string[] = [];
    const get = async (u: string): Promise<Response> => { got.push(u); return new Response(u.endsWith('/drawn') ? DRAWN : article(LONG), { headers: { 'content-type': 'text/html; charset=utf-8' } }); };
    const seen = await readArticles(b.env, 'run_x', [{ url: 'https://a.example/plain', from: 'https://a.example/rss' }, { url: 'https://b.example/drawn', from: 'https://b.example/rss' }], get);
    expect(got).toEqual(['https://a.example/plain', 'https://b.example/drawn']);
    expect(b.asked.flat().map((l) => l.url)).toEqual(['https://b.example/drawn']);
    expect(seen.map((s) => s.url)).toEqual(['https://a.example/plain', 'https://b.example/drawn']);
    expect(seen[0]!.text).toContain('40,000 wafers');
    // The browser gives the page as it drew it; tiffin reads it with the same reader.
    expect(b.asked[0]![0]!.steps).toEqual([{ eval: DRAWN_JS }]);
    expect(seen[1]!.text).toContain('Drawn by the browser');
  });

  it('takes from a plain read only an https page of the open web, as html, and gives the rest to the browser', async () => {
    const b = box();
    const answers: Record<string, () => Response> = {
      'https://a.example/pdf': () => new Response('%PDF', { headers: { 'content-type': 'application/pdf' } }),
      'https://a.example/gone': () => new Response('no', { status: 404 }),
      'https://a.example/inside': () => { const r = new Response(article(LONG), { headers: { 'content-type': 'text/html' } }); Object.defineProperty(r, 'url', { value: 'https://10.0.0.1/x' }); return r; },
    };
    const get = async (u: string): Promise<Response> => answers[u]!();
    const seen = await readArticles(b.env, 'run_x', Object.keys(answers).map((url) => ({ url, from: url })), get);
    expect(b.asked.flat().map((l) => l.url)).toEqual(Object.keys(answers));
    expect(seen).toHaveLength(3);
  });

  it('reads plainly where there is no browser at all', async () => {
    const get = async (): Promise<Response> => new Response(article(LONG), { headers: { 'content-type': 'text/html' } });
    const seen = await readArticles({}, 'run_x', [{ url: 'https://a.example/plain', from: 'https://a.example/rss' }], get);
    expect(seen).toHaveLength(1);
  });
});
