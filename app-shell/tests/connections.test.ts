import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { listConnections, setConnection } from '../src/connector/connections.js';
import { bearer } from '../src/connector/oauth.js';
import { d1 } from './d1.js';

/*
 * Owner 12-10: tiffin shows what is connected, as Claude does, with a switch to turn each off and on. An app switched off
 * stays connected but its calls are refused; the ChatGPT plan switched off leaves the agent on the house key.
 */
const sha = async (s: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');
const TOKEN = 'a'.repeat(40);

async function world() {
  const { db, raw } = d1();
  raw.exec("INSERT INTO people (id, email, created_at) VALUES ('p1', 'a@x.y', 1), ('p2', 'b@x.y', 1)");
  raw.exec("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 1), ('c_2', 'ChatGPT', '[]', 1)");
  const far = Date.now() + 3_600_000;
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'access', 'p1', 'c_1', ?)").run(await sha(TOKEN), far);
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'refresh', 'p1', 'c_1', ?)").run(await sha('r1'), far);
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'refresh', 'p1', 'c_2', ?)").run(await sha('r2'), far);
  return { env: { DB: db }, db, raw };
}
const call = (): Request => new Request('https://x.test/mcp', { headers: { authorization: 'Bearer ' + TOKEN } });

describe('what is connected, and a switch for each', () => {
  it('lists the apps a person connected, each on, and nobody else\'s', async () => {
    const { env } = await world();
    expect(await listConnections(env, 'p1')).toEqual([{ id: 'app:ChatGPT', name: 'ChatGPT', on: true }, { id: 'app:Claude', name: 'Claude', on: true }]);
    expect(await listConnections(env, 'p2')).toEqual([]);
  });
  it('an app switched off is refused until it is switched on, and stays listed', async () => {
    const { env, db } = await world();
    expect(await bearer(call(), db)).toEqual({ person: 'p1', app: 'c_1' });
    await setConnection(env, 'p1', 'app:Claude', false);
    expect(await bearer(call(), db)).toBeNull();
    expect((await listConnections(env, 'p1'))[1]).toEqual({ id: 'app:Claude', name: 'Claude', on: false });
    await setConnection(env, 'p1', 'app:Claude', true);
    expect(await bearer(call(), db)).toEqual({ person: 'p1', app: 'c_1' });
  });
  it('an app that registered twice under one name has one switch for both', async () => {
    const { env, raw } = await world();
    raw.exec("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_3', 'Claude', '[]', 2)");
    raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'refresh', 'p1', 'c_3', ?)").run(await sha('r3'), Date.now() + 3_600_000);
    expect((await listConnections(env, 'p1')).filter((c) => c.name === 'Claude')).toHaveLength(1);
    await setConnection(env, 'p1', 'app:Claude', false);
    expect(raw.prepare('SELECT COUNT(*) AS n FROM app_paused').get()).toEqual({ n: 2 });
    expect((await listConnections(env, 'p1')).find((c) => c.name === 'Claude')!.on).toBe(false);
  });
  it('another person cannot switch an app they did not connect', async () => {
    const { env } = await world();
    await setConnection(env, 'p2', 'app:Claude', false);
    expect((await listConnections(env, 'p1'))[1]!.on).toBe(true);
    expect(await listConnections(env, 'p2')).toEqual([]);
  });
});

describe('the Apps sheet shows them', () => {
  const read = (f: string): string => readFileSync(new URL(f, import.meta.url), 'utf8');
  it('draws one switch per connection, on or off by its shape, and flips it by its id', () => {
    const src = read('../web/src/Connections.tsx');
    expect(src).toMatch(/role="switch" aria-checked=\{c\.on\}/);
    expect(src).toMatch(/api\.switchConnection\(c\.id, !c\.on\)/);
  });
  it('sits above the dial in the Apps step', () => {
    expect(read('../web/src/App.tsx')).toMatch(/body: <><Connections \/><Connect \/><\/>/);
  });
});
