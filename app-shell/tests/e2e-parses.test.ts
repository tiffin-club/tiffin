import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, it } from 'vitest';

/*
 * The browser checks (*.mjs here) run only in the release, so a slip of the pen in one passed its PR and held every release
 * after it. Each is read by node as it will be there, without being run.
 */
const here = fileURLToPath(new URL('.', import.meta.url));

it('every browser check parses before it is merged', async () => {
  const files = readdirSync(here).filter((f) => f.endsWith('.mjs'));
  expect(files).toContain('play.e2e.mjs');
  const said = await Promise.all(files.map((f) => promisify(execFile)(process.execPath, ['--check', here + f]).then(() => '', (e: { stderr?: string }) => `${f}: ${e.stderr ?? 'does not parse'}`)));
  expect(said.filter(Boolean)).toEqual([]);
}, 30_000);
