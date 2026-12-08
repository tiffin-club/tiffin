/** A stand-in for the built app's static files (wrangler.toml [assets]): the page, one hashed build file, the mark. */
export const ASSETS = {
  fetch: async (input: RequestInfo | URL): Promise<Response> => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path === '/') return new Response('<!doctype html><div id="opening"></div><div id="root"></div><script type="module" src="/assets/index-abc.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (path === '/assets/index-abc.js') return new Response('/* app */', { headers: { 'content-type': 'text/javascript' } });
    if (path === '/wordmark.png') return new Response('png', { headers: { 'content-type': 'image/png' } });
    return new Response('Not found', { status: 404 });
  },
} as unknown as Fetcher;
