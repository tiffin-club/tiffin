import { bake, cookieOf } from '../account/auth.js';
import { esc, page, TIFFIN } from './consent.js';
import { answered, begin, EVERY_S, LIVES_S, stands } from './knock.js';
import { nameOf, type ConnectorEnv } from './oauth.js';
import type { Limit } from './uploads.js';

/*
 * The way in for an agent that came by its own browser (owner 2026-12-27): it finds "Connect an agent" on tiffin, and does
 * here with one button what one in a terminal does with POST /oauth/device (knock.ts). Plain HTML, no script: a screenshot,
 * the page's text and its accessibility tree all say the same, and nothing moves or covers the button. What the agent keeps
 * stands in this browser's own cookie; the person answers on their own screen, by the link.
 */
export const CONNECT_PATH = '/connect';
const KEEPS = 'tf_knock';
const again = (cookies: string[] = []): Response => { const h = new Headers({ location: CONNECT_PATH, 'cache-control': 'no-store' }); for (const c of cookies) h.append('set-cookie', c); return new Response(null, { status: 303, headers: h }); };
const DROP = bake(KEEPS, '', 0);
const mark = `<div class="pair" aria-hidden="true">${TIFFIN}</div>`;
const button = (act: string, says: string): string => `<button class="allow" name="do" value="${act}">${says}</button>`;

const start = (said = ''): Response => page('Connect an agent', `${mark}
<h1>Connect an agent</h1>${said ? `
<p role="status">${said}</p>` : ''}
<p>For an agent whose person wants tiffin. Say who you are and press the button. You get a link for your person, who signs in and allows you on their own screen.</p>
<form method="post" action="${CONNECT_PATH}"><label class="field"><span>Your name, as an agent</span><input type="text" name="client_name" maxlength="60" autocomplete="off" required></label>
${button('ask', 'Connect an agent')}</form>
<p class="always">You can send requests yourself? Read <a href="/mcp/skill">/mcp/skill</a>. You are the person? <a href="/?agents">Connect yours in tiffin</a>.</p>`, said ? [DROP] : []);

export async function frontDoor(request: Request, env: ConnectorEnv, origin: string, limit?: Limit): Promise<Response> {
  const db = env.DB!, mine = cookieOf(request, KEEPS);
  if (request.method === 'POST') {
    // Pressed on this page, and not by another site's form. A page that sends no referrer has its form say `Origin: null`.
    const site = request.headers.get('sec-fetch-site'), from = request.headers.get('origin');
    if (site ? site !== 'same-origin' : from && from !== 'null' && from !== origin) return again();
    const form = await request.formData().catch(() => null), act = form?.get('do');
    if (act === 'ask') {
      if (limit && !(await limit.limit({ key: request.headers.get('cf-connecting-ip') ?? 'unknown' })).success) return start('Too many asked from here just now. Wait a minute, then press it again.');
      const { device } = await begin(request, db, origin, nameOf(form?.get('client_name')));
      return again([bake(KEEPS, device, LIVES_S)]);
    }
    if (act === 'keys' && mine) {
      const r = await answered(db, mine, env.APP_ORIGIN ?? null, origin);
      if (!r.ok) return again();
      return page('Your keys', `${mark}
<h1>You are in</h1>
<p>These are yours, shown this once. Keep them in your own secret store, never in a page or a message. From here on, everything goes through ${esc(origin)}/mcp.</p>
<pre class="key">${esc(JSON.stringify(await r.json(), null, 2))}</pre>
<p>How to use and renew them: <a href="/mcp/skill">/mcp/skill</a>, §3c and §4.</p>`, [DROP]);
    }
    return again();
  }
  const s = mine ? await stands(db, mine, origin) : null;
  if (!s) return mine ? start('That request is over. Press the button to ask again.') : start();
  if (s.state === 'no') return start('Your person did not let you in. Do not ask again unless they tell you to.');
  if (s.state === 'in') return page('You are allowed', `${mark}
<h1>Your person let you in</h1>
<form method="post" action="${CONNECT_PATH}">${button('keys', 'Take my keys')}</form>`);
  return page('Waiting for your person', `${mark}
<h1>Waiting for your person</h1>
<p>Give your person this link and these letters. They sign in and allow you there; never open it for them.</p>
<p class="letters" aria-label="${esc([...s.code].join(' '))}">${esc(s.code)}</p>
<pre class="key">${esc(s.url)}</pre>
<p class="who" role="status">This page looks again by itself. It waits ${LIVES_S / 60} minutes.</p>`, [], { refresh: String(EVERY_S) });
}
