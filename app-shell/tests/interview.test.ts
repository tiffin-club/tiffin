import { describe, expect, it } from 'vitest';
import { backFromPlan, talkFor, usesNext, WORDS } from '../web/src/who.js';

/*
 * Owner 12-09: "온보딩 모델 연결로 이어지는 과정이 매끄럽지가 않아 없는듯", then "큐알을 찍을 수가 없네 모델연결 자연스럽게
 * 인터뷰가 되어야하는데". After the topics the agent asks which AI the person talks to most, and the answer leads to
 * connecting that one: the ChatGPT plan, tiffin's address in the app, or a Hermes by the four letters its terminal shows.
 */
describe('joining runs into an interview that connects the AI they use', () => {
  it('ChatGPT goes to the plan when one can be connected, or OpenAI signed it out', () => {
    expect(usesNext('chatgpt', { connected: false })).toBe('plan');
    expect(usesNext('chatgpt', { connected: true, status: 'reconnect' })).toBe('plan');
  });
  it('ChatGPT already on its plan is done; with no plan offered here, it takes tiffin\'s address as an app', () => {
    expect(usesNext('chatgpt', { connected: true, status: 'ok' })).toBe('ready');
    expect(usesNext('chatgpt', null)).toBe('app');
  });
  it('Claude takes tiffin\'s address; Hermes is asked for its four letters, never a QR', () => {
    expect(usesNext('claude', { connected: false })).toBe('app');
    expect(usesNext('hermes', null)).toBe('hermes');
  });
  it('back from OpenAI, the talk goes on at ready when the plan step sent them, and only then', () => {
    expect(backFromPlan('first', true)).toBe('ready');
    expect(backFromPlan('DENIED', true)).toBe('ready');
    expect(backFromPlan('first', false)).toBe(null);
    expect(backFromPlan(null, true)).toBe(null);
  });
  it('the interview\'s steps need a person', () => {
    for (const step of ['model', 'plan', 'app', 'hermes', 'hermes-on']) expect(talkFor(step, false)).toBe('hello');
  });
});

/*
 * Owner 12-09: the first steps are only a word each (Date of birth, Interests), then the AI they use, with no made-up
 * questions between; Google is not part of the onboarding at all (it is asked once, in the talk, when there is a reason).
 */
describe('the quiet start: a word each, then the AI they use', () => {
  it('the wheel and the topics say nothing but what they are', () => {
    expect(WORDS).toEqual({ born: 'Date of birth', about: 'Interests' });
  });
});
