/*
 * What a shared link says about itself where it is sent (KakaoTalk, iMessage, Slack read the shell's <meta>, not the
 * app). The shell names tiffin alone (web/index.html); a link to one page, /?p=<id>, names that page: its title, its
 * line, its cover, only where the page plays for whoever opens the link (src/page/link.ts canSee).
 * Owner 12-11: a link sent from the app showed nothing where it landed.
 */
import { CARD_FILE, CARD_H, CARD_W } from './card.js';
import { COVER_NAME } from './covers.js';
import { DARK_NAME } from './shots.js';
import { asWork } from './home.js';
import { saying, type Told } from '../tongue/shown.js';

export const PAGE = /^pg_[a-z0-9]{12,32}$/;
const FILE = /^[\w.-]+$/;
const SHELL_TAGS = /[ \t]*<meta (?:property="og:[a-z_:]+"|name="twitter:[a-z]+") content="[^"]*">\n?/g;

/** Dark ink on a light colour, white on a dark one: the app's own rule (web/src/badge.ts inkOn). */
const inkOn = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#1c1c1e' : '#fff';
};
/** The light over what is on its way as the app draws it (web/src/Passing.ts), in the shell before the app is there; `on` is the plain colour it goes over. */
export const passing = (on?: string): string => `<span class="passing"${on && inkOn(on) !== '#fff' ? ' data-shade=""' : ''} aria-hidden="true"></span>`;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The page a link names, as its address says it. */
export interface PageRow { id: string; made_by: string; link_gen: number; lounge_at: number | null; title: string; subtitle: string | null; cover: string | null; color?: string | null; updated_at: number }
export const pageRow = (db: D1Database, id: string, place: string): Promise<PageRow | null> => db.prepare('SELECT id, made_by, link_gen, COALESCE(lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = pages.take_of)) AS lounge_at, title, subtitle, cover, color, updated_at FROM pages WHERE id = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL').bind(id, place).first<PageRow>();

/** The shell with the tags of the page its link names, or null when it names none that is kept. */
export async function sharedShell(html: string, db: D1Database | undefined, id: string | null, origin: string, place = '', sees: (row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }) => Promise<boolean> = async () => false, key: string | null = null, /** What it is to its viewer in their tongue, and the one it is in where their browser may translate it (src/tongue/shown.ts). */ tells: (row: { id: string; made_by: string; lounge_at: number | null; link_gen: number; title: string; subtitle: string | null }) => Promise<Told | null> = async () => null, /** The key it opens by from a Home Screen (home.ts): the one in its address, or for its maker its live link's. */ opener: (row: PageRow) => Promise<string | null> = async () => key): Promise<string | null> {
  if (!db || !id || !PAGE.test(id) || !html.includes('</head>')) return null;
  const r = await pageRow(db, id, place);
  // Named only to whom the page plays for (src/page/link.ts): the Lounge, its owner, a shared link's key.
  if (!r || !(await sees(r))) return null;
  // A private page's front is opened by the same key as its link (src/page/link.ts: its files follow the page).
  const told = await tells(r).catch(() => null), ours = r.cover === COVER_NAME, opens = key && r.lounge_at === null ? [`k=${encodeURIComponent(key)}`] : [];
  // Its first screen in its viewer's tongue where there is one (src/tongue/front.ts), and as it was written.
  const frontAt = (name: string, ...q: string[]): string => `${origin}/play/${id}/assets/${name}${q.length ? '?' + q.join('&') : ''}`;
  const written = r.cover ? frontAt(r.cover, ...opens) : '', put = ours && told?.front ? [`hl=${told.front}`] : [], front = r.cover ? frontAt(r.cover, ...opens, ...put) : '';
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
    // tiffin's own shot is a phone's alone, and has a second one for a dark phone where the page follows it (dark.ts); a maker's picture is one.
    const dark = ours ? front.replace(COVER_NAME, DARK_NAME) : null, phone = '(max-width: 719.98px) and (prefers-color-scheme:';
    lines.push(dark ? `<link rel="preload" as="image" href="${esc(front)}" media="${phone} light)"><link rel="preload" as="image" href="${esc(dark)}" media="${phone} dark)">` : `<link rel="preload" as="image" href="${front}">`);
    // On a wide screen, as in the app (styles.css): a picture the maker chose lies out of focus over all of it, tiffin's own shot of a phone's
    // screen is left out for its colour; with less motion the maker's picture stands at its own shape in the middle.
    const ground = r.color && /^#[0-9a-f]{3,8}$/i.test(r.color) ? r.color : '#000', on = "html[data-arrive='page'] #opening";
    lines.push(`<style>${on} { display: grid; background: ${ground} url("${front}") center / cover no-repeat; } ${on} img { display: none; } @media (max-width: 719.98px) { ${on} > .passing { display: none; } }`
      + (dark ? ` @media ${phone} dark) { ${on} { background-image: url("${dark}"); } } @media (min-width: 720px) { ${on} { background-image: none; } }`
          // Who has every work played as it was written (public/look.js) sees that one.
          + (put.length ? ` @media (max-width: 719.98px) { html[data-written][data-arrive='page'] #opening { background-image: url("${written}"); } } @media ${phone} dark) { html[data-written][data-arrive='page'] #opening { background-image: url("${written.replace(COVER_NAME, DARK_NAME)}"); } }` : '')
        : ` @media (min-width: 720px) { ${on} { background-size: contain; } } @media (min-width: 720px) and (prefers-reduced-motion: no-preference) { ${on} { background-size: 0 0; overflow: hidden; } ${on}::before { content: ''; position: absolute; inset: -96px; background: url("${front}") center / cover no-repeat; filter: blur(48px); }`
          + ` } @media (max-width: 719.98px) and (prefers-reduced-motion: no-preference) { @keyframes nearer { to { scale: 1.08; } } ${on} { animation: nearer 12s cubic-bezier(.22, .61, .36, 1) both; } }`) + '</style>');
    html = html.replace('<div id="opening">', () => `<div id="opening" data-front>${passing(dark && ground.length === 7 ? ground : undefined)}`);
  }
  // With no front, its colour and the light over it, as in the app while it waits (web/src/Passing.ts, styles.css): never a black screen, never its name alone.
  else {
    const ground = r.color && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#101010';
    lines.push(`<style>html[data-arrive='page'] #opening { display: grid; background: ${ground}; } html[data-arrive='page'] #opening img { display: none; }</style>`);
    html = html.replace('<div id="opening">', () => `<div id="opening" data-bare>${passing(ground)}`);
  }
  // The tab, the history and what a browser's own Share sends carry the work's name (web/src/stand.ts titleOf keeps it as the person goes on).
  html = html.replace(/<title>[^<]*<\/title>/, () => `<title>${esc(told?.title ?? r.title)} · tiffin</title>`);
  html = asWork(html, r, told?.title ?? r.title, await opener(r), esc);
  return saying(html, told?.says ?? null).replace(SHELL_TAGS, '').replace('</head>', lines.join('\n') + '\n</head>');
}
