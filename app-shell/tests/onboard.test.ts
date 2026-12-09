import { describe, expect, it } from 'vitest';
import { afterAbout, backFromPlan, talkFor } from '../web/src/who.js';

/*
 * Owner 12-09: "온보딩 모델 연결로 이어지는 과정이 매끄럽지가 않아 없는듯". After the topics the talk folded on "ready", and
 * the ChatGPT plan the agent runs on was only found later, in + → apps. Joining now goes topics → plan → ready, and the
 * person who leaves for OpenAI from that step comes back into the talk where it left off, not to a closed curtain.
 */
describe('joining runs into the model the agent runs on', () => {
  it('a plan that can be connected is the step after the topics', () => {
    expect(afterAbout({ connected: false })).toBe('plan');
  });
  it('a plan OpenAI signed out is asked again there', () => {
    expect(afterAbout({ connected: true, status: 'reconnect' })).toBe('plan');
  });
  it('a working plan, or none offered here, goes straight to ready', () => {
    expect(afterAbout({ connected: true, status: 'ok' })).toBe('ready');
    expect(afterAbout(null)).toBe('ready');
    expect(afterAbout(undefined)).toBe('ready');
  });
  it('back from OpenAI, the talk goes on at ready when the plan step sent them, and only then', () => {
    expect(backFromPlan('first', true)).toBe('ready');
    expect(backFromPlan('DENIED', true)).toBe('ready');
    expect(backFromPlan('first', false)).toBe(null);
    expect(backFromPlan(null, true)).toBe(null);
  });
  it('the plan step needs a person', () => {
    expect(talkFor('plan', false)).toBe('hello');
    expect(talkFor('plan', true)).toBe('plan');
  });
});
