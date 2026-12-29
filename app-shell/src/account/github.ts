/*
 * GitHub, asked once who somebody is and what they are to one repository (src/page/steward.ts). Authorization code + PKCE S256,
 * and no scope: a token of it reads what anyone may read. The token is used for two questions and ended with GitHub before
 * anything is answered; neither it nor what renews it is kept, returned or logged. No address of theirs is asked for.
 * It is no way to sign in to tiffin.
 */
const AUTHORIZE = 'https://github.com/login/oauth/authorize', TOKEN = 'https://github.com/login/oauth/access_token', API = 'https://api.github.com';
const ASKER = 'tiffin.club-steward/1.0 (+https://tiffin.club)', MS = 10_000, HOPS = 3;

export interface GithubApp { id: string; secret: string; redirectUri: string }
export interface GithubPerson { id: number; login: string }
/** `mine`: what GitHub says this person may do there; null where it says nothing of it. */
export interface GithubRepo { id: number; url: string; open: boolean; owner: { id: number; org: boolean }; mine: { admin: boolean; maintain: boolean } | null }
/** GitHub did not answer, or not as it says it does. */
export class GithubSilent extends Error {}

export function githubUrl(app: GithubApp, state: string, challenge: string): string {
  // Which account it is, is theirs to pick each time: one browser may hold several.
  return `${AUTHORIZE}?${new URLSearchParams({ client_id: app.id, redirect_uri: app.redirectUri, state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account', allow_signup: 'false' })}`;
}

/** Who came back with `code`, and the repository at `url` as they see it: null where they see none. */
export async function askGithub(app: GithubApp, code: string, verifier: string, url: string): Promise<{ person: GithubPerson; repo: GithubRepo | null }> {
  const said = await json(await send(TOKEN, { method: 'POST', body: new URLSearchParams({ client_id: app.id, client_secret: app.secret, code, redirect_uri: app.redirectUri, code_verifier: verifier }) }));
  const token = said.access_token;
  if (typeof token !== 'string') throw new GithubSilent('no token');
  try {
    const [who, there] = await Promise.all([read('/user', token), read('/repos/' + url.slice('https://github.com/'.length), token)]);
    if (!who || typeof who.id !== 'number' || typeof who.login !== 'string') throw new GithubSilent('no person');
    return { person: { id: who.id, login: who.login }, repo: there && repoOf(there) };
  } finally {
    // The token alone, not what they agreed to: asked again later, GitHub need not ask them again. It ends by itself where this fails.
    await send(`${API}/applications/${app.id}/token`, { method: 'DELETE', headers: { authorization: 'Basic ' + btoa(`${app.id}:${app.secret}`), 'content-type': 'application/json' }, body: JSON.stringify({ access_token: token }) })
      .then((r) => { if (r.status !== 204) throw new Error(String(r.status)); }).catch(() => console.error(JSON.stringify({ level: 'error', event: 'github.token.not_ended' })));
  }
}

type Said = Record<string, unknown>;
function repoOf(r: Said): GithubRepo {
  const owner = r.owner as Said | undefined, mine = r.permissions as Said | undefined;
  if (typeof r.id !== 'number' || typeof r.html_url !== 'string' || typeof owner?.id !== 'number') throw new GithubSilent('no repository');
  return { id: r.id, url: r.html_url, open: r.private === false, owner: { id: owner.id, org: owner.type !== 'User' }, mine: mine ? { admin: mine.admin === true, maintain: mine.maintain === true } : null };
}
async function send(url: string, init: RequestInit): Promise<Response> {
  try { return await fetch(url, { ...init, redirect: 'manual', signal: AbortSignal.timeout(MS), headers: { accept: 'application/json', 'user-agent': ASKER, ...init.headers } }); } catch { throw new GithubSilent('no answer'); }
}
async function json(r: Response): Promise<Said> {
  const said = r.ok ? await r.json().catch(() => null) as Said | null : null;
  if (!said) throw new GithubSilent(String(r.status));
  return said;
}
/** One thing of GitHub's API; null where there is none. A repository that was renamed is led on to, within the API alone: the token goes nowhere else. */
async function read(path: string, token: string): Promise<Said | null> {
  let at = API + path;
  for (let i = 0; i <= HOPS; i++) {
    const r = await send(at, { headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json' } }), to = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && to) {
      const next = new URL(to, at);
      if (next.origin !== API) break;
      at = next.href; continue;
    }
    if ([404, 410, 451].includes(r.status)) return null;
    return json(r);
  }
  throw new GithubSilent('led away');
}
