/*
 * What a shared link says about itself where it is sent (KakaoTalk, iMessage, Slack read the shell's <meta>, not the
 * app). The shell names tiffin alone (web/index.html); a link to one page, /?p=<id>, names that page: its title, its
 * line, its cover, only where the page plays for whoever opens the link (src/page/link.ts canSee).
 * Owner 12-11: a link sent from the app showed nothing where it landed.
 */
import { CARD_FILE, CARD_H, CARD_W } from './card.js';

const PAGE = /^pg_[a-z0-9]{12,32}$/;
const FILE = /^[\w.-]+$/;
const SHELL_TAGS = /[ \t]*<meta (?:property="og:[a-z_:]+"|name="twitter:[a-z]+") content="[^"]*">\n?/g;

/** Dark ink on a light colour, white on a dark one: the app's own rule (web/src/badge.ts inkOn). */
const inkOn = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#1c1c1e' : '#fff';
};
/** The umbrella as the app draws it (web/src/Brolly.ts), in the shell before the app is there. */
export const BROLLY = `<span class="brolly" aria-hidden="true"><span class="turn"><span class="shaft"></span><span class="hook"></span>${[0, 1, 2, 3, 4, 5].map((k) => `<b style="--k:${k}"><i></i></b>`).join('')}</span></span>`;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The shell with the tags of the page its link names, or null when it names none that is kept. */
export async function sharedShell(html: string, db: D1Database | undefined, id: string | null, origin: string, place = '', sees: (row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }) => Promise<boolean> = async () => false, key: string | null = null): Promise<string | null> {
  if (!db || !id || !PAGE.test(id) || !html.includes('</head>')) return null;
  const r = await db.prepare('SELECT id, made_by, link_gen, COALESCE(lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = pages.take_of)) AS lounge_at, title, subtitle, cover, color, updated_at FROM pages WHERE id = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL').bind(id, place).first<{ id: string; made_by: string; link_gen: number; lounge_at: number | null; title: string; subtitle: string | null; cover: string | null; color?: string | null; updated_at: number }>();
  // Named only to whom the page plays for (src/page/link.ts): the Lounge, its owner, a shared link's key.
  if (!r || !(await sees(r))) return null;
  // A private page's front is opened by the same key as its link (src/page/link.ts: its files follow the page).
  const front = r.cover ? `${origin}/play/${id}/assets/${r.cover}${key && r.lounge_at === null ? `?k=${encodeURIComponent(key)}` : ''}` : '';
  const tags: [string, string][] = [
    ['og:site_name', 'tiffin'], ['og:type', 'article'], ['og:title', r.title],
    ...(r.subtitle ? [['og:description', r.subtitle] as [string, string]] : []),
    // The whole cover at a lying shape (card.ts), by an address of its own for each change: a site keeps the picture it read.
    ...(r.cover ? [['og:image', `${origin}/play/${id}/${CARD_FILE}?v=${r.updated_at.toString(36)}${key && r.lounge_at === null ? `&k=${encodeURIComponent(key)}` : ''}`], ['og:image:type', 'image/jpeg'],
      ['og:image:width', String(CARD_W)], ['og:image:height', String(CARD_H)], ['og:image:alt', r.title]] as [string, string][] : []),
    ['og:url', `${origin}/?p=${id}${key ? `&k=${encodeURIComponent(key)}` : ''}`],
  ];
  const lines = tags.map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`);
  lines.push(`<meta name="twitter:card" content="${r.cover ? 'summary_large_image' : 'summary'}">`);
  // Owner 12-18 (VC Lounge A1): until the page has drawn, the screen holds its front, where the opening mark was (index.html).
  if (r.cover && FILE.test(r.cover)) {
    lines.push(`<link rel="preload" as="image" href="${front}">`);
    // The front is a phone's shot: on a wide screen its light lies over all of it and it stands in the middle, its sides melting into that light, as in the app (styles.css), never a phone's shape that
    // then turns into a wide page; with less motion it stands at its own shape in the middle, on the page's colour.
    const ground = r.color && /^#[0-9a-f]{3,8}$/i.test(r.color) ? r.color : '#000';
    lines.push(`<style>html[data-arrive='page'] #opening { display: grid; background: ${ground} url("${front}") center / cover no-repeat; } @media (min-width: 720px) { html[data-arrive='page'] #opening { background-size: contain; } } @media (min-width: 720px) and (prefers-reduced-motion: no-preference) { html[data-arrive='page'] #opening { background-size: 0 0; overflow: hidden; } html[data-arrive='page'] #opening::before { content: ''; position: absolute; inset: -96px; background: url("${front}") center / cover no-repeat; filter: blur(48px); } html[data-arrive='page'] #opening::after { content: ''; position: absolute; top: 0; bottom: 0; left: 50%; aspect-ratio: 390 / 844; translate: -50%; background: url("${front}") center / cover no-repeat; -webkit-mask-image: linear-gradient(90deg, transparent, #000 36%, #000 64%, transparent); mask-image: linear-gradient(90deg, transparent, #000 36%, #000 64%, transparent); } } html[data-arrive='page'] #opening img { display: none; } @media (prefers-reduced-motion: no-preference) { @keyframes nearer { to { scale: 1.08; } } html[data-arrive='page'] #opening { animation: nearer 12s cubic-bezier(.22, .61, .36, 1) both; } }</style>`);
  }
  // With no front, tiffin's umbrella on its colour, as the app shows it while it waits (web/src/Brolly.ts, styles.css): never a black screen, never its name alone.
  else {
    const ground = r.color && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#101010';
    lines.push(`<style>html[data-arrive='page'] #opening { display: grid; background: ${ground}; --say: ${ground}; --say-ink: ${inkOn(ground)}; } html[data-arrive='page'] #opening img { display: none; }</style>`);
    html = html.replace('<div id="opening">', () => `<div id="opening">${BROLLY}`);
  }
  // The tab, the history and what a browser's own Share sends carry the work's name (web/src/stand.ts titleOf keeps it as the person goes on).
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(r.title)} · tiffin</title>`);
  return html.replace(SHELL_TAGS, '').replace('</head>', lines.join('\n') + '\n</head>');
}
