import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { BEST, FLOOR, FRAME } from '../src/connector/frame.js';
import { BEGIN, GRAMMAR, PHILOSOPHY } from '../src/connector/grammar.js';
import { DIRECTIVES_TEXT } from '../src/connector/directives.js';
import { mcp } from '../src/connector/mcp.js';
import { openText } from '../src/connector/open.js';
import { skillText } from '../src/connector/skill.js';
import { SOUND_DIRECTIVE, TTS_DIRECTIVE } from '../src/make/audio.js';
import { ENDING_DIRECTIVE } from '../src/make/ending.js';
import { BOUNDARY } from '../src/make/boundary.js';
import { VIEWPORTS, WIDE, WIDE_NAME } from '../src/make/critic.js';
import { EMPTY, READS, TAKE_AWAY, howPeopleRead } from '../src/make/kept.js';
import { WHOLE } from '../src/make/lean.js';
import { FORMAT, LINKS } from '../src/make/magazine.js';
import { PLAY } from '../src/make/safe.js';
import { STAGES, STAGES_DIRECTIVE, WIDE_QUERY } from '../src/make/stages.js';
import { PAGE_ALL_MAX, PAGE_ASSET_MAX, PAGE_FILES_MAX, PAGE_HTML_MAX } from '../src/page/limits.js';
import { BRIDGE_CLIENT } from '../src/play/bridge.gen.js';
import { SOUND_ON } from '../src/sound/catalog.js';
import { d1 } from './d1.js';

/*
 * What a connected agent is told of its own part and of tiffin's (owner 2026-12-22: models keep getting better, so what
 * tiffin says asks for the best one can do now and holds the shape, the quality and what is safe, never the method).
 * Claude Code cuts a server's instructions, and a tool's description loaded upfront, at 4,096 characters
 * (code.claude.com/docs/en/mcp, "Tool search for MCP server authors"): what refuses a page is said before that.
 */
const CUT = 4096;
const T = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
async function said(origin: string, place: string | undefined, method: string, headers: Record<string, string> = {}): Promise<Record<string, unknown>> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude Code', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, 'access', 'pA', 'c_1', ?, 'f_1', ?)").run(await sha(T), Date.now() + 3_600_000, origin);
  const env = { DB: db, APP_ORIGIN: origin, CSIDE: {}, ...(place ? { PLACE: place } : {}) } as never;
  const r = await mcp(new Request(origin + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} }) }), env);
  return ((await r.json()) as { result: Record<string, unknown> }).result;
}

describe('the agent is asked for its best of today, and told only the frame', () => {
  it('at connect, near the start, on staging and on hermes, whole within what Claude Code reads', async () => {
    for (const [origin, place, headers] of [['https://staging.tiffin.club', undefined, {}], ['https://hermes.tiffin.club', 'hermes', { 'x-tiffin-plugin': '0.1.0' }]] as const) {
      const text = (await said(origin, place, 'initialize', headers)).instructions as string;
      expect(text).toContain(BEST);
      expect(text.indexOf(BEST)).toBeLessThan(CUT / 4);
      expect(text).toMatch(/find_capabilities with kind frame/);
      expect(text).toContain(DIRECTIVES_TEXT);
      expect(text).toContain(TTS_DIRECTIVE);
      expect(text).toContain(SOUND_DIRECTIVE);
      expect(text).toContain(ENDING_DIRECTIVE);
      expect(text).toMatch(/IF editorial \(story, chart, radar, guide\) -> sound ON by default \(opt-out\), made for this work, never silent: zero-key open TTS.*NO house TTS key/);
      expect(text).toMatch(/NO sound-on button/);
      expect(text).toMatch(/NO outro/);
      expect(text).toMatch(/iPhone Safari at 390x844/);
      expect(text.length, origin).toBeLessThan(CUT);
    }
  });
  it('what tiffin is, and the first step of a page, whole and early: study works, then read quality and frame (12-24)', async () => {
    for (const [origin, place, headers] of [['https://staging.tiffin.club', undefined, {}], ['https://hermes.tiffin.club', 'hermes', { 'x-tiffin-plugin': '0.1.0' }]] as const) {
      const text = (await said(origin, place, 'initialize', headers)).instructions as string;
      for (const line of [PHILOSOPHY, BEGIN]) expect(text.split(line)).toHaveLength(2);
      expect(text.indexOf(BEGIN) + BEGIN.length).toBeLessThan(CUT * 0.7);
      expect(text.indexOf(BEGIN)).toBeLessThan(text.indexOf('publish_page'));
    }
    expect(BEGIN).toMatch(/find_in_lounge.*tell the person.*kind quality.*kind frame.*each session/);
    expect(BEGIN).toContain(GRAMMAR);
    expect(PHILOSOPHY).toMatch(/hotel, department store or museum.*your performance.*one person.*never say why it was chosen.*label or a segment.*media review/);
    // Every connected app reads it: what tiffin is to a person, never the house's own plan.
    expect(PHILOSOPHY).not.toMatch(/premium|strategy|segmentation|benefit|revenue|margin|founder|owner/i);
    expect(PHILOSOPHY.split(/\s+/).length).toBeLessThan(130);
  });
  it('that one html is laid out for a phone and again for a computer, in the same words at the start, in the skill, the open spec and kind frame (2026-12-29)', async () => {
    const at = 'https://staging.tiffin.club', start = String((await said(at, undefined, 'initialize')).instructions);
    for (const text of [start, skillText(at), openText(at)]) expect(text).toContain(STAGES_DIRECTIVE);
    expect(FRAME.stages).toBe(STAGES);
    expect(STAGES.one_html).toContain(WIDE_QUERY);
    expect(STAGES_DIRECTIVE).toMatch(/min-width 860px, landscape/);
    // Every wide screen the check plays is WIDE, and every upright one is PHONE.
    const wide = [...VIEWPORTS, WIDE].filter((v) => v.width >= 860 && v.width > v.height);
    expect(wide.map((v) => [v.width, v.height])).toEqual([[890, 626], [1440, 900]]);
    expect(STAGES.one_html).toMatch(/from 890 by 626 to 1440 by 900/);
    // A pointer adds and never stands alone, so nothing said elsewhere forbids it.
    expect(STAGES.pointer).toMatch(/add to touch.*Nothing works by them alone/);
    for (const text of [skillText(at), openText(at)]) expect(text).not.toMatch(/no hover/i);
  });
  it('the grammar is stamped, and an answer read from it carries the same stamp', () => {
    expect(GRAMMAR).toMatch(/^[0-9a-f]{8}$/);
    for (const kind of ['frame', 'quality'] as const) expect(capabilitiesFor('a page', kind, false).grammar).toBe(GRAMMAR);
  });
  // Owner 12-25: the frame still told an agent to read the insets, and its game stood to the left of a strip kept for the rail.
  it('that the whole width is the page\'s, and nowhere of the insets: the frame, every tool\'s own text, the skill, the start', async () => {
    const at = 'https://staging.tiffin.club', tools = (await said(at, undefined, 'tools/list')).tools as { name: string; description: string }[];
    expect(tools.map((t) => t.name)).toEqual(expect.arrayContaining(['publish_page', 'update_page', 'preview_page', 'find_capabilities']));
    for (const text of [JSON.stringify(FRAME), JSON.stringify(tools), skillText(at), String((await said(at, undefined, 'initialize')).instructions)]) expect(text).not.toMatch(/tf-safe|tf-top|safe box|\binsets?\b/i);
    for (const text of [FRAME.holds.app, tools.find((t) => t.name === 'publish_page')!.description]) expect(text.split(WHOLE)).toHaveLength(2);
    expect(WHOLE).toMatch(/whole width.*no room.*composition asks otherwise/);
  });
  it('in publish_page, with what refuses a page and where the app ends, before the cut', async () => {
    const tools = (await said('https://staging.tiffin.club', undefined, 'tools/list')).tools as { name: string; description: string }[];
    const text = tools.find((t) => t.name === 'publish_page')!.description;
    for (const line of [BEST, FLOOR, BOUNDARY]) {
      expect(text.split(line)).toHaveLength(2);
      expect(text.indexOf(line) + line.length).toBeLessThan(CUT);
    }
    // 12-24: it had grown to 10,895 characters, most of them past the cut. The rest is one call away, and it says so.
    expect(text.length).toBeLessThan(CUT);
    expect(text).toMatch(/find_capabilities with kind frame/);
    const up = JSON.stringify(FRAME.going_up);
    for (const c of ['zip -qr', 'curl -T', 'tiffin-keep', 'append_page_chunk', 'Pretendard', 'Google Fonts', 'take_of']) expect(up).toContain(c);
  });
  it('names no technique, tool or library: those are find_capabilities\' facts, for the agent to choose from', () => {
    expect(BEST).toMatch(/best work you are capable of today/);
    expect(BEST).toMatch(/nothing named here is a ceiling/);
    expect(BEST).not.toMatch(/three|canvas|webgl|css|layer|gradient|scroll|playwright|\bmust\b|\bnever\b/i);
  });
});

describe('find_capabilities, kind frame', () => {
  it('gives what tiffin holds a page to from the very lines the gate, the tools and the quiet return use', () => {
    const { frame, reading, rendering } = capabilitiesFor('a page', 'frame', false);
    expect(frame).toBe(FRAME);
    expect([reading, rendering]).toEqual([undefined, undefined]);
    expect(FRAME.holds).toMatchObject({ plays: FLOOR, card: FORMAT, app: BOUNDARY, links: LINKS });
    expect(FRAME.how_people_read).toEqual({ lines: READS, change: TAKE_AWAY, empty: EMPTY });
    expect(FRAME.in_the_page).toMatchObject({ played: PLAY, sound: SOUND_ON });
    for (const c of ['__INITIAL_DATA__', 'tiffin.live(', 'tiffin.action(', 'tiffin.load()']) expect(JSON.stringify(FRAME.in_the_page)).toContain(c);
  });
  it('answers what an agent asks before it makes one: how large, in what form, how its data gets in, how it keeps time (12-23)', () => {
    expect(FRAME.sizes.screens).toEqual([...VIEWPORTS, { name: WIDE_NAME, ...WIDE }]);
    expect(FRAME.sizes.files).toEqual({ html_bytes: PAGE_HTML_MAX, one_file_bytes: PAGE_ASSET_MAX, all_bytes: PAGE_ALL_MAX, files: PAGE_FILES_MAX });
    expect(FRAME.in_the_page.form).toMatch(/is html.*no chart, block or template format/);
    expect(FRAME.in_the_page.data_changed).toMatch(/publish_page's data.*set_page_data.*same link/);
    // When what the person did can be asked for, or an agent's first line rejects before the work is in their hands.
    for (const n of ['tiffinOnStage', 'tiffinstage', 'OFF_STAGE']) for (const said of [FRAME.in_the_page.kept, BRIDGE_CLIENT]) expect(said).toContain(n);
    // Each name it gives is one the bridge really speaks (src/play/bridge.client.js).
    for (const n of ['tiffinTime', 'tiffinhold', 'tiffinresume', 'tiffinseek']) { expect(FRAME.in_the_page.clock).toContain(n); expect(BRIDGE_CLIENT).toContain(n); }
    // Facts, not a way to make it; and nothing of a tool that is not listed.
    expect(JSON.stringify([FRAME.sizes, FRAME.in_the_page.form, FRAME.in_the_page.data_changed, FRAME.in_the_page.clock])).not.toMatch(/\b(must|never|always)\b|dataset/i);
  });
  it('says how to empty a screen as things to do, with no style name an agent would draw as a theme (owner 12-22)', () => {
    expect(EMPTY).toHaveLength(7);
    for (const line of EMPTY) expect(howPeopleRead()).toContain(line);
    expect(EMPTY.join(' ')).not.toMatch(/kanso|y[uū]gen|fukinsei|shibui|shizen|seijaku|datsuzoku|wabi|zen\b|japan/i);
    // Advice only: none of it is in what the gate holds a page to.
    for (const line of EMPTY) expect(JSON.stringify(FRAME.holds)).not.toContain(line);
  });
  it('is a line where the whole answer was asked for', () => {
    expect(capabilitiesFor('a page', undefined, false).frame).toMatch(/kind frame/);
  });
});
