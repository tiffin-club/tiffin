import { describe, expect, it } from 'vitest';
import { bearer, connected, token } from '../src/connector/oauth.js';
import { d1 } from './d1.js';

/*
 * Backend review 12-21, S2: a refresh token was rotated but its reuse went unseen, so whichever of a thief and the app
 * used a stolen one first kept the person's tiffin for 90 days. Now a refresh token used a second time, after a short
 * grace for a client's own retry, ends its whole family: every token that came from the same consent.
 */
const T0 = 1_800_000_000_000;

function world() {
  const { db, raw } = d1();
  raw.exec("INSERT INTO people (id, email, name, created_at) VALUES ('p1', 'a@b.c', 'A', 0)");
  raw.exec(`INSERT INTO apps (id, name, redirects, made_at) VALUES ('c1', 'App', '["https://app.example/cb"]', 0)`);
  const refresh = (rt: string, at: number) => token(new Request('https://staging.tiffin.club/oauth/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: rt, client_id: 'c1' }) }), db, at);
  const asks = (access: string) => bearer(new Request('https://staging.tiffin.club/mcp', { headers: { authorization: 'Bearer ' + access } }), db);
  return { db, raw, refresh, asks };
}

/** A first pair, as a consent gives it: a refresh token of a family of none yet (as every token made before this). */
async function first(w: ReturnType<typeof world>): Promise<{ access_token: string; refresh_token: string }> {
  const sha = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), (b) => b.toString(16).padStart(2, '0')).join('');
  const rt = 'r'.repeat(40);
  w.raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at) VALUES (?, 'refresh', 'p1', 'c1', ?)").run(await sha(rt), T0 + 90 * 86_400_000);
  const r = await w.refresh(rt, T0);
  expect(r.status).toBe(200);
  return r.json() as Promise<{ access_token: string; refresh_token: string }>;
}

describe('a refresh token used twice', () => {
  it('ends the family it came from: the second use is refused and the tokens given since stop working', async () => {
    const w = world();
    const a = await first(w);
    const b = await (await w.refresh(a.refresh_token, T0 + 60_000)).json() as { access_token: string; refresh_token: string };
    expect(await w.asks(b.access_token)).toMatchObject({ person: 'p1', app: 'c1' });

    // The stolen one comes back an hour later: refused, and the family is gone, the thief's and the app's alike.
    const again = await w.refresh(a.refresh_token, T0 + 3_600_000);
    expect(again.status).toBe(400);
    expect(await again.json()).toEqual({ error: 'invalid_grant' });
    expect(await w.asks(b.access_token)).toBeNull();
    expect((await w.refresh(b.refresh_token, T0 + 3_700_000)).status).toBe(400);
    expect(w.raw.prepare("SELECT COUNT(*) AS n FROM app_tokens WHERE person_id = 'p1'").get()).toEqual({ n: 0 });
  });

  it('refuses a client\'s own retry within seconds without ending the family', async () => {
    const w = world();
    const a = await first(w);
    const b = await (await w.refresh(a.refresh_token, T0 + 60_000)).json() as { access_token: string };
    expect((await w.refresh(a.refresh_token, T0 + 65_000)).status).toBe(400);
    expect(await w.asks(b.access_token)).toMatchObject({ person: 'p1', app: 'c1' });
  });

  it('does not count a used refresh token as a live connection', async () => {
    const w = world();
    const a = await first(w);
    await w.refresh(a.refresh_token, T0 + 60_000);
    w.raw.exec("DELETE FROM app_tokens WHERE used_at IS NULL AND kind = 'refresh'");
    expect((await connected(w.db, 'p1')).map((x) => x.linked)).toEqual([false]);
  });
});
