import { describe, expect, it } from 'vitest';
import { KINDS, type Kind } from '../src/page/kinds.js';
import { GOES } from '../web/src/agents.js';
import { ideaOf, keepNew, keptNew, lineFor, madeIn, onIn, opensAt } from '../web/src/new.js';

const g = (id: string) => GOES.find((x) => x.id === id)!;
describe('New, in the curtain', () => {
  it('has a line of its own for every kind, in English and in the language of who speaks Korean to their AI', () => {
    const all = (Object.keys(KINDS) as Kind[]).flatMap((k) => [ideaOf(k, false), ideaOf(k, true)]);
    expect(all.every((l) => l.length > 5 && l.length <= 60)).toBe(true); expect(new Set(all).size).toBe(all.length);
  });
  it('says to the AI what to make and where it goes, tiffin by its name', () => {
    expect(lineFor('A house by the sea', false)).toBe('Make this and put it on tiffin: A house by the sea');
    expect(lineFor('바닷가 집', true)).toBe('만들어서 tiffin에 올려 줘: 바닷가 집');
    expect(opensAt(g('claude'), 'a & b')).toBe('https://claude.ai/new?q=a%20%26%20b'); expect(opensAt(g('chatgpt'), 'a')).toBe(g('chatgpt').to);
  });
  it('knows which of the faces is connected, and takes no app for another of its house', () => {
    const live = (...names: string[]) => names.map((name) => ({ name, live: true }));
    expect(onIn(g('claude'), live('Claude Code'))).toBe(null); expect(onIn(g('code'), live('Claude Code'))).toBe('Claude Code');
    expect(onIn(g('claude'), live('Claude'))).toBe('Claude'); expect(onIn(g('chatgpt'), live('OpenAI Codex'))).toBe(null); expect(onIn(g('codex'), live('OpenAI Codex'))).toBe('OpenAI Codex');
    expect(onIn(g('gemini'), [{ name: 'Gemini', live: false }])).toBe(null);
  });
  it('keeps what was sent for a day, and finds the one that came of it', () => {
    const box = new Map<string, string>(), store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) };
    const sent = { words: 'A night sky', to: 'claude', at: 1000, had: ['pg_1', 'pg_2'] }; keepNew(sent, store);
    expect(keptNew(store, 2000)).toEqual(sent); expect(keptNew(store, 1000 + 86_400_000)).toBe(null);
    expect(madeIn(sent, [{ id: 'pg_2' }, { id: 'pg_1' }])).toBe(null); expect(madeIn(sent, [{ id: 'pg_3' }, { id: 'pg_2' }])).toEqual({ id: 'pg_3' });
    keepNew(null, store); expect(keptNew(store)).toBe(null); box.set('tiffin.new', '{'); expect(keptNew(store)).toBe(null);
  });
});
