import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { handle } from '../src/index.js';
import { clearKeyCache } from '../src/auth.js';
import { d1 } from './d1.mjs';

/*
 * admin.tiffin.club: three gates that never fail open (Access JWT, whitelist, x-tiffin + audit_log), the catalog, the
 * review queues, knobs, beat and C-Side, and every one-click act. Real tiffin migrations on SQLite, real RS256 tokens.
 */
const NOW = Date.UTC(2026, 11, 23, 12, 0, 0);
const NOW_S = Math.floor(NOW / 1000);
const TEAM = 'https://tiffin-test.cloudflareaccess.com';
const AUD = 'aud-tiffin-admin-0123456789';
const OWNER = 'ckiwon7@gmail.com';
const SUPPORT = 'support@tiffin.club';
const SHA = 'a'.repeat(64);
const P_LOUNGE = 'pg_aaaaaaaaaaaaaaaaaa';
const P_PRIVATE = 'pg_bbbbbbbbbbbbbbbbbb';
const P_TRASHED = 'pg_cccccccccccccccccc';
const P_DOWN = 'pg_dddddddddddddddddd';
const P_HERMES = 'pg_eeeeeeeeeeeeeeeeee';
const P_TAKE = 'pg_ffffffffffffffffff';

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const JWK = { ...publicKey.export({ format: 'jwk' }), kid: 'kid-1', alg: 'RS256', use: 'sig' };
const JWKS = { keys: [JWK] };

const b64u = (s) => Buffer.from(s).toString('base64url');

function token(email, over = {}, opts = {}) {
  const claims = { aud: [AUD], iss: TEAM, exp: NOW_S + 3600, iat: NOW_S - 10, nbf: NOW_S - 10, sub: 'user-' + email, email, type: 'app', ...over };
  const header = { alg: opts.alg ?? 'RS256', kid: opts.kid ?? 'kid-1', typ: 'JWT' };
  const h = b64u(JSON.stringify(header));
  const p = b64u(JSON.stringify(claims));
  let sig;
  if (opts.tampered) sig = Buffer.alloc(256, 7).toString('base64url');
  else if (opts.alg === 'none') sig = '';
  else sig = createSign('RSA-SHA256').update(h + '.' + p).sign(privateKey).toString('base64url');
  return h + '.' + p + '.' + sig;
}

let jwksCalls = 0;
let jwksDown = false;
const fetchFn = async (url) => {
  jwksCalls++;
  if (jwksDown) throw new Error('network down');
  if (String(url) === TEAM + '/cdn-cgi/access/certs') return new Response(JSON.stringify(JWKS), { status: 200, headers: { 'content-type': 'application/json' } });
  return new Response('not found', { status: 404 });
};

function world(over = {}) {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at, shown_name) VALUES (?, ?, ?, '', 1, ?)").run('g_owner', OWNER, 'Kiwon Cho', 'Kiwon');
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 1)").run('g_other', 'other@x.test', 'Other Maker');
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, field, cadence, asked, made_at, asked_at) VALUES ('tr_tech', 'g_owner', 'tech', 'Technology', NULL, 'daily', 1, 1, 1)").run();
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, field, cadence, asked, made_at, asked_at) VALUES ('tr_food', 'g_other', 'food', 'Food', NULL, 'daily', 1, 1, 1)").run();

  const page = (id, o = {}) => {
    const v = { track_id: 'tr_tech', made_by: 'g_owner', title: id, subtitle: null, color: '#121110', made_at: 1000, updated_at: 1000, lounge_at: null, hidden_at: null, disabled_at: null, deleted_at: null, deleted_by: null, pinned_at: null, place: '', origin: 'tiffin', feat: null, take_of: null, ...o };
    raw.prepare('INSERT INTO pages (id, track_id, made_by, title, subtitle, color, made_at, updated_at, lounge_at, hidden_at, disabled_at, deleted_at, deleted_by, pinned_at, place, origin, feat, take_of) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(id, v.track_id, v.made_by, v.title, v.subtitle, v.color, v.made_at, v.updated_at, v.lounge_at, v.hidden_at, v.disabled_at, v.deleted_at, v.deleted_by, v.pinned_at, v.place, v.origin, v.feat, v.take_of);
  };
  page(P_LOUNGE, { title: 'Tech Radar', lounge_at: 1000, made_at: 1000, updated_at: 1000, feat: JSON.stringify({ kind: 'scene', hue: 4, dark: true, motion: 2, cat: 'tech' }) });
  page(P_PRIVATE, { title: 'Hidden Garden', track_id: 'tr_food', made_by: 'g_other', made_at: 2000, updated_at: 2000, feat: JSON.stringify({ kind: 'text', hue: -1, dark: true, motion: 0, cat: 'food' }) });
  page(P_TRASHED, { title: 'Old Draft', made_at: 3000, updated_at: 3000, deleted_at: 3100, deleted_by: 'person' });
  page(P_DOWN, { title: 'Taken Down Page', lounge_at: 1500, disabled_at: 4000, made_at: 2500, updated_at: 2500 });
  page(P_HERMES, { title: 'Hermes Page', place: 'hermes', made_at: 3500, updated_at: 3500, lounge_at: 3600 });
  page(P_TAKE, { title: 'A Take', track_id: 'tr_food', made_by: 'g_other', take_of: P_PRIVATE, made_at: 2100, updated_at: 2100 });

  raw.prepare("INSERT INTO page_views (page_id, viewer, day, via, at) VALUES (?, 'g_other', 1, 'lounge', 1100)").run(P_LOUNGE);
  raw.prepare("INSERT INTO page_views (page_id, viewer, day, via, at) VALUES (?, 'v:abc', 1, 'lounge', 1200)").run(P_LOUNGE);
  raw.prepare("INSERT INTO kept_pages (person_id, page_id, at) VALUES ('g_other', ?, 1300)").run(P_LOUNGE);
  raw.prepare("INSERT INTO page_reports (page_id, reporter, reason, note, at) VALUES (?, 'g_other', 'phishing', 'looks fake', 2200)").run(P_PRIVATE);
  raw.prepare("INSERT INTO page_reports (page_id, reporter, reason, note, at) VALUES (?, 'v:xyz', 'other', 'spam maybe', 2300)").run(P_PRIVATE);
  raw.prepare("INSERT INTO page_decisions (page_id, at, decision, reason, by, appeal_note, appeal_at, appeal_state) VALUES (?, 4000, 'disable', 'harm', 'old@x.test', 'it was a mistake', ?, 'waiting')").run(P_DOWN, NOW - 500);
  raw.prepare("INSERT INTO upload_appeals (sha, person_id, code, says, note, at) VALUES (?, 'g_other', 'PURPOSE', 'a login screen for my own app', 'please allow', ?)").run(SHA, NOW - 600);
  raw.prepare("INSERT INTO starter_pages (page_id, rank, at) VALUES (?, 1, ?)").run(P_LOUNGE, NOW - 900);
  raw.prepare("INSERT INTO settings (key, value, set_by, set_at) VALUES ('model_top', 'claude-sonnet-5-5', 'owner', ?)").run(NOW - 1000);
  raw.prepare("INSERT INTO beats (name, ok, code, release, at) VALUES ('weather', 1, '', 'abc1234', ?)").run(NOW - 60000);
  const day = new Date(NOW).toISOString().slice(0, 10);
  raw.prepare("INSERT INTO spend (key, day, n) VALUES ('cside:all', ?, 120)").run(day);
  raw.prepare("INSERT INTO spend (key, day, n) VALUES ('cside:eyes', ?, 60)").run(day);

  const R2 = { get: async (key) => (key === 'appeals/' + SHA + '.txt' ? { text: async () => '<!doctype html><p>appealed upload</p>' } : null) };
  const env = { DB: db, R2, ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, ADMIN_EMAILS: OWNER + ',' + SUPPORT, APP_ORIGIN: 'https://staging.tiffin.club', RELEASE: 'abc1234', MAKES_PER_DAY: '100', ...over };
  return { db, raw, env };
}

function call(env, url, init = {}, tok = token(OWNER)) {
  const headers = { ...(tok ? { 'Cf-Access-Jwt-Assertion': tok } : {}), ...(init.headers || {}) };
  return handle(new Request('https://admin.tiffin.club' + url, { ...init, headers }), env, NOW, fetchFn);
}
const getState = async (w, qs = '', tok) => (await call(w.env, '/api/state' + (qs ? '?' + qs : ''), {}, tok)).json();
const act = (w, body, tok = token(OWNER)) => call(w.env, '/api/action', { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: JSON.stringify(body) }, tok);
const lastAudit = (w) => w.raw.prepare('SELECT * FROM audit_log ORDER BY id DESC LIMIT 1').get();

beforeEach(() => {
  clearKeyCache();
  jwksCalls = 0;
  jwksDown = false;
});

describe('gate 1: Cloudflare Access JWT', () => {
  it('answers 401 to every path without a token', async () => {
    const w = world();
    for (const p of ['/', '/app.js', '/api/state']) assert.equal((await call(w.env, p, {}, null)).status, 401);
    const post = await call(w.env, '/api/action', { method: 'POST', headers: { 'x-tiffin': '1', 'content-type': 'application/json' }, body: '{}' }, null);
    assert.equal(post.status, 401);
  });

  it('fails closed with 503 when ACCESS_AUD or ACCESS_TEAM_DOMAIN is empty, even with a valid token', async () => {
    for (const over of [{ ACCESS_AUD: '' }, { ACCESS_TEAM_DOMAIN: '' }, { ACCESS_AUD: '   ' }]) {
      const w = world(over);
      const r = await call(w.env, '/api/state');
      assert.equal(r.status, 503);
      assert.equal((await r.json()).error, 'ACCESS_NOT_CONFIGURED');
    }
  });

  it('verifies iss, aud, exp, alg and the RS256 signature', async () => {
    const w = world();
    const bad = [
      token(OWNER, { aud: ['someone-else'] }, {}),
      token(OWNER, { iss: 'https://evil.cloudflareaccess.com' }),
      token(OWNER, { exp: NOW_S - 60 }),
      token(OWNER, {}, { tampered: true }),
      token(OWNER, {}, { alg: 'none' }),
      token(OWNER, { exp: undefined }),
      'not-a-jwt',
    ];
    for (const t of bad) {
      const r = await call(w.env, '/api/state', {}, t);
      assert.equal(r.status, 403, t.slice(0, 40));
    }
    const expired = await call(w.env, '/api/state', {}, token(OWNER, { exp: NOW_S - 60 }));
    assert.equal((await expired.json()).error, 'ACCESS_EXPIRED');
  });

  it('answers 503 when the JWKS cannot be read', async () => {
    jwksDown = true;
    const w = world();
    const r = await call(w.env, '/api/state');
    assert.equal(r.status, 503);
    assert.equal((await r.json()).error, 'ACCESS_UNAVAILABLE');
  });

  it('keeps the JWKS five minutes and refetches once for an unknown kid', async () => {
    const w = world();
    await call(w.env, '/api/state');
    await call(w.env, '/api/state');
    assert.equal(jwksCalls, 1);
    await call(w.env, '/api/state', {}, token(OWNER, {}, { kid: 'kid-2' }));
    assert.equal(jwksCalls, 2);
  });
});

describe('gate 2: the operator whitelist', () => {
  it('opens the panel to ckiwon7@gmail.com and support@tiffin.club', async () => {
    const w = world();
    for (const email of [OWNER, SUPPORT]) {
      const page = await call(w.env, '/', {}, token(email));
      assert.equal(page.status, 200);
      assert.match(page.headers.get('content-type'), /text\/html/);
      assert.match(page.headers.get('content-security-policy'), /script-src 'self'/);
      const js = await call(w.env, '/app.js', {}, token(email));
      assert.equal(js.status, 200);
      const state = await getState(w, '', token(email));
      assert.equal(state.actor, email);
    }
  });

  it('answers 403 to any other address, whatever its Access token', async () => {
    const w = world();
    const r = await call(w.env, '/api/state', {}, token('other@x.test'));
    assert.equal(r.status, 403);
    assert.equal((await r.json()).error, 'NOT_ADMIN');
    assert.equal((await call(w.env, '/', {}, token('other@x.test'))).status, 403);
    assert.equal((await act(w, { act: 'lounge', page: P_LOUNGE, on: false }, token('other@x.test'))).status, 403);
  });

  it('defaults to the owner and support when ADMIN_EMAILS is unset', async () => {
    const w = world({ ADMIN_EMAILS: '' });
    assert.equal((await call(w.env, '/api/state', {}, token(SUPPORT))).status, 200);
    assert.equal((await call(w.env, '/api/state', {}, token('other@x.test'))).status, 403);
  });
});

describe('gate 3: changes need x-tiffin: 1 and are audited', () => {
  it('refuses a change without the header, and answers 404 to unknown routes', async () => {
    const w = world();
    const noHeader = await call(w.env, '/api/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ act: 'lounge', page: P_LOUNGE, on: false }) });
    assert.equal(noHeader.status, 403);
    assert.equal(w.raw.prepare('SELECT COUNT(*) AS n FROM audit_log').get().n, 0);
    assert.equal((await call(w.env, '/nope')).status, 404);
    assert.equal((await act(w, { act: 'nope' })).status, 400);
  });

  it('writes one audit row per change: actor, role, target, before, after, place', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'lounge', page: P_LOUNGE, on: false })).status, 200);
    assert.equal(w.raw.prepare('SELECT lounge_at FROM pages WHERE id = ?').get(P_LOUNGE).lounge_at, null);
    const a = lastAudit(w);
    assert.equal(a.actor, OWNER);
    assert.equal(a.role, 'owner_ops');
    assert.equal(a.action, 'admin.lounge_down');
    assert.equal(a.target, P_LOUNGE);
    assert.equal(a.before, JSON.stringify({ lounge_at: 1000 }));
    assert.equal(a.after, JSON.stringify({ lounge_at: null }));
    assert.equal(a.place, '');
    assert.equal((await act(w, { act: 'lounge', page: P_LOUNGE, on: true })).status, 200);
    assert.equal(w.raw.prepare('SELECT lounge_at FROM pages WHERE id = ?').get(P_LOUNGE).lounge_at, NOW);
    assert.equal(lastAudit(w).action, 'admin.lounge_up');
  });
});

describe('the catalog', () => {
  it('lists every page with maker, tiffin, category, state and counts', async () => {
    const w = world();
    const d = await getState(w);
    assert.equal(d.catalog.total, 6);
    assert.equal(d.catalog.summary.total, 6);
    assert.equal(d.catalog.summary.lounge, 2); // P_LOUNGE and P_HERMES (hermes place, in Lounge)
    assert.equal(d.catalog.summary.trash, 1);
    assert.equal(d.catalog.summary.disabled, 1);
    assert.equal(d.catalog.summary.starters, 1);
    const lounge = d.catalog.items.find((p) => p.id === P_LOUNGE);
    assert.equal(lounge.title, 'Tech Radar');
    assert.equal(lounge.makerEmail, OWNER);
    assert.equal(lounge.makerName, 'Kiwon');
    assert.equal(lounge.tiffin, 'Technology');
    assert.equal(lounge.category, 'tech');
    assert.equal(lounge.views, 2);
    assert.equal(lounge.remixes, 1);
    assert.equal(lounge.starter, true);
    assert.equal(lounge.starterRank, 1);
    assert.equal(lounge.inLounge, true);
    assert.equal(d.catalog.categories.find((c) => c.id === 'tech').count, 1);
  });

  it('searches title, id, maker and tiffin; filters by status, category, place, maker; sorts; paginates', async () => {
    const w = world();
    assert.deepEqual((await getState(w, 'q=Garden')).catalog.items.map((p) => p.id), [P_PRIVATE]);
    assert.deepEqual((await getState(w, 'q=other%40x.test')).catalog.items.map((p) => p.id).sort(), [P_PRIVATE, P_TAKE].sort());
    assert.deepEqual((await getState(w, 'q=Technology')).catalog.items.length, 4);
    assert.deepEqual((await getState(w, 'status=lounge')).catalog.items.map((p) => p.id).sort(), [P_HERMES, P_LOUNGE].sort());
    assert.deepEqual((await getState(w, 'status=trash')).catalog.items.map((p) => p.id), [P_TRASHED]);
    assert.deepEqual((await getState(w, 'status=disabled')).catalog.items.map((p) => p.id), [P_DOWN]);
    assert.deepEqual((await getState(w, 'status=starter')).catalog.items.map((p) => p.id), [P_LOUNGE]);
    assert.deepEqual((await getState(w, 'cat=food')).catalog.items.map((p) => p.id), [P_PRIVATE]);
    assert.deepEqual((await getState(w, 'place=hermes')).catalog.items.map((p) => p.id), [P_HERMES]);
    assert.deepEqual((await getState(w, 'maker=Kiwon')).catalog.items.length, 4);
    assert.equal((await getState(w, 'sort=views')).catalog.items[0].id, P_LOUNGE);
    assert.equal((await getState(w, 'sort=reports')).catalog.items[0].id, P_PRIVATE);
    const page2 = await getState(w, 'page=2&size=10');
    assert.equal(page2.catalog.items.length, 0);
    assert.equal(page2.catalog.total, 6);
    assert.equal(page2.catalog.page, 2);
    // A LIKE wildcard is a literal: no page title holds a percent sign.
    assert.equal((await getState(w, 'q=%25')).catalog.total, 0);
  });
});

describe('the review queues, system and knobs', () => {
  it('lists what a person is to play on a phone, and hands their word to the app', async () => {
    const sent = [], w = world({ LOOKS: { send: async (m) => { sent.push(m); } } });
    const row = (page, state, o = {}) => w.raw.prepare('INSERT INTO page_checks (page_id, state, tries, next_at, paid, at, lounge, view, next, found) VALUES (?, ?, 4, ?, 1, 7, ?, ?, ?, ?)').run(page, state, NOW - 3600_000, o.lounge ?? 0, o.view ?? null, o.next ?? null, o.found ?? null);
    row(P_PRIVATE, 'stuck', { lounge: 1, view: 'k'.repeat(32) });
    row(P_HERMES, 'stuck', { next: 'n1', view: 'h'.repeat(32) });
    row(P_TAKE, 'stuck', { view: 't'.repeat(32) });
    row(P_LOUNGE, 'failed', { found: JSON.stringify({ says: ['the canvas is blank'] }) });
    const { looks, failed } = (await getState(w)).review;
    assert.deepEqual(looks.map((l) => [l.page, l.change, l.url]).sort(), [[P_PRIVATE, false, 'https://staging.tiffin.club/play/' + P_PRIVATE + '?review=' + 'k'.repeat(32)], [P_HERMES, true, 'https://hermes.tiffin.club/play/' + P_HERMES + '?review=' + 'h'.repeat(32)]]);
    assert.deepEqual(failed.map((f) => [f.page, f.says]), [[P_LOUNGE, ['the canvas is blank']]]);
    assert.equal((await act(w, { act: 'look', page: P_PRIVATE, at: 6, says: 'plays' })).status, 409);
    assert.equal((await act(w, { act: 'look', page: P_PRIVATE, at: 7, says: 'maybe' })).status, 400);
    assert.equal((await act(w, { act: 'look', page: P_PRIVATE, at: 7, says: 'plays' })).status, 200);
    const got = (id) => ({ ...w.raw.prepare('SELECT state, tries, eye, view FROM page_checks WHERE page_id = ?').get(id) });
    assert.deepEqual(got(P_PRIVATE), { state: 'waiting', tries: 4, eye: 'plays', view: null });
    assert.equal((await act(w, { act: 'look', page: P_HERMES, at: 7, says: 'again' })).status, 200);
    assert.deepEqual(got(P_HERMES), { state: 'waiting', tries: 0, eye: null, view: null });
    assert.deepEqual(sent, [{ look: P_PRIVATE }, { look: P_HERMES }]);
    assert.equal(lastAudit(w).action, 'admin.look');
  });

  it('shows open reports grouped per page, waiting appeals and refused uploads with their text', async () => {
    const w = world();
    const rv = (await getState(w)).review;
    assert.equal(rv.queue.length, 1);
    assert.equal(rv.queue[0].page, P_PRIVATE);
    assert.equal(rv.queue[0].reports, 2);
    assert.deepEqual(rv.queue[0].reasons, { phishing: 1, other: 1 });
    assert.deepEqual(rv.queue[0].notes, ['spam maybe', 'looks fake']);
    assert.equal(rv.queue[0].held, false);
    assert.equal(rv.appeals.length, 1);
    assert.equal(rv.appeals[0].page, P_DOWN);
    assert.equal(rv.appeals[0].note, 'it was a mistake');
    assert.equal(rv.uploads.length, 1);
    assert.equal(rv.uploads[0].sha, SHA);
    assert.match(rv.uploads[0].sent, /appealed upload/);
  });

  it('reads the beat, the C-Side day and each knob with where its value comes from', async () => {
    const w = world();
    const d = await getState(w);
    assert.equal(d.beat.ok, true);
    assert.equal(d.beat.code, '');
    assert.equal(d.cside.used, 120);
    assert.equal(d.cside.by.eyes, 60);
    const top = d.knobs.find((k) => k.key === 'model_top');
    assert.equal(top.value, 'claude-sonnet-5-5');
    assert.equal(top.from, 'panel');
    assert.equal(top.setBy, 'owner');
    const makes = d.knobs.find((k) => k.key === 'makes_per_day');
    assert.equal(makes.value, '100');
    assert.equal(makes.from, 'deploy');
    assert.equal(makes.applies, undefined); // twin: applies
  });
});

describe('one-click acts', () => {
  it('moves a page to the Trash and back, standing a take on its own and restoring it', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'trash', page: P_PRIVATE, on: true })).status, 200);
    assert.equal(w.raw.prepare('SELECT deleted_at FROM pages WHERE id = ?').get(P_PRIVATE).deleted_at, NOW);
    assert.equal(w.raw.prepare('SELECT deleted_by FROM pages WHERE id = ?').get(P_PRIVATE).deleted_by, 'admin:' + OWNER);
    assert.equal(w.raw.prepare('SELECT take_of FROM pages WHERE id = ?').get(P_TAKE).take_of, null);
    assert.equal((await act(w, { act: 'trash', page: P_PRIVATE, on: true })).status, 409);
    assert.equal((await act(w, { act: 'trash', page: P_PRIVATE, on: false })).status, 200);
    assert.equal(w.raw.prepare('SELECT deleted_at FROM pages WHERE id = ?').get(P_PRIVATE).deleted_at, null);
    assert.equal((await act(w, { act: 'trash', page: P_PRIVATE, on: false })).status, 409);
    assert.equal(lastAudit(w).action, 'admin.untrash');
  });

  it('pins only a Lounge page, leads with the latest pin, and unpins', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'pin', page: P_PRIVATE, on: true })).status, 409);
    assert.equal((await act(w, { act: 'pin', page: P_LOUNGE, on: true })).status, 200);
    assert.ok(w.raw.prepare('SELECT pinned_at FROM pages WHERE id = ?').get(P_LOUNGE).pinned_at > 0);
    assert.equal(lastAudit(w).action, 'admin.pin');
    assert.equal((await act(w, { act: 'pin', page: P_LOUNGE, on: false })).status, 200);
    assert.equal(w.raw.prepare('SELECT pinned_at FROM pages WHERE id = ?').get(P_LOUNGE).pinned_at, null);
  });

  it('sets a starter and its rank, and takes it off', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'starter', page: P_PRIVATE, on: true, rank: 3 })).status, 200);
    assert.equal(w.raw.prepare('SELECT rank FROM starter_pages WHERE page_id = ?').get(P_PRIVATE).rank, 3);
    assert.equal(lastAudit(w).action, 'admin.starter');
    assert.equal((await act(w, { act: 'starter', page: P_LOUNGE, on: true, rank: 0 })).status, 200);
    assert.equal(w.raw.prepare('SELECT rank FROM starter_pages WHERE page_id = ?').get(P_LOUNGE).rank, 0);
    assert.equal((await act(w, { act: 'starter', page: P_PRIVATE, on: false })).status, 200);
    assert.equal(w.raw.prepare('SELECT rank FROM starter_pages WHERE page_id = ?').get(P_PRIVATE), undefined);
  });

  it('keeps or takes down a reported page; appeal restore needs the other operator', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'decide', page: P_PRIVATE, decision: 'disable', reason: 'phishing' })).status, 200);
    assert.equal(w.raw.prepare('SELECT disabled_at FROM pages WHERE id = ?').get(P_PRIVATE).disabled_at, NOW);
    assert.equal((await getState(w)).review.queue.filter((q) => q.page === P_PRIVATE).length, 0);
    const disabled = w.raw.prepare('SELECT decision, reason, by FROM page_decisions WHERE page_id = ? ORDER BY at DESC LIMIT 1').get(P_PRIVATE);
    assert.deepEqual({ ...disabled }, { decision: 'disable', reason: 'phishing', by: OWNER });
    // A house or store page cannot be taken down here.
    assert.equal((await act(w, { act: 'decide', page: 'weather', decision: 'disable', reason: 'harm' })).status, 400);
    assert.equal((await act(w, { act: 'decide', page: P_PRIVATE, decision: 'disable', reason: 'nope' })).status, 400);

    // The owner appealing their own take-down: two addresses on the whitelist, so the other one reads it.
    w.raw.prepare("UPDATE page_decisions SET appeal_note = 'sorry', appeal_at = ?, appeal_state = 'waiting' WHERE page_id = ?").run(NOW, P_PRIVATE);
    const same = await act(w, { act: 'appeal', page: P_PRIVATE, outcome: 'restore' });
    assert.equal(same.status, 409);
    assert.equal((await same.json()).error, 'SAME_REVIEWER');
    const restored = await act(w, { act: 'appeal', page: P_PRIVATE, outcome: 'restore' }, token(SUPPORT));
    assert.equal(restored.status, 200);
    assert.equal(w.raw.prepare('SELECT disabled_at FROM pages WHERE id = ?').get(P_PRIVATE).disabled_at, null);
    assert.equal(lastAudit(w).actor, SUPPORT);
    assert.equal(lastAudit(w).role, 'moderator');
    assert.equal(lastAudit(w).action, 'admin.appeal');
  });

  it('allows or upholds an appealed refused upload', async () => {
    const w = world();
    const r = await act(w, { act: 'upload', sha: SHA, person: 'g_other', outcome: 'allow' });
    assert.equal(r.status, 200);
    const row = w.raw.prepare('SELECT state, decided_by FROM upload_appeals WHERE sha = ?').get(SHA);
    assert.equal(row.state, 'allowed');
    assert.equal(row.decided_by, OWNER);
    assert.equal((await act(w, { act: 'upload', sha: SHA, person: 'g_other', outcome: 'allow' })).status, 404);
    assert.equal((await act(w, { act: 'upload', sha: 'not-a-sha', person: 'g_other', outcome: 'allow' })).status, 400);
  });

  it('sets a knob within its bounds, takes it back with null, and audits both', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'knob', key: 'model_top', value: 'claude-haiku-5-5' })).status, 200);
    assert.equal(w.raw.prepare("SELECT value FROM settings WHERE key = 'model_top'").get().value, 'claude-haiku-5-5');
    let a = lastAudit(w);
    assert.equal(a.action, 'admin.knob');
    assert.equal(a.before, JSON.stringify('claude-sonnet-5-5'));
    assert.equal(a.after, JSON.stringify('claude-haiku-5-5'));
    assert.equal((await act(w, { act: 'knob', key: 'makes_per_day', value: 5000 })).status, 400);
    assert.equal((await act(w, { act: 'knob', key: 'nope', value: 1 })).status, 400);
    assert.equal((await act(w, { act: 'knob', key: 'model_top', value: null })).status, 200);
    assert.equal(w.raw.prepare("SELECT value FROM settings WHERE key = 'model_top'").get(), undefined);
    a = lastAudit(w);
    assert.equal(a.before, JSON.stringify('claude-haiku-5-5'));
    assert.equal(a.after, null);
  });

  it('answers 404 to an act on a page that is not there, and 400 to a bad id', async () => {
    const w = world();
    assert.equal((await act(w, { act: 'lounge', page: 'pg_zzzzzzzzzzzzzzzzzz', on: false })).status, 404);
    assert.equal((await act(w, { act: 'trash', page: '../../etc', on: true })).status, 404);
    assert.equal((await act(w, { act: 'pin', page: 'pg_zzzzzzzzzzzzzzzzzz', on: true })).status, 404);
  });
});

describe('requests to join a twin', () => {
  const asked = (w) => {
    w.raw.prepare("INSERT INTO invites (email, name, asked_at, state) VALUES ('new@x.test', 'New Person', ?, 'asked')").run(NOW - 100);
    return w;
  };
  const stateIn = (w) => w.raw.prepare("SELECT state, decided_by FROM invites WHERE email = 'new@x.test'").get();

  it('lists who asked, approves and rejects them, and audits each answer', async () => {
    const w = asked(world());
    assert.deepEqual((await getState(w)).invites.map((i) => [i.email, i.state]), [['new@x.test', 'asked']]);
    assert.equal((await act(w, { act: 'invite', email: 'new@x.test', on: true })).status, 200);
    assert.deepEqual({ ...stateIn(w) }, { state: 'approved', decided_by: OWNER });
    assert.equal(lastAudit(w).action, 'admin.invite');
    assert.equal((await act(w, { act: 'invite', email: 'new@x.test', on: false })).status, 200);
    assert.equal(stateIn(w).state, 'rejected');
  });

  it('ends the sign-ins an approval opened when it is taken back, and no one else\'s', async () => {
    const w = asked(world());
    w.raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('g_new', 'new@x.test', 'New', '', 1)").run();
    w.raw.prepare("INSERT INTO sessions (token_hash, person_id, expires_at) VALUES ('a', 'g_new', 9), ('b', 'g_owner', 9)").run();
    await act(w, { act: 'invite', email: 'new@x.test', on: true });
    await act(w, { act: 'invite', email: 'new@x.test', on: false });
    assert.deepEqual(w.raw.prepare('SELECT token_hash FROM sessions').all().map((r) => r.token_hash), ['b']);
  });

  it('answers only an address that asked, and only an operator', async () => {
    const w = asked(world());
    assert.equal((await act(w, { act: 'invite', email: 'nobody@x.test', on: true })).status, 404);
    assert.equal((await act(w, { act: 'invite', email: 'new@x.test' })).status, 400);
    assert.equal((await act(w, { act: 'invite', email: 'new@x.test', on: true }, token('other@x.test'))).status, 403);
    assert.equal((await act(w, { act: 'invite', email: 'new@x.test', on: true }, null)).status, 401);
    assert.equal(stateIn(w).state, 'asked');
  });
});
