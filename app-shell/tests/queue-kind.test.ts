import { describe, expect, it, vi } from 'vitest';
import { consume, HANDLERS } from '../src/worker.js';
import { end, openRun, send, type Kind, type RunMsg } from '../src/run/runs.js';
import { d1 } from './d1.js';

/** One queue, one consumer, a role for each kind of run: the message names the kind, the row decides. */
function world() {
  const { db, raw } = d1();
  raw.exec("INSERT INTO people (id, email, created_at) VALUES ('g_1', 'a@b.c', 0)");
  const sent: RunMsg[] = [];
  const env = { DB: db, RUNS: { send: async (m: RunMsg) => { sent.push(m); } } };
  const open = async (kind: Kind) => (await openRun(db, { person: 'g_1', kind, lock: kind + ':g_1', asked: {}, rules: 'x', place: '' })).row;
  const state = (id: string) => raw.prepare('SELECT state, code FROM runs WHERE id = ?').get(id) as { state: string; code: string };
  return { db, raw, env, sent, open, state };
}

describe('the runs queue serves each role by the kind of the run', () => {
  it('has a role for every kind a run row can hold, and for no other', () => {
    expect(Object.keys(HANDLERS).sort()).toEqual(['keep', 'make']);
  });
  it('sends a run with its kind, as its row says it', async () => {
    const w = world();
    const make = await w.open('make');
    expect(await send(w.env as never, make)).toBe(true);
    await end(w.db, make.id, { state: 'stopped' });
    const keep = await w.open('keep');
    expect(await send(w.env as never, keep)).toBe(true);
    expect(w.sent).toEqual([{ run: make.id, kind: 'make' }, { run: keep.id, kind: 'keep' }]);
  });
  it('takes a run to the role its row names, whatever the message says, and says so when they differ', async () => {
    const w = world();
    const warn = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      // A keep run with no store of its own to read ends where the keeper ends it: NOT_HERE.
      const keep = await w.open('keep');
      await consume(w.env as never, { run: keep.id, kind: 'keep' });
      expect(w.state(keep.id)).toEqual({ state: 'failed', code: 'NOT_HERE' });
      // A message that calls a make run a keep is read as the row has it: the maker takes it, not the keeper.
      const make = await w.open('make');
      await consume(w.env as never, { run: make.id, kind: 'keep' });
      expect(w.state(make.id).code).not.toBe('NOT_HERE');
      expect(w.state(make.id).state).not.toBe('making');
      expect(warn.mock.calls.map((c) => JSON.parse(String(c[0])).event)).toEqual(['run.kind_mismatch']);
    } finally { warn.mockRestore(); }
  });
  it('takes a message queued before kind was carried: it has none, and the row decides', async () => {
    const w = world();
    const keep = await w.open('keep');
    await consume(w.env as never, { run: keep.id });
    expect(w.state(keep.id)).toEqual({ state: 'failed', code: 'NOT_HERE' });
  });
  it('closes a run whose kind has no role at once, so it does not hold its lock until it goes stale', async () => {
    const w = world();
    const keep = await w.open('keep');
    w.raw.exec("PRAGMA ignore_check_constraints = ON");
    w.raw.prepare("UPDATE runs SET kind = 'ghost' WHERE id = ?").run(keep.id);
    await consume(w.env as never, { run: keep.id });
    expect(w.state(keep.id)).toEqual({ state: 'failed', code: 'NO_ROLE' });
  });
  it('leaves a run that is not making, or not there, alone', async () => {
    const w = world();
    const keep = await w.open('keep');
    await end(w.db, keep.id, { state: 'made' });
    await consume(w.env as never, { run: keep.id, kind: 'keep' });
    expect(w.state(keep.id)).toEqual({ state: 'made', code: '' });
    await expect(consume(w.env as never, { run: 'run_nothere' })).resolves.toBeUndefined();
  });
});
