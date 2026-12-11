import { describe, expect, it } from 'vitest';
import { linkupOf, type Link } from '../web/src/linkup.js';

/*
 * Spec 12-11 (baseline 3): what is already connected shows first, as ✓ chips; one recommended connection stands large;
 * the rest fold behind "All". The recommendation is code, not a list the person reads.
 */
const L = (id: string, state: Link['state']): Link => ({ id, name: id, state });

describe('the connections screen', () => {
  it('puts what is connected first, in rank order, and never recommends it', () => {
    const r = linkupOf([L('grok', 'off'), L('claude', 'on'), L('google', 'on'), L('chatgpt', 'off')]);
    expect(r.on.map((l) => l.id)).toEqual(['google', 'claude']);
    expect(r.next?.id).toBe('chatgpt');
    expect(r.rest.map((l) => l.id)).toEqual(['grok']);
  });
  it('recommends Google first: it is what the agent reads of the person’s day', () => {
    expect(linkupOf([L('claude', 'off'), L('google', 'off')]).next?.id).toBe('google');
  });
  it('recommends mending a broken connection before adding a new one', () => {
    expect(linkupOf([L('google', 'off'), L('gemini', 'fix')]).next?.id).toBe('gemini');
  });
  it('recommends the AI the person said they use, when it is not connected', () => {
    expect(linkupOf([L('google', 'off'), L('claude', 'off'), L('chatgpt', 'off')], 'chatgpt').next?.id).toBe('chatgpt');
    expect(linkupOf([L('google', 'off'), L('chatgpt', 'on')], 'chatgpt').next?.id).toBe('google');
  });
  it('recommends nothing when everything is connected, and folds nothing', () => {
    const r = linkupOf([L('google', 'on'), L('claude', 'on')]);
    expect(r.next).toBeNull();
    expect(r.rest).toEqual([]);
  });
  it('shows only one recommendation, however many are open', () => {
    const r = linkupOf([L('google', 'off'), L('claude', 'off'), L('chatgpt', 'off'), L('gemini', 'off'), L('grok', 'off')]);
    expect(r.next?.id).toBe('google');
    expect(r.rest).toHaveLength(4);
  });
  it('shows a connected Hermes among the ✓ chips, after Google', () => {
    expect(linkupOf([L('claude', 'on'), L('hermes', 'on'), L('google', 'on')]).on.map((l) => l.id)).toEqual(['google', 'hermes', 'claude']);
  });
});
