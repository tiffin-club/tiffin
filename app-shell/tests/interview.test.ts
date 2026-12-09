import { describe, expect, it } from 'vitest';
import { asksWhere, backFromPlan, connectFor, keepsAsked, talkFor, usesNext } from '../web/src/who.js';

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
 * Owner 12-09: the agent finds the reason to connect Google in a few questions in the talk, not with a button on home.
 */
describe('Google is found by asking where the person keeps track of what they check', () => {
  it('asks about the calendar, and about the inbox only where Gmail is on', () => {
    expect(keepsAsked(['calendar'])).toEqual(['calendar']);
    expect(keepsAsked(['calendar', 'gmail'])).toEqual(['calendar', 'mail']);
    expect(keepsAsked([])).toEqual([]);
  });
  it('the answer names the one connection that fits it, and nothing more is asked of Google', () => {
    expect(connectFor('calendar')).toBe('calendar');
    expect(connectFor('mail')).toBe('gmail');
  });
  it('is asked only while nothing is kept and Google is not connected and can be', () => {
    expect(asksWhere(0, { connected: false, offered: ['calendar'] })).toBe(true);
    expect(asksWhere(1, { connected: false, offered: ['calendar'] })).toBe(false);
    expect(asksWhere(0, { connected: true, offered: ['calendar'] })).toBe(false);
    expect(asksWhere(0, { connected: false, offered: [] })).toBe(false);
    expect(asksWhere(0, null)).toBe(false);
  });
  it('the reason steps need a person', () => {
    for (const step of ['why-calendar', 'why-mail']) expect(talkFor(step, false)).toBe('hello');
  });
});
