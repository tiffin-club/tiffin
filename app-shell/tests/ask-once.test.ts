import { describe, expect, it } from 'vitest';
import { askOf, type AskState } from '../src/ask/asks.js';
import { d1 } from './d1.js';

/*
 * The same words, pressed twice before the first press is answered, are one ask (src/ask/asks.ts). The database answers after a
 * moment here, as it does where it runs, so the presses are at the same step together.
 */
const nap = (): Promise<void> => new Promise((r) => { setTimeout(r, 2); });
const late = (st: D1PreparedStatement): D1PreparedStatement => new Proxy(st, { get: (t, k) => {
  const f = Reflect.get(t, k) as unknown;
  if (typeof f !== 'function') return f;
  const call = f as (...v: unknown[]) => unknown;
  return k === 'bind' ? (...v: unknown[]) => late(call.apply(t, v) as D1PreparedStatement) : async (...v: unknown[]) => { await nap(); const out = await call.apply(t, v); await nap(); return out; };
} });
function world() {
  const { db, raw } = d1(), slow = new Proxy(db, { get: (t, k) => { const f = Reflect.get(t, k) as unknown; return k === 'prepare' ? (q: string) => late(t.prepare(q)) : typeof f === 'function' ? (f as () => unknown).bind(t) : f; } });
  for (const p of ['Ana', 'Ben']) raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES (?, ?, ?, '', 0)").run(p, p + '@x', p);
  raw.prepare("INSERT INTO tracks (id, person_id, key, subject, made_at, asked_at) VALUES ('tr_1', 'Ana', 'tides', 'Tides', 0, 0)").run();
  raw.prepare("INSERT INTO pages (id, track_id, made_by, title, color, made_at, updated_at, origin, place, lounge_at, remix_ok) VALUES ('pg_low0tide0000', 'tr_1', 'Ana', 'Low tide', '#111111', 0, 0, 'app', '', 1, 1)").run();
  const env = { DB: slow, R2: { get: async () => null, head: async () => null, list: async () => ({ objects: [], truncated: false }) } as unknown as R2Bucket };
  const says = (words: string) => askOf(env, 'Ben', 'pg_low0tide0000', words, null);
  return { says, rows: (): { words: string; state: AskState }[] => raw.prepare('SELECT words, state FROM asks').all() as { words: string; state: AskState }[], raw };
}

describe('the same words pressed at once', () => {
  it('are one ask, which every press is answered with', async () => {
    const w = world(), out = await Promise.all([1, 2, 3].map(() => w.says('Could it glow at night?')));
    expect(w.rows()).toHaveLength(1);
    expect(new Set(out.map((o) => ('ask' in o ? o.ask.id : o.error))).size).toBe(1);
    // One of them put it up; only that one sets their AI going.
    expect(out.filter((o) => 'ask' in o && !o.existing)).toHaveLength(1);
  });
  it('are not one with other words said at the same moment', async () => {
    const w = world(); await Promise.all([w.says('Could it glow at night?'), w.says('Slower waves')]);
    expect(w.rows().map((r) => r.words).sort()).toEqual(['Could it glow at night?', 'Slower waves']);
  });
  it('are an ask anew once the first has ended', async () => {
    const w = world(); await w.says('Could it glow at night?'); w.raw.prepare("UPDATE asks SET state = 'done'").run();
    await w.says('Could it glow at night?');
    expect(w.rows()).toHaveLength(2);
  });
});
