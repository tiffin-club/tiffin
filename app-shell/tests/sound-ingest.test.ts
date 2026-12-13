import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * The ingest tool (tools/sound/ingest-suno.mjs) is a Node script with its own node:test file, which needs ffmpeg and the
 * app's esbuild. The release runs this suite after `npm ci`, so it runs the tool's tests here, as a process of their own.
 * Where ffmpeg is missing, the tool's tests that need it say so and skip.
 */
describe('the sound ingest tool', () => {
  it('passes its own tests: splits a sheet, names each slot, brings the loudness, writes PRESENT', () => {
    const file = fileURLToPath(new URL('../../tools/sound/ingest-suno.test.mjs', import.meta.url));
    const r = spawnSync(process.execPath, ['--test', file], { encoding: 'utf8' });
    expect(r.stdout + r.stderr).toMatch(/# fail 0/);
    expect(r.status).toBe(0);
  }, 180_000);
});
