import { describe, expect, it } from 'vitest';
import { afterAbout, backFromPlan, backFromWorkspace, connectFor, DAYS, dayWord, keepsAsked, talkFor, usesNext } from '../web/src/who.js';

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
 * Owner 12-09: "너무 다짜고짜", "아이스 브레이킹하고 자연스러운 경험으로 하나씩 정말 온보딩". Google is found by getting to
 * know the person: easy company first, one light question, and only then the connection that answer is the reason for.
 */
describe('Google is found by getting to know the person, one small step at a time', () => {
  it('after the topics comes the day, but only where there is a Google to be found for', () => {
    expect(afterAbout(['calendar'])).toBe('day');
    expect(afterAbout(['calendar', 'gmail'])).toBe('day');
    expect(afterAbout([])).toBe('model');
  });
  it('morning or night is answered in one plain line about when it will be ready: no feelings, no advice, no counseling', () => {
    expect(new Set(DAYS.map(dayWord)).size).toBe(2);
    for (const d of DAYS) expect(dayWord(d)).not.toMatch(/\?|should|try|feel|carry|take .* off/i);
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
  it('the getting-to-know needs a person', () => {
    for (const step of ['day', 'day-morning', 'day-night', 'why-calendar', 'why-mail']) expect(talkFor(step, false)).toBe('hello');
  });
});
