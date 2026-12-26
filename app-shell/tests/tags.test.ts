import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATEGORIES, aboutOf, categoryOf } from '../src/page/tags.js';
import { featOf } from '../src/page/feat.js';

/*
 * Tags at upload (owner 2026-12-20: "mcp로 올릴때 자동으로 태그 달아서 … 자체 평가 태그 효과적인 소비층을 노려서 … 노출되는
 * 건 하나"): the uploading agent gives one shown category, its own tags and who the page serves; none given, the category is
 * read from the page's own words. Kept in its feat, so the device recommends by them with no agent.
 */
describe('what a page is about', () => {
  it('takes the category, tags and audience its agent gave, tidied and capped', () => {
    const a = aboutOf({ category: 'Sports', tags: ['F1', ' 2026  Season ', 'f1', '<b>'], audience: ['F1 fans', 'Data nerds', 'a', 'b'] }, 'The kid who won it all');
    expect(a).toEqual({ cat: 'sports', tags: ['f1', '2026 season', 'b'], aud: ['f1 fans', 'data nerds', 'a'] });
  });
  it('reads a category from the title and subject where none was given, and never invents one outside the list', () => {
    expect(categoryOf('MAISONS · The Houses in 2026', 'luxury groups')).toBe('style');
    expect(categoryOf('2026 F1, 작아지는 차')).toBe('sports');
    expect(categoryOf('곳간 12월호', '지역 혜택')).toBe('money');
    expect(categoryOf('Tonight\'s Moon')).toBe('science');
    expect(categoryOf('Something else entirely')).toBe('life');
    expect(aboutOf({ category: 'gossip' }, 'Brent crude').cat).toBe('money');
    expect(Object.keys(CATEGORIES)).toHaveLength(12);
  });
  it('is kept in the page\'s feat, beside what its html is like', () => {
    expect(featOf('<canvas></canvas>', '#101010', { cat: 'games', tags: ['arcade'] })).toMatchObject({ kind: 'canvas', cat: 'games', tags: ['arcade'] });
  });
  it('is asked for by publish_page, with the twelve categories to pick from', () => {
    const m = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    expect(m).toMatch(/category: \{ type: 'string', enum: Object\.keys\(CATEGORIES\)/);
    expect(m).toMatch(/tags: \{ type: 'array', maxItems: TAGS_MAX/);
    expect(m).toMatch(/audience: \{ type: 'array', maxItems: AUDIENCE_MAX/);
  });
  it('a republished page keeps what its upload said it is about', () => {
    expect(readFileSync(new URL('../src/page/bundle.ts', import.meta.url), 'utf8')).toMatch(/const about = was\?\.cat \?/);
  });
});

describe('the magazine, as the agent that uploads is told it (owner 2026-12-20)', () => {
  it('names the magazine, the frame, the bar, the way out and the tags, in what find_capabilities says before a page is made', async () => {
    const { CHAPTER, FORMAT, LINKS, MAGAZINE, QUALITY, REPORTED, TAGGED } = await import('../src/make/magazine.js');
    expect(CHAPTER).toMatch(/one subject's magazine and each page is one chapter of it: its first page is the cover/);
    expect(CHAPTER).toMatch(/edge to edge, at a magazine's ratio, on a phone, a tablet and the web alike/);
    expect(CHAPTER).toMatch(/Make your artifact alive: the subject itself is there[^.]*\. Real photographs and video/);
    expect(CHAPTER).toMatch(/<a href="https:\/\/\.\.\."> \(or window\.open\)[\s\S]*plays a YouTube[\s\S]*never embed a player frame/);
    expect(CHAPTER).toMatch(/its category \(the one shown\), its tags \(what it is about\) and its audience \(who it serves best\)/);
    const m = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    // 12-24: publish_page says it in a line and sends the agent there for the whole.
    const { FRAME } = await import('../src/connector/frame.js');
    for (const line of [MAGAZINE, REPORTED, QUALITY, TAGGED]) expect(FRAME.chapter).toContain(line);
    expect([FRAME.holds.card, FRAME.holds.links]).toEqual([FORMAT, LINKS]);
    expect(m).toMatch(/one chapter of its subject\\'s magazine/);
    const { DIRECTIVES_TEXT } = await import('../src/connector/directives.js');
    expect(DIRECTIVES_TEXT).toMatch(/one chapter of its magazine/);
    expect(m).toMatch(/const INSTRUCTIONS = [^\n]*DIRECTIVES_TEXT/);
  });
  it('a chapter is read as well as played: it reports its subject from sources, and may run on (owner 12-22)', async () => {
    const { CHAPTER } = await import('../src/make/magazine.js');
    expect(CHAPTER).toMatch(/read as well as played[\s\S]*sources[\s\S]*as many screens as the story needs/);
    const m = readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8');
    const { DIRECTIVES_TEXT } = await import('../src/connector/directives.js');
    expect(DIRECTIVES_TEXT).toMatch(/IF preview_page is listed -> preview before publish_page: 390x844 frames, devices, advice\. IF NO_AUDIO_ASSET/);
    expect(m).toMatch(/const INSTRUCTIONS = [^\n]*DIRECTIVES_TEXT/);
  });
  it('names no other brand than the players the app plays', async () => {
    const { CHAPTER } = await import('../src/make/magazine.js');
    expect(CHAPTER.replace(/YouTube, Spotify, Apple Music or SoundCloud/, '')).not.toMatch(/\b[A-Z][a-z]+[A-Z]\w*\b/);
  });
  it('gives a page with no tags its tiffin\'s subject as its one tag, and tells the agent what was kept', () => {
    expect(aboutOf({}, '2026 F1 · Chapter 2', 'F1 2026')).toEqual({ cat: 'sports', tags: ['f1 2026'] });
    expect(readFileSync(new URL('../src/connector/mcp.ts', import.meta.url), 'utf8')).toMatch(/'about' in out && out\.about \? `\\n\$\{aboutLine\(out\.about\)\}`/);
  });
  it('carries what a page is about into its Lounge copy, where the Lounge reads it', () => {
    expect(readFileSync(new URL('../src/page/copy.ts', import.meta.url), 'utf8')).toMatch(/feat = excluded\.feat[\s\S]*SHARED, env\.PLACE \?\? '', r\.feat[,)]/);
  });
});

describe('tags sent as text', () => {
  it('reads a JSON list or words between commas, as an app that knew the old tools sends them', () => {
    expect(aboutOf({ category: 'science', tags: '["upload test","Tags"]', audience: 'tiffin makers, curious readers' }, 'x')).toEqual({ cat: 'science', tags: ['upload test', 'tags'], aud: ['tiffin makers', 'curious readers'] });
  });
});
