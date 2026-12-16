import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
// @ts-expect-error: the runner is plain JavaScript (tools/smoke/gate.mjs), with no types of its own.
import { exitOf, findPlaywright, FIXTURES, session } from '../../tools/smoke/gate.mjs';

/*
 * The five pages the gates are held to (spec M11, T5): each played by C-Side's own box, here, with the app's own look and
 * verdict, and judged as the app would judge it. Where no Playwright is installed this is skipped, as geometry.test.ts is.
 */
type Judged = { gates: Record<string, string>; says: string[]; defects: string[]; repair: string | null; shots: { before: { front?: string; back?: string } } };
type Session = { judge(html: string, name: string): Promise<Judged>; stop(): void };
const s: Session | null = findPlaywright() ? await (session() as Promise<Session | null>).catch(() => null) : null;
afterAll(() => s?.stop());
const judge = (file: string): Promise<Judged> => s!.judge(readFileSync(join(FIXTURES, file), 'utf8'), file.replace(/\.html$/, ''));

describe.skipIf(!s)('the five fixtures, through the gates', { timeout: 90_000 }, () => {
  it('a 2D page of two faces passes every judged gate, and is shot front and back at 390 by 844', async () => {
    const r = await judge('good.html');
    expect(r.gates).toEqual({ g1: 'pass', g2: 'pass', g3: 'pass', g4: 'unchecked', g5: 'pass' });
    expect(r.shots.before.front).toMatch(/^\/9j\//);
    expect(r.shots.before.back).toMatch(/^\/9j\//);
    expect(exitOf(r.gates)).toBe(2); // G4 has no eyes until the owner decides (§8-1)
  });
  it('a page that imports three by its bare name passes G1 with the pinned three', async () => {
    const r = await judge('good-three.html');
    expect(r.gates).toMatchObject({ g1: 'pass', g2: 'pass', g3: 'pass', g5: 'pass' });
  });
  it('a module that does not parse fails G2 with its line, and a still screen fails G3', async () => {
    const r = await judge('p2-syntax.html');
    expect(r.gates).toMatchObject({ g2: 'fail', g3: 'fail' });
    expect(r.says[0]).toMatch(/does not parse.*line 16/);
    expect(exitOf(r.gates)).toBe(1);
  });
  it('a first frame that throws fails G2 in one line, and the canvas it never drew fails G3', async () => {
    const r = await judge('p1-throws.html');
    expect(r.gates).toMatchObject({ g2: 'fail', g3: 'fail' });
    expect(r.says[0]).toMatch(/^the page throws: TypeError: Cannot set properties of undefined \(setting 'visible'\) at line 15/);
  });
  it('a 300 by 150 canvas stretched to the screen, one tone, fails G3', async () => {
    const r = await judge('stretched.html');
    expect(r.gates.g3).toBe('fail');
    expect(r.defects).toEqual(expect.arrayContaining(['CANVAS_SCALE', 'CANVAS_FLAT']));
  });
});
