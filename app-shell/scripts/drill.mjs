#!/usr/bin/env node
// The backup drill (docs/ERD.md, Campsite #198): reads only, changes nothing.
//   node scripts/drill.mjs staging|production
// 1. D1 Time Travel has a bookmark to restore from.
// 2. Every page row has its bundle in R2 (index.html, data.json), and every data version it names is there.
// Needs CLOUDFLARE_API_TOKEN (D1 read, R2 read) and CLOUDFLARE_ACCOUNT_ID, as the release has.
const TARGETS = {
  staging: { db: 'c5b1876d-64ad-4d3a-a615-5308e183a6a4', bucket: 'tiffin-staging' },
  production: { db: '5ac0f5d7-b4aa-4dbd-bf36-70eb75eb8e23', bucket: 'tiffin' },
};
const t = TARGETS[process.argv[2]];
if (!t) { console.error('usage: drill.mjs staging|production'); process.exit(2); }
const account = process.env.CLOUDFLARE_ACCOUNT_ID ?? '694f1b84cf94081d209cff8c612d51fc';
const api = async (path, init = {}) => {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/${path}`, { ...init, headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? ''}`, 'content-type': 'application/json', ...init.headers } });
  const j = await r.json();
  if (!j.success) throw new Error(`${path}: ${JSON.stringify(j.errors)}`);
  return j;
};
const sql = async (q) => (await api(`d1/database/${t.db}/query`, { method: 'POST', body: JSON.stringify({ sql: q }) })).result[0].results;

const { bookmark } = (await api(`d1/database/${t.db}/time_travel/bookmark`)).result;
console.log('D1 bookmark', bookmark);

const keys = new Set();
for (let cursor = ''; ;) {
  const j = await api(`r2/buckets/${t.bucket}/objects?prefix=pages/&per_page=1000${cursor ? '&cursor=' + encodeURIComponent(cursor) : ''}`);
  for (const o of j.result) keys.add(o.key);
  cursor = j.result_info?.cursor ?? '';
  if (!j.result_info?.is_truncated || !cursor) break;
}
const pages = (await sql('SELECT id FROM pages')).map((r) => r.id);
const revisions = await sql('SELECT page_id, sha FROM page_revisions');
const missing = [
  ...pages.flatMap((id) => ['index.html', 'data.json'].map((f) => `pages/${id}/${f}`)),
  ...revisions.map((r) => `pages/${r.page_id}/data/${r.sha}.json`),
].filter((k) => !keys.has(k));
const orphans = [...new Set([...keys].map((k) => k.split('/')[1]))].filter((id) => !pages.includes(id));
console.log(`${pages.length} pages, ${revisions.length} data versions, ${keys.size} files in R2; ${missing.length} missing, ${orphans.length} bundles with no page`);
for (const k of missing.slice(0, 20)) console.log('missing', k);
for (const id of orphans.slice(0, 20)) console.log('no page', id);
process.exit(missing.length ? 1 : 0);
