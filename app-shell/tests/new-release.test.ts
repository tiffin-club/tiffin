import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { quietFor, staleOf } from '../web/src/release.js';

// Audit 2 P2-24: a tab left open after a deploy kept the old bundle.
describe('a new release while the app stood open', () => {
  it('is told by the release it opened on', () => {
    expect(staleOf('a', 'b')).toBe(true);
    expect(staleOf('a', 'a')).toBe(false);
    expect(staleOf(null, 'b')).toBe(false);
    expect(staleOf('a', null)).toBe(false);
  });
  it('loads again only where nothing of theirs is open', () => {
    expect(quietFor({ focus: false, curtain: 'closed', profile: false, sheet: false })).toBe(true);
    expect(quietFor({ focus: true, curtain: 'closed', profile: false, sheet: false })).toBe(false);
    expect(quietFor({ focus: false, curtain: 'open', profile: false, sheet: false })).toBe(false);
    expect(quietFor({ focus: false, curtain: 'closed', profile: true, sheet: false })).toBe(false);
    expect(quietFor({ focus: false, curtain: 'closed', profile: false, sheet: true })).toBe(false);
  });
  it('checks when the person comes back to the app, and the shell stays no-cache', () => {
    const app = readFileSync(new URL('../web/src/App.tsx', import.meta.url), 'utf8');
    expect(app).toMatch(/if \(staleOf\(opened\.current, r\) && calm\.current && !drafting\(\)\) location\.reload\(\);/);
    expect(app).toMatch(/document\.addEventListener\('visibilitychange', back\)/);
    const worker = readFileSync(new URL('../src/worker.ts', import.meta.url), 'utf8');
    expect(worker).toMatch(/asset\(request, env, '\/', \{ 'content-type': 'text\/html; charset=utf-8', 'cache-control': 'no-cache'/);
  });
});
