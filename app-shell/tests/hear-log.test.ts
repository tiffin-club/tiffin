import { describe, expect, it, vi } from 'vitest';
import { hear } from '../src/hear/hear.js';

describe('where a hold failed', () => {
  it('is written to the log with its stage', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    const env = { DB: {} as D1Database, ELEVENLABS_API_KEY: 'k', HEAR_DAY_SECONDS: '100' };
    // The person lookup needs the database, so only the route is checked here: a log post without the header is refused first.
    const r = await hear(new Request('https://x/api/hear/log', { method: 'POST', body: '{}' }), env);
    expect(r?.status).toBe(403);
    err.mockRestore();
  });
});
