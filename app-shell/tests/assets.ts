/** A stand-in for the built app's static files (wrangler.toml [assets]): the page, one hashed build file, the mark. */
export const ASSETS = {
  fetch: async (input: RequestInfo | URL): Promise<Response> => {
    const path = new URL(input instanceof Request ? input.url : String(input)).pathname;
    if (path === '/') return new Response('<!doctype html><div id="opening"></div><div id="root"></div><script type="module" src="/assets/index-abc.js"></script>', { headers: { 'content-type': 'text/html' } });
    if (path === '/assets/index-abc.js') return new Response('/* app */', { headers: { 'content-type': 'text/javascript' } });
    if (['/wordmark.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'].includes(path)) return new Response('png', { headers: { 'content-type': 'image/png' } });
    if (path.startsWith('/assets/fonts/')) return new Response(path.endsWith('.css') ? '/* font */' : 'woff2', { headers: { 'content-type': path.endsWith('.css') ? 'text/css' : 'font/woff2' } });
    if (path === '/assets/tiffin-kit.js' || path === '/assets/tiffin-kit.css') return new Response('/* kit */', { headers: { 'content-type': path.endsWith('.css') ? 'text/css' : 'text/javascript' } });
    if (path === '/sounds/sfx/tick1.mp3' || path === '/sounds/ambience/wind.mp3') return new Response('mp3', { headers: { 'content-type': 'audio/mpeg' } });
    if (path === '/look.js') return new Response('/* look */', { headers: { 'content-type': 'text/javascript' } });
    return new Response('Not found', { status: 404 });
  },
} as unknown as Fetcher;

/** What Open-Meteo answers, in its own shape (open-meteo.com/en/docs), cut to what tiffin asks for. */
const hours = Array.from({ length: 12 }, (_, i) => `2026-12-09T${String(9 + i).padStart(2, '0')}:00`);
export const METEO = {
  timezone: 'Asia/Seoul',
  current: { time: '2026-12-09T09:15', temperature_2m: 1.6, apparent_temperature: -2.4, weather_code: 3, is_day: 1, wind_speed_10m: 11.2 },
  hourly: { time: hours, temperature_2m: hours.map((_, i) => 1 + i * .5), weather_code: hours.map((_, i) => (i < 6 ? 3 : 61)), precipitation_probability: hours.map((_, i) => i * 8), apparent_temperature: hours.map((_, i) => -2 + i * .5), wind_speed_10m: hours.map((_, i) => 9 + i), uv_index: hours.map((_, i) => (i > 3 && i < 9 ? 1.4 : 0)), precipitation: hours.map((_, i) => (i < 6 ? 0 : 0.4 * (i - 5))), relative_humidity_2m: hours.map((_, i) => 60 + i * 3) },
  daily: { time: ['2026-12-09'], temperature_2m_max: [6.4], temperature_2m_min: [-3.1], sunrise: ['2026-12-09T07:33'], sunset: ['2026-12-09T17:14'], uv_index_max: [1.9] },
};
