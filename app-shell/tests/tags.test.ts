import { describe, expect, it } from 'vitest';
import { AUDIENCE_MAX, CATEGORIES, TAGS_MAX, aboutLine, aboutOf, categoryOf } from '../src/page/tags.js';
import { featOf } from '../src/page/feat.js';
import { pageCall } from '../src/connector/mcp/send.js';
import { publishPage, updatePage } from '../src/page/bundle.js';
import { shareCopy } from '../src/page/copy.js';
import { bucket } from './bucket.js';
import { d1 } from './d1.js';
import { told } from './told.js';

/*
 * Tags at upload (owner 2026-12-20: "mcp로 올릴때 자동으로 태그 달아서 … 자체 평가 태그 효과적인 소비층을 노려서 … 노출되는
 * 건 하나"): the uploading agent gives one shown category, its own tags and who the page serves; none given, the category is
 * read from the page's own words. Kept in its feat, so the device recommends by them with no agent.
 */
const PAGE = '<!doctype html><html><head><title>t</title></head><body><h1>Banff</h1></body></html>';
const SAID_ABOUT = { cat: 'travel', tags: ['banff'], aud: ['a first trip'] };
/** A page put up with SAID_ABOUT, and what is kept of any page's feat. */
async function published() {
  const { db, raw } = d1(), env = { DB: db, R2: bucket(), APP_ORIGIN: 'https://staging.tiffin.club' };
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('p1', 'a@x', 'A', '', 0)").run();
  const [made] = await publishPage(env, 'p1', { subject: 'Banff', title: 'Banff today', html: PAGE, category: 'travel', tags: ['banff'], audience: ['a first trip'] });
  const featAt = (id: string): unknown => JSON.parse((raw.prepare('SELECT feat FROM pages WHERE id = ?').get(id) as { feat: string }).feat);
  return { env, id: (made as { id: string }).id, featAt };
}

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
  it('is asked for by publish_page, with the twelve categories to pick from', async () => {
    const { category, tags, audience } = (await told()).tools.get('publish_page')!.inputSchema.properties;
    expect(category).toMatchObject({ type: 'string', enum: Object.keys(CATEGORIES) });
    expect(tags).toMatchObject({ type: 'array', maxItems: TAGS_MAX });
    expect(audience).toMatchObject({ type: 'array', maxItems: AUDIENCE_MAX });
  });
  it('a republished page keeps what its upload said it is about', async () => {
    const { env, id, featAt } = await published();
    expect((await updatePage(env, 'p1', id, { html: PAGE.replace('Banff', 'Banff, again') }))[1]).toBe(200);
    expect(featAt(id)).toMatchObject(SAID_ABOUT);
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
    const { instructions, tools } = await told();
    // 12-24: publish_page says it in a line and sends the agent there for the whole.
    const { FRAME } = await import('../src/connector/frame.js');
    for (const line of [MAGAZINE, REPORTED, QUALITY, TAGGED]) expect(FRAME.chapter).toContain(line);
    expect([FRAME.holds.card, FRAME.holds.links]).toEqual([FORMAT, LINKS]);
    expect(tools.get('publish_page')!.description).toContain("one chapter of its subject's magazine");
    expect(instructions).toMatch(/one chapter of its magazine/);
  });
  it('a chapter is read as well as played: it reports its subject from sources, and may run on (owner 12-22)', async () => {
    const { CHAPTER } = await import('../src/make/magazine.js');
    expect(CHAPTER).toMatch(/read as well as played[\s\S]*sources[\s\S]*as many screens as the story needs/);
    expect((await told()).instructions).toMatch(/IF none and preview_page is listed -> preview_page, at the end.*IF NO_AUDIO_ASSET/);
  });
  it('names no other brand than the players the app plays', async () => {
    const { CHAPTER } = await import('../src/make/magazine.js');
    expect(CHAPTER.replace(/YouTube, Spotify, Apple Music or SoundCloud/, '')).not.toMatch(/\b[A-Z][a-z]+[A-Z]\w*\b/);
  });
  it('gives a page with no tags its tiffin\'s subject as its one tag, and tells the agent what was kept', async () => {
    expect(aboutOf({}, '2026 F1 · Chapter 2', 'F1 2026')).toEqual({ cat: 'sports', tags: ['f1 2026'] });
    const { env } = await published();
    const said = await pageCall(env as never, 'p1', 'app:Claude', 'publish_page', { subject: 'Banff', title: 'Banff at dusk', html: PAGE.replace('Banff<', 'Dusk<'), category: 'travel', change_description: 'x' }) as { content: { text: string }[] };
    expect(said.content[0]!.text).toContain('\n' + aboutLine({ cat: 'travel', tags: ['banff'] }));
  });
  it('carries what a page is about into its Lounge copy, where the Lounge reads it', async () => {
    const { env, id, featAt } = await published();
    const [copy, status] = await shareCopy(env, 'p1', id);
    expect(status).toBe(200);
    expect(featAt((copy as { id: string }).id)).toMatchObject(SAID_ABOUT);
  });
});

describe('tags sent as text', () => {
  it('reads a JSON list or words between commas, as an app that knew the old tools sends them', () => {
    expect(aboutOf({ category: 'science', tags: '["upload test","Tags"]', audience: 'tiffin makers, curious readers' }, 'x')).toEqual({ cat: 'science', tags: ['upload test', 'tags'], aud: ['tiffin makers', 'curious readers'] });
  });
});
