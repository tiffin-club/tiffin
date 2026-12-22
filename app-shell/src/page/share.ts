/*
 * What a shared link says about itself where it is sent (KakaoTalk, iMessage, Slack read the shell's <meta>, not the
 * app). The shell names tiffin alone (web/index.html); a link to one page, /?p=<id>, names that page: its title, its
 * line, its cover, only where the page plays for whoever opens the link (src/page/link.ts canSee).
 * Owner 12-11: a link sent from the app showed nothing where it landed.
 */
const PAGE = /^pg_[a-z0-9]{12,32}$/;
const FILE = /^[\w.-]+$/;
const SHELL_TAGS = /[ \t]*<meta (?:property="og:[a-z_:]+"|name="twitter:[a-z]+") content="[^"]*">\n?/g;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The shell with the tags of the page its link names, or null when it names none that is kept. */
export async function sharedShell(html: string, db: D1Database | undefined, id: string | null, origin: string, place = '', sees: (row: { id: string; made_by: string; lounge_at: number | null; link_gen: number }) => Promise<boolean> = async () => false, key: string | null = null): Promise<string | null> {
  if (!db || !id || !PAGE.test(id) || !html.includes('</head>')) return null;
  const r = await db.prepare('SELECT id, made_by, link_gen, COALESCE(lounge_at, (SELECT q.lounge_at FROM pages q WHERE q.id = pages.take_of)) AS lounge_at, title, subtitle, cover, color FROM pages WHERE id = ? AND place = ? AND disabled_at IS NULL AND deleted_at IS NULL').bind(id, place).first<{ id: string; made_by: string; link_gen: number; lounge_at: number | null; title: string; subtitle: string | null; cover: string | null; color?: string | null }>();
  // Named only to whom the page plays for (src/page/link.ts): the Lounge, its owner, a shared link's key.
  if (!r || !(await sees(r))) return null;
  // A private page's front is opened by the same key as its link (src/page/link.ts: its files follow the page).
  const front = r.cover ? `${origin}/play/${id}/assets/${r.cover}${key && r.lounge_at === null ? `?k=${encodeURIComponent(key)}` : ''}` : '';
  const tags: [string, string][] = [
    ['og:site_name', 'tiffin'], ['og:type', 'article'], ['og:title', r.title],
    ...(r.subtitle ? [['og:description', r.subtitle] as [string, string]] : []),
    ...(r.cover ? [['og:image', front] as [string, string]] : []),
    ['og:url', `${origin}/?p=${id}${key ? `&k=${encodeURIComponent(key)}` : ''}`],
  ];
  const lines = tags.map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`);
  lines.push(`<meta name="twitter:card" content="${r.cover ? 'summary_large_image' : 'summary'}">`);
  // Owner 12-18 (VC Lounge A1): until the page has drawn, the screen holds its front, where the opening mark was (index.html).
  if (r.cover && FILE.test(r.cover)) {
    lines.push(`<link rel="preload" as="image" href="${front}">`);
    // The front is a phone's shot: on a wide screen it stands at its own shape in the middle, on the page's colour, not blown up to the width.
    const ground = r.color && /^#[0-9a-f]{3,8}$/i.test(r.color) ? r.color : '#000';
    lines.push(`<style>html[data-arrive='page'] #opening { display: grid; background: ${ground} url("${front}") center / cover no-repeat; } @media (min-width: 720px) { html[data-arrive='page'] #opening { background-size: contain; } } html[data-arrive='page'] #opening img { display: none; }</style>`);
  }
  return html.replace(SHELL_TAGS, '').replace('</head>', lines.join('\n') + '\n</head>');
}
