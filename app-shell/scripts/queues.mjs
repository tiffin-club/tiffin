#!/usr/bin/env node
// The runs and looks queues as Cloudflare has them (src/run/retry.ts, wrangler.toml): each consumer retries as wrangler.toml says
// and hands what still fails to its dead-letter queue. Reads only.
//   node scripts/queues.mjs tiffin-runs-staging tiffin-runs-hermes
// Needs CLOUDFLARE_API_TOKEN (Queues read) and CLOUDFLARE_ACCOUNT_ID, as the release has.
import { appendFileSync, readFileSync } from 'node:fs';
const toml = readFileSync(new URL('../wrangler.toml', import.meta.url), 'utf8');
const want = Number(/max_retries = (\d+)/.exec(toml)?.[1]);
const account = process.env.CLOUDFLARE_ACCOUNT_ID;
const names = process.argv.slice(2);
if (!account || !names.length) { console.error('usage: queues.mjs <queue>..; set CLOUDFLARE_ACCOUNT_ID'); process.exit(2); }
const api = async (path) => {
  const j = await (await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/${path}`, { headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN ?? ''}` } })).json();
  if (!j.success) throw new Error(`${path}: ${JSON.stringify(j.errors)}`);
  return j.result;
};
const say = (l) => { console.log(l); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, l + '\n'); };
const queues = await api('queues?per_page=100');
let bad = 0;
for (const name of names) {
  const q = queues.find((x) => x.queue_name === name);
  const c = q ? (await api(`queues/${q.queue_id}/consumers`)).find((x) => x.type === 'worker') : null;
  const got = { queue: name, consumer: c?.script ?? c?.script_name ?? null, max_retries: c?.settings?.max_retries ?? null, dead_letter_queue: c?.dead_letter_queue ?? null };
  const ok = got.max_retries === want && got.dead_letter_queue === name + '-dlq';
  if (!ok) bad++;
  say(`${ok ? 'ok' : 'NOT AS wrangler.toml'}: ${JSON.stringify(got)}`);
}
process.exit(bad ? 1 : 0);
