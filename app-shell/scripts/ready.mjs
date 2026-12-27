#!/usr/bin/env node
// What production stands on, asked for before a release touches it: the browser that looks at what is uploaded, the bell an app waits by, an admin that
// works on its data, and its secrets. A page would otherwise go up unlooked at, or a report would reach nobody.
//   GIVEN="<names of the secrets this release sets>" node scripts/ready.mjs      exits 1 and names each thing missing
// Reads only, and only names.
import { pathToFileURL } from 'node:url';

export const SECRETS = ['VAULT_SECRET', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'];
/** A twin's own: with one of these, production would open the test sign-in (src/gate.ts). */
export const TWINS = ['STAGING_PASS', 'TEST_KEY', 'TWIN_PEOPLE'];
export const ADMIN = 'tiffin-admin';

/**
 * What is missing, each in words; empty when production may go. `config` is wrangler.toml's top as wrangler reads it, `given` the
 * names of the secrets the release sets, `io.bindings(worker)` that Worker's bindings, or null where there is no such Worker.
 */
export async function missing(config, given, io) {
  const out = [], db = config.d1_databases?.find((d) => d.binding === 'DB')?.database_id, r2 = config.r2_buckets?.find((b) => b.binding === 'R2')?.bucket_name;
  const looks = config.queues?.producers?.find((q) => q.binding === 'LOOKS')?.queue, cside = config.services?.find((s) => s.binding === 'CSIDE')?.service, bell = config.durable_objects?.bindings?.find((b) => b.name === 'BELL')?.script_name;
  for (const [name, has] of [['DB', db], ['R2', r2], ['LOOKS', looks], ['CSIDE', cside], ['BELL', bell]]) if (!has) out.push(`wrangler.toml binds no ${name}`);
  if (cside && !(await io.bindings(cside))) out.push(`there is no Worker ${cside} to look at pages (cside.yml deploys it)`);
  if (bell && !(await io.bindings(bell))) out.push(`there is no Worker ${bell} to ring for an app that waits (bell.yml deploys it, asked for production)`);
  const own = (await io.bindings(config.name)) ?? [], set = new Set([...given, ...own.filter((b) => b.type === 'secret_text').map((b) => b.name)]);
  for (const s of SECRETS) if (!set.has(s)) out.push(`the secret ${s} is not set`);
  for (const s of TWINS) if (set.has(s)) out.push(`the secret ${s} is a twin's, and is set`);
  const admin = await io.bindings(ADMIN);
  if (!admin) out.push(`there is no Worker ${ADMIN}`);
  else {
    if (!admin.some((b) => b.type === 'd1' && b.id === db)) out.push(`${ADMIN} does not work on production's database`);
    if (!admin.some((b) => b.type === 'r2_bucket' && b.bucket_name === r2)) out.push(`${ADMIN} does not read production's bucket`);
    if (!admin.some((b) => b.type === 'queue' && b.queue_name === looks)) out.push(`${ADMIN} cannot ask for a look on production`);
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { unstable_readConfig } = await import('wrangler');
  const config = unstable_readConfig({ config: new URL('../wrangler.toml', import.meta.url).pathname }, { hideWarnings: true });
  const bindings = async (worker) => {
    const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${config.account_id}/workers/scripts/${worker}/settings`, { headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` } });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`Cloudflare answered ${r.status} for ${worker}`);
    return (await r.json()).result.bindings ?? [];
  };
  const out = await missing(config, (process.env.GIVEN ?? '').split(/\s+/).filter(Boolean), { bindings }).catch((e) => [String(e.message)]);
  for (const why of out) console.error(`::error::not promoted: ${why}`);
  if (out.length) process.exit(1);
  console.log('production has all it stands on');
}
