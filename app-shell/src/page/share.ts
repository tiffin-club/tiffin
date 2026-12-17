/*
 * What a shared link says about itself where it is sent (KakaoTalk, iMessage, Slack read the shell's <meta>, not the
 * app). The shell names tiffin alone (web/index.html); a link to one page, /?p=<id>, names that page: its title, its
 * line, its cover. A page's link is already open to whoever holds it (GET /api/pages/<id>), so this tells nothing more.
 * Owner 12-11: a link sent from the app showed nothing where it landed.
 */
const PAGE = /^pg_[a-z0-9]{12,32}$/;
const SHELL_TAGS = /[ \t]*<meta (?:property="og:[a-z_:]+"|name="twitter:[a-z]+") content="[^"]*">\n?/g;

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The shell with the tags of the page its link names, or null when it names none that is kept. */
export async function sharedShell(html: string, db: D1Database | undefined, id: string | null, origin: string, place = ''): Promise<string | null> {
  if (!db || !id || !PAGE.test(id) || !html.includes('</head>')) return null;
  const r = await db.prepare('SELECT title, subtitle, cover FROM pages WHERE id = ? AND place = ? AND disabled_at IS NULL').bind(id, place).first<{ title: string; subtitle: string | null; cover: string | null }>();
  if (!r) return null;
  const tags: [string, string][] = [
    ['og:site_name', 'tiffin'], ['og:type', 'article'], ['og:title', r.title],
    ...(r.subtitle ? [['og:description', r.subtitle] as [string, string]] : []),
    ...(r.cover ? [['og:image', `${origin}/play/${id}/assets/${r.cover}`] as [string, string]] : []),
    ['og:url', `${origin}/?p=${id}`],
  ];
  const lines = tags.map(([k, v]) => `<meta property="${k}" content="${esc(v)}">`);
  lines.push(`<meta name="twitter:card" content="${r.cover ? 'summary_large_image' : 'summary'}">`);
  return html.replace(SHELL_TAGS, '').replace('</head>', lines.join('\n') + '\n</head>');
}
