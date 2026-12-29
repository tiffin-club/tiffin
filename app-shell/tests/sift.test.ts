import { describe, expect, it } from 'vitest';
import { askedFor, CLEAR, factsOf, fits, modelsIn, nameOfWay, only, ordered, works } from '../web/src/sift.js';
import { kindsOf } from '../src/page/feat.js';

const cover = (id: string, latest: number, more: Partial<Parameters<typeof factsOf>[0][number]> = {}) => ({ id, own: true, latest, ...more });
const page = (id: string, more: Partial<Parameters<typeof factsOf>[1][number]> = {}) => ({ id, likes: 0, ...more });
const covers = [
  cover('a', 1, { versions: 4, line: [{ id: 'a0' }, { id: 'a', lounge: true }], madeWith: { models: ['claude-opus-5-6'], thinking: [null] }, has: ['sound'] }),
  cover('b', 3, { madeWith: { models: ['gpt-6.3'], thinking: [null] }, yours: true }), cover('c', 2, { madeWith: { models: ['claude-opus-5-6'], thinking: [null] } }), cover('d', 9, { own: false })];
const facts = factsOf(covers, [page('a0', { likes: 2, views: 5 }), page('a', { likes: 3, comments: 1 }), page('b', { likes: 4, remixes: 7 })]);

describe("finding a work in Mine", () => {
  it('counts a work once, whatever versions it has, by the sum of them, and only their own', () => {
    expect(facts.map((x) => x.c.id)).toEqual(['b', 'c', 'a']);
    expect(facts[2]).toMatchObject({ loved: 5, played: 5, long: 4, see: ['all'], need: ['talk'], made: ['Claude Opus 5.6'], has: ['sound'] });
    expect(works(1)).toBe('1 work'); expect(works(1240)).toBe('1,240 works');
  });
  it('tells who can open it: everyone, whoever has its link, or only them', () => {
    expect(factsOf(covers, [page('a', { key: 'g1.x' }), page('b', { key: 'g1.x' }), page('c')]).map((x) => x.see[0])).toEqual(['link', 'me', 'all']);
  });
  it('orders by a number, and narrows by one of each way to ask, and by every way', () => {
    expect(ordered(facts, 'loved').map((x) => x.c.id)).toEqual(['a', 'b', 'c']);
    let f = only(CLEAR, ['made'], 'made', 'Claude Opus 5.6');
    const of = (): string[] => facts.filter((x) => fits(x, f)).map((x) => x.c.id);
    expect(of()).toEqual(['c', 'a']);
    f = only(f, ['made'], 'made', 'GPT-6.3'); expect(of()).toEqual(['b']);
    f = only(f, ['need', 'see'], 'need', 'look'); expect(of()).toEqual(['b']); expect(only(f, ['need', 'see'], 'see', 'me')).toMatchObject({ need: [], see: ['me'], made: ['GPT-6.3'] }); expect(only(f, ['made']).made).toEqual([]);
    // A choice of its own group is counted as if that group asked for nothing.
    expect(facts.filter((x) => fits(x, f, 'need', 'made')).length).toBe(3);
    expect(askedFor({ ...f, by: 'loved' }).map(nameOfWay)).toEqual(['Loved', 'Your look', 'GPT-6.3']);
  });
  it('names the models most used first', () => { expect(modelsIn(facts)).toEqual(['Claude Opus 5.6', 'GPT-6.3']); });
  it('reads what a work holds from its own html', () => {
    expect(kindsOf('<video src="a.mp4"></video><script>new AudioContext(); el.addEventListener("pointerdown", f)</script>')).toEqual(['sound', 'touch', 'film']);
    expect(kindsOf('<script>import * as T from "three"; navigator.mediaDevices.getUserMedia({ video: true })</script>')).toEqual(['solid', 'camera']);
    expect(kindsOf('<p>words</p>')).toEqual([]);
  });
});
