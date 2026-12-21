import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { account } from '../src/account/auth.js';
import { gateway } from '../src/hermes/gateway.js';
import { d1 } from './d1.js';

/*
 * Hermes is the agent version; staging is the product without agents (owner 2026-12-21, CLAUDE.md "Host topology"). The
 * person's Hermes Agent is shown, connected and let go on hermes.tiffin.club alone: staging answers none of the app's
 * Hermes routes, and its Profile has no Hermes row. The machine's own side (/api/channel) is left as it is, so a Hermes
 * already paired keeps uploading on its own account.
 */
async function signedIn(origin: string, extra: Record<string, string> = {}) {
  const { db } = d1();
  const env = { DB: db, APP_ORIGIN: origin, STAGING_PASS: 'phrase', ...extra };
  const jar = new Map<string, string>();
  const send = async (path: string, method = 'GET', body?: unknown): Promise<Response> => {
    const headers = new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') });
    if (method !== 'GET') { headers.set('x-tiffin', '1'); headers.set('content-type', 'application/json'); }
    const req = new Request(origin + path, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
    const r = (await account(req, env as never)) ?? (await gateway(req, env as never)) ?? new Response('unhandled', { status: 599 });
    for (const c of r.headers.getSetCookie()) { const [kv] = c.split(';'); const [k, v] = kv!.split('='); if (v) jar.set(k!, v); else jar.delete(k!); }
    return r;
  };
  await send('/api/me'); await send('/auth/test', 'POST', {}); await send('/api/age', 'POST', { year: 1990 }); await send('/api/join', 'POST', {});
  return send;
}

describe('Hermes lives on hermes.tiffin.club alone', () => {
  it('staging says it has no agents, and answers none of the app\'s Hermes routes', async () => {
    const send = await signedIn('https://staging.tiffin.club');
    const me = await (await send('/api/me')).json() as { person: unknown; agents?: boolean };
    expect(me.person).toBeTruthy();
    expect(me.agents).toBeFalsy();
    expect((await send('/api/hermes')).status).toBe(404);
    expect((await send('/api/hermes/code', 'POST', { code: 'ABCD' })).status).toBe(404);
    expect((await send('/api/hermes/off', 'POST', { name: 'x' })).status).toBe(404);
  });

  it('hermes says it has agents, and lists the person\'s Hermes', async () => {
    const send = await signedIn('https://hermes.tiffin.club', { PLACE: 'hermes' });
    expect(((await (await send('/api/me')).json()) as { agents?: boolean }).agents).toBe(true);
    const r = await send('/api/hermes');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ seats: [] });
  });

  it('the machine\'s own side still answers on staging, so a paired Hermes is not cut off', async () => {
    const send = await signedIn('https://staging.tiffin.club');
    expect((await send('/api/channel/link', 'POST', { host: 'studio-mac' })).status).not.toBe(404);
  });

  it('Profile shows the Hermes row only where the place has agents', () => {
    const pf = readFileSync(new URL('../web/src/Profile.tsx', import.meta.url), 'utf8');
    const row = pf.split('\n').find((l) => l.includes('label="Hermes"'))!;
    expect(row).toMatch(/p\.me\.agents &&/);
  });
});
