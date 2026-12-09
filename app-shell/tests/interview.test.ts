import { describe, expect, it } from 'vitest';
import { afterAbout, backFromPlan, backFromWorkspace, connectFor, keepsAsked, talkFor, usesNext, WORDS } from '../web/src/who.js';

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
 * Owner 12-09: "너무 다짜고짜", "굳이 말 거는 게 아니라 사람들은 생일 휠이 뜨면 알고 관심이 뜨면 안다. date of birth /
 * interest 이렇게 단어로만 써두고 몇 개 한 다음에 온보딩하자". The first steps are a word each; the onboarding that finds
 * Google comes after them.
 */
describe('the first steps are a word each, and Google is found by the onboarding that follows', () => {
  it('the wheel and the topics say nothing but what they are', () => {
    expect(WORDS).toEqual({ born: 'Date of birth', about: 'Interests' });
  });
  it('after the interests the onboarding begins, but only where there is a Google to be found for', () => {
    expect(afterAbout(['calendar'])).toBe('first');
    expect(afterAbout(['calendar', 'gmail'])).toBe('first');
    expect(afterAbout([])).toBe('model');
  });
  it('the first thing they check can be the calendar, or the inbox only where Gmail is on', () => {
    expect(keepsAsked(['calendar'])).toEqual(['calendar']);
    expect(keepsAsked(['calendar', 'gmail'])).toEqual(['calendar', 'mail']);
  });
  it('the answer names the one connection that fits it, and nothing more is asked of Google', () => {
    expect(connectFor('calendar')).toBe('calendar');
    expect(connectFor('mail')).toBe('gmail');
  });
  it('back from Google, the talk goes on at the AI they use when a reason step sent them, and only then', () => {
    expect(backFromWorkspace('ok', true)).toBe('model');
    expect(backFromWorkspace('DENIED', true)).toBe('model');
    expect(backFromWorkspace('ok', false)).toBe(null);
    expect(backFromWorkspace(null, true)).toBe(null);
  });
  it('the onboarding needs a person', () => {
    for (const step of ['first', 'why-calendar', 'why-mail']) expect(talkFor(step, false)).toBe('hello');
  });
});
