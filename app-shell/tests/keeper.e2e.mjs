// Yours? on an open source project's channel, end to end: the real worker (its own empty D1), a real browser, and a GitHub that is a stand-in,
// at github.com in the browser and behind the worker's own fetch. It checks the plumbing, as GitHub's docs say it answers; what GitHub itself says is keeper.live.mjs.
// node tests/keeper.e2e.mjs [port]
import { execSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
const require = createRequire(import.meta.url), { chromium } = require('playwright'), { unstable_startWorker } = require('wrangler');
const port = Number(process.argv[2] ?? 8951), BASE = `http://localhost:${port}`, CWD = new URL('..', import.meta.url).pathname, STATE = mkdtempSync(tmpdir() + '/tiffin-keeper-'), OF = 'https://github.com/loomlab/Loom', built = '/api/built?url=' + encodeURIComponent(OF);
process.chdir(CWD); execSync(`npx wrangler d1 migrations apply DB --local --persist-to ${STATE}`, { stdio: 'ignore' });
/** GitHub: who is signed in there, what the repository says of them, and the codes it gave out, each with its challenge. */
const gh = { as: { id: 7, login: 'mina-gh' }, repo: { status: 200, body: { id: 42, private: false, permissions: { admin: true, maintain: true, push: true, triage: true, pull: true } } }, codes: new Map(), keys: new Map(), asked: [], down: false };
const github = async (request) => {
  const u = new URL(request.url), path = u.host + u.pathname; if (!/(^|\.)github\.com$/.test(u.host)) return new Response('no way out', { status: 502 });
  gh.asked.push(path); if (gh.down) return new Response('unicorn', { status: 503 });
  if (path === 'github.com/login/oauth/access_token') { const b = new URLSearchParams(await request.text()), c = gh.codes.get(b.get('code')); gh.codes.delete(b.get('code'));
    if (!c || c.challenge !== createHash('sha256').update(b.get('code_verifier') ?? '').digest('base64url') || c.back !== b.get('redirect_uri') || b.get('client_secret') !== 'gh-secret') return Response.json({ error: 'bad_verification_code' });
    const key = 'gho_' + randomBytes(8).toString('hex'); gh.keys.set(key, c.as); return Response.json({ access_token: key, scope: '', token_type: 'bearer' }); }
  const who = gh.keys.get((request.headers.get('authorization') ?? '').replace('Bearer ', '')); if (!who) return Response.json({ message: 'Bad credentials' }, { status: 401 });
  if (path === 'api.github.com/user') return Response.json(who); if (path === 'api.github.com/repos/loomlab/Loom') return Response.json(gh.repo.body, { status: gh.repo.status }); return Response.json({ message: 'Not Found' }, { status: 404 });
};
const vars = { STAGING_PASS: 'e2e', PAGES_PER_DAY: 'off', VAULT_SECRET: randomBytes(32).toString('base64'), APP_ORIGIN: BASE, GITHUB_CLIENT_ID: 'gh-id', GITHUB_CLIENT_SECRET: 'gh-secret' };
let bad = 0, n = 0; const ok = (yes, m, saw) => { n++; if (!yes) bad++; console.log((yes ? 'ok   ' : 'NOT  ') + m + (yes ? '' : ' :: ' + JSON.stringify(saw))); };
const worker = await unstable_startWorker({ config: CWD + 'wrangler.toml', bindings: Object.fromEntries(Object.entries(vars).map(([k, value]) => [k, { type: 'plain_text', value }])), dev: { server: { hostname: '127.0.0.1', port }, inspector: false, watch: false, persist: STATE, logLevel: 'error', registry: STATE + '/registry', outboundService: github } });
const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
try {
  await worker.ready;
  const person = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }), p = await ctx.newPage(), at = [];
    // github.com as the browser sees it: Continue gives a code for whoever is signed in there; Cancel says access_denied.
    await ctx.route('https://github.com/**', (r) => { const u = new URL(r.request().url()), q = u.searchParams, back = q.get('redirect_uri'), s = q.get('state'); at.push(u.href); const code = randomBytes(6).toString('hex'); gh.codes.set(code, { challenge: q.get('code_challenge'), back, as: { ...gh.as } }); return r.fulfill({ contentType: 'text/html', body: `<a id=go href="${back}?code=${code}&amp;state=${s}">Continue</a> <a id=no href="${back}?error=access_denied&amp;state=${s}">Cancel</a>` }); });
    // Playwright does not see where a redirect goes: the way to github.com is taken from the worker's own answer and walked as a step of its own.
    await ctx.route('**/auth/github/start**', async (r) => { const x = await r.fetch({ maxRedirects: 0 }), to = x.headers().location ?? ''; return to.startsWith('https://github.com/') ? r.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(to)})</script>` }) : r.fulfill({ response: x }); });
    const j = (path, method = 'GET', body) => p.evaluate(async ([u, m, b]) => { const r = await fetch(u, { method: m, headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, ...(b ? { body: JSON.stringify(b) } : {}) }); return { s: r.status, j: await r.json().catch(() => null) }; }, [path, method, body]);
    const signIn = async () => { await j('/auth/test', 'POST', {}); await j('/api/age', 'POST', { year: 1990 }); await j('/api/join', 'POST', {}); return (await j('/api/me')).j.person; };
    /** Yours?, then Continue or Cancel, and where they land. */
    const yours = async (press = 'go') => { await p.goto(BASE + '/auth/github/start?url=' + encodeURIComponent(OF)); await p.waitForURL((u) => u.host === 'github.com' || u.searchParams.has('kept'), { timeout: 8000 }); if (!p.url().startsWith('https://github.com')) return new URL(p.url()).searchParams.get('kept'); const href = await p.locator('#' + press).getAttribute('href'); const land = new Promise((r) => p.on('response', (x) => { if (x.url().includes('/auth/github/callback')) r(x.headers().location ?? x.status()); })); await p.click('#' + press); const to = await land; await p.waitForLoadState('domcontentloaded'); return { kept: typeof to === 'string' ? new URL(to).searchParams.get('kept') : to, built: typeof to === 'string' ? new URL(to).searchParams.get('built') : null, href }; };
    await p.goto(BASE + '/'); return { ctx, p, j, at, signIn, yours }; };
  const mina = await person(), theo = await person();
  ok(await mina.yours() === 'SIGN_IN', 'with nobody signed in to tiffin it goes back to the channel and says so');
  const me = await mina.signIn(); await theo.signIn(); await mina.p.goto(BASE + '/');
  ok((await mina.j(built)).j.pages.length === 0 && !(await mina.j(built)).j.keeper, 'a channel with no work and no keeper answers');
  const no = await mina.yours('no'); ok(no.kept === 'CANCELLED' && no.built === OF && !gh.asked.length, 'Cancel comes back to the same channel and nothing is asked of GitHub', [no, gh.asked]);
  const t0 = Date.now(), y = await mina.yours(); const q = new URL(mina.at.at(-1)).searchParams;
  ok(y.kept === 'ok' && y.built === OF, `Continue: the keeper is shown (${Date.now() - t0} ms, with a stand-in for GitHub)`, y);
  ok(q.get('scope') === null && q.get('code_challenge_method') === 'S256' && q.get('redirect_uri') === BASE + '/auth/github/callback', 'GitHub was asked for no scope, with a challenge, and to come back here', [...q]);
  ok([...gh.asked].sort().join() === 'api.github.com/repos/loomlab/Loom,api.github.com/user,github.com/login/oauth/access_token', 'three questions to GitHub and no more', gh.asked);
  await mina.p.goto(BASE + '/'); const k = (await mina.j(built)).j.keeper, other = (await theo.j(built)).j.keeper; ok(k?.own === true && k.github === 'mina-gh' && other?.github === 'mina-gh' && !('own' in other), 'everyone sees them, and only they may change the words', [k, other, me]);
  await mina.p.goto(BASE + y.href.slice(BASE.length)); ok(/STATE_INVALID/.test(await mina.p.content()), 'the same way back a second time does nothing'); await mina.p.goto(BASE + '/');
  ok((await theo.j('/api/built/says', 'POST', { url: OF, says: 'x' })).s === 403, 'words by somebody else: 403');
  const said = await mina.j('/api/built/says', 'POST', { url: OF, says: '  Cloth and waves\nfrom one thread. ' }); ok(said.s === 200 && (await theo.j(built)).j.keeper.says === 'Cloth and waves from one thread.', 'the keeper\'s words, at once, for everyone', said);
  ok((await mina.j('/api/built/says', 'POST', { url: OF, says: 'a'.repeat(201) })).s === 400, 'over 200 letters: 400');
  gh.as = { id: 9, login: 'theo-gh' }; ok((await theo.yours()).kept === 'KEPT_ALREADY', 'a second keeper: the first one stays');
  gh.repo.body.permissions = { admin: false, maintain: false, push: true, triage: true, pull: true }; ok((await theo.yours()).kept === 'NOT_KEEPER', 'who can only push is not one');
  gh.repo.status = 404; ok((await theo.yours()).kept === 'NO_REPO', 'a repository that is not there'); gh.repo.status = 200;
  gh.down = true; ok((await mina.yours()).kept === 'GITHUB_DOWN', 'GitHub down is said'); await theo.p.goto(BASE + '/'); ok(Boolean((await theo.j(built)).j.keeper), 'and what stood before stays'); gh.down = false;
  // Handed on: Theo opens the way back Mina's own press made.
  gh.as = { id: 7, login: 'mina-gh' }; await mina.p.goto(BASE + '/auth/github/start?url=' + encodeURIComponent(OF)); await mina.p.waitForURL((u) => u.host === 'github.com'); const hers = await mina.p.locator('#go').getAttribute('href'); await theo.p.goto(hers); ok(/STATE_INVALID/.test(await theo.p.content()), 'somebody else opening her way back is refused');
  ok((await mina.yours()).kept === 'NOT_KEEPER', 'asked again once she is no longer one'); await theo.p.goto(BASE + '/'); ok(!(await theo.j(built)).j.keeper, 'the mark, the face and the words go at once');
} catch (e) { bad++; console.log('STOP', e.stack); } finally { console.log(`${n} asked, ${bad} not`); await browser.close(); await worker.dispose(); process.exit(bad ? 1 : 0); }
