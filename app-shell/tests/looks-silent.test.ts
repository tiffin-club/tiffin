import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beat, looksAnswer, LOOKS_SILENT_MS } from '../src/beat/beat.js';
import { askCheck, checkPage } from '../src/page/checks.js';
import worker from '../src/worker.js';
import { fakeClock, html, world, type Box } from './look-world.js';

/** The browser that looks at pages goes silent: /api/health is not ok after LOOKS_SILENT_MS of it, and is again at its next answer. */
beforeEach(fakeClock);
afterEach(() => { vi.useRealTimers(); });

const weather = async () => Response.json({ properties: { timeseries: [] } });
async function begun(box: Box) {
  const world_ = world(box), w = { ...world_, env2: world_.env as unknown as { R2: R2Bucket } };
  const { id } = (await w.put({ html: html() })).out[0] as { id: string };
  /** One look, of a page that says something new each time. */
  let n = 0;
  const look = async (again = false): Promise<void> => { await w.env2.R2.put(`pages/${id}/index.html`, html(`Front ${again ? 1 : ++n}`)); await askCheck(w.db, id); await w.timed(() => checkPage(w.env as never, id)); };
  const health = async (): Promise<boolean> => { await beat({ DB: w.db }, weather as never); w.raw.exec("UPDATE beats SET ok = 1, code = '' WHERE name = 'weather'"); return ((await (await worker.fetch(new Request('https://staging.tiffin.club/api/health'), w.env as never)).json()) as { ok: boolean }).ok; };
  return { ...w, look, health };
}

describe('looks that get no answer', () => {
  it('are not ok once ten minutes have gone by with none, and ok at the next answer', async () => {
    const b: Box = { phone: 0, rest: 0 }, w = await begun(b);
    await w.look();
    expect(await looksAnswer(w.db)).toBe(true);
    b.down = true;
    const last = (w.raw.prepare("SELECT at FROM beats WHERE name = 'looks'").get() as { at: number }).at;
    await w.look();
    expect(await looksAnswer(w.db, last + LOOKS_SILENT_MS)).toBe(true);
    expect(await looksAnswer(w.db, last + LOOKS_SILENT_MS + 1)).toBe(false);
    // A page looked at before is not asked of the browser, so it says nothing of it.
    await w.look(true);
    vi.setSystemTime(last + LOOKS_SILENT_MS + 1);
    expect(await w.health()).toBe(false);
    b.down = false;
    await w.look();
    expect(await w.health()).toBe(true);
  });
  it('say nothing while no page asks for a look', async () => {
    const w = world({ phone: 0, rest: 0 });
    expect(await looksAnswer(w.db, Date.now() + 86_400_000)).toBe(true);
  });
});
