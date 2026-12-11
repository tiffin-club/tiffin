import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { forkable } from '../web/src/fork.js';

/*
 * The Lounge's own tap (spec 12-11, Lounge Fork): beside like and share, bare like them, never inside More. Only a store
 * tiffin's page in the Lounge can be made one's own; the house's weather page, Mine and the profile's rows cannot.
 */
describe('making a Lounge tiffin yours, from the rail', () => {
  it('is offered on a store tiffin’s page in the Lounge only', () => {
    expect(forkable('lounge', 't-knit-example')).toBe(true);
    expect(forkable('lounge', 't-knit-example.2')).toBe(true);
    for (const [tab, id] of [['lounge', 'weather'], ['lounge', 'first'], ['mine', 't-knit-example'], ['mine', 'f-abcdefghijkl'], ['like', 't-knit-example'], ['lounge', 'pg_abcdefghijkl']] as const) expect([tab, id, forkable(tab, id)]).toEqual([tab, id, false]);
  });

  it('is a bare tap on the rail, and the page made yours opens in Mine, in its own tiffin', () => {
    const rail = readFileSync(new URL('../web/src/Rail.tsx', import.meta.url), 'utf8');
    expect(rail).toMatch(/onFork && <button className="tap" type="button" data-bare aria-label="Make it mine"/);
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/onFork=\{forkable\(t, pg\.id\) \? fork : undefined\}/);
    // Signed out, the tap brings the person to where signing in is; made, the page opens where it now is.
    expect(app).toMatch(/const fork = \(\): void => \{[\s\S]*?if \(!me\?\.person\) \{ setMore\(false\); begin\('hello'\); return; \}[\s\S]*?openPage\(r\.page\)/);
    expect(readFileSync(new URL('../web/src/More.tsx', import.meta.url), 'utf8')).not.toMatch(/Make it mine/);
  });
});
