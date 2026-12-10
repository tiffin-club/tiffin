import { plain, quoted } from '../safety/outside.js';
import { readSource } from '../track/sources.js';
import { weather } from '../make/tools.js';
import type { Fetch } from '../weather/weather.js';

/*
 * What the agent may look up before it writes, when its answer depends on the world: its first pass ends in a ⌕ line
 * (`⌕ weather Busan`, `⌕ price AAPL`, `⌕ news solid-state batteries`), the code makes the request, and the reading comes
 * back as a named part. The model names a look and its subject; the code decides the host, the address and what is
 * kept. Read-only, keyless, one fixed host each; a look that does not answer is "could not be read". Gmail is its own
 * look (src/connector/workspace-read.ts). Adding a look is adding an entry here, and its test.
 */
export const LOOK_MS = 6000, LOOK_CHARS = 1500;

type Read = (subject: string, get: Fetch) => Promise<string | null>;

/** Headlines on a subject: Bing News' feed, which carries the article address itself (as tiffin's own makers read it). */
const news: Read = async (subject, get) =>
  (await readSource({ kind: 'feed', url: `https://www.bing.com/news/search?q=${encodeURIComponent(subject)}&format=rss`, gives: ['news'] }, {}, (u, init) => get(u, init))).text;

/** The last quote of a ticker (Stooq, CSV): a bare ticker is read as a US listing, `btc.v` or `005930.kr` name theirs. */
const price: Read = async (asset, get) => {
  const s = asset.toLowerCase().replace(/[^a-z0-9.^-]/g, '');
  if (!s) return null;
  const res = await get(`https://stooq.com/q/l/?${new URLSearchParams({ s: s.includes('.') ? s : s + '.us', f: 'sd2t2ohlcv', h: '', e: 'csv' })}`);
  if (!res.ok) return null;
  const row = (await res.text()).trim().split('\n')[1]?.split(',');
  if (!row || row.length < 8 || row[1] === 'N/D') return null;
  return `${row[0]!.toUpperCase()}: last ${row[6]} (open ${row[3]}, high ${row[4]}, low ${row[5]}) on ${row[1]} ${row[2]} (exchange time)`;
};

export const LOOKS: Readonly<Record<string, Read>> = { weather, news, price };

/** The reading of one look, as text for the agent's next call; the same plain words as mail's when nothing can be read. */
export async function lookedUp(look: string, subject: string, get: (u: string, init?: RequestInit) => Promise<Response> = fetch): Promise<string> {
  const what = quoted(subject, 80);
  if (!Object.hasOwn(LOOKS, look) || !what) return 'could not be read';
  const timed: Fetch = (u, init) => get(String(u), { ...init, signal: AbortSignal.timeout(LOOK_MS) });
  const text = await LOOKS[look]!(what, timed).catch(() => null);
  return text ? plain(text).slice(0, LOOK_CHARS) : 'could not be read';
}
