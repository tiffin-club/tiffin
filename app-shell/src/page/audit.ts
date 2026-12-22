import { lookAt, smokeAt, type Look } from '../make/critic.js';
import { spendLook } from '../make/held.js';
import { verdictOf, type Gates } from '../make/verdict.js';
import { recordGate } from './meta.js';
import { kindOf, lookFilesOf } from './bundle.js';
import type { CSideEnv } from '../make/capture.js';

/*
 * A kept page judged again by the five gates (spec M12, 2026-12-16: pages kept before the gates, blank or broken, were
 * never looked at again). Its owner asks; the page is played as it is kept, with its own files, the same look a page
 * is held to when it is published (src/make/inspect.ts played), and its meta keeps what the gates said now. Nothing
 * about the page changes: a page that fails stays where it is, marked.
 */
export async function audit(env: CSideEnv & { DB: D1Database; R2: R2Bucket }, person: string, id: string): Promise<{ gates: Gates; shots: { front?: string; back?: string }; ms: number } | { error: string }> {
  const t0 = Date.now();
  const html = await (await env.R2.get(`pages/${id}/index.html`))?.text();
  if (!html) return { error: 'NOT_FOUND' };
  if (!env.CSIDE || !(await spendLook(env.DB, person))) return { error: 'LOOK_LIMIT' };
  // Every file it has, at its path, as the publish look sends them (src/page/bundle.ts lookFilesOf).
  const listed = (await env.R2.list({ prefix: `pages/${id}/assets/` })).objects;
  const assets = (await Promise.all(listed.map(async (o) => {
    const b = await env.R2.get(o.key), name = o.key.slice(`pages/${id}/assets/`.length);
    return b ? { name, type: b.httpMetadata?.contentType ?? kindOf(name) ?? 'application/octet-stream', bytes: new Uint8Array(await b.arrayBuffer()) } : null;
  }))).filter((a) => a !== null);
  const files = lookFilesOf(html, assets);
  const look: Look | null = await lookAt(env, 'audit-' + person, html, files) ?? await smokeAt(env, 'audit-' + person, html, files);
  // No box answered (C-Side down or out of its time): nothing was measured, so what the page was kept under stays.
  if (!look) return { error: 'NO_EYES' };
  const gates = verdictOf({ html, look });
  await recordGate(env.DB, id, gates).catch(() => undefined);
  const ms = Date.now() - t0;
  console.log(JSON.stringify({ level: 'info', event: 'page.audit', page: id, gates: { g1: gates.g1, g2: gates.g2, g3: gates.g3, g4: gates.g4, g5: gates.g5 }, says: gates.says, ms }));
  return { gates, shots: { ...(look?.front ? { front: look.front } : {}), ...(look?.back ? { back: look.back } : {}) }, ms };
}
