import { describe, expect, it } from 'vitest';
import { arrived } from '../web/src/arrived.js';

/* Owner 12-10: when any AI is first connected the agent speaks first, once per connection and not on every visit. */
describe('an AI app has just been connected', () => {
  it('is not news on the first reading, whatever stands', () => {
    expect(arrived(null, [{ name: 'Claude', live: true }]).fresh).toBe(false);
  });
  it('is news when an app is live that was not, and not when the same ones stand', () => {
    const first = arrived(null, []);
    const claude = arrived(first.now, [{ name: 'Claude', live: true }]);
    expect(claude.fresh).toBe(true);
    expect(arrived(claude.now, [{ name: 'Claude', live: true }]).fresh).toBe(false);
  });
  it('is news for a second app, and not for one that only went stale', () => {
    const one = arrived(null, [{ name: 'Claude', live: true }]);
    expect(arrived(one.now, [{ name: 'Claude', live: true }, { name: 'ChatGPT', live: true }]).fresh).toBe(true);
    expect(arrived(one.now, [{ name: 'Claude', live: false }]).fresh).toBe(false);
  });
});
