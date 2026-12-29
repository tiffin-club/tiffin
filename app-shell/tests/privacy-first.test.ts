import { describe, expect, it } from 'vitest';
import { capabilitiesFor } from '../src/connector/capabilities.js';
import { DIRECTIVES, DIRECTIVES_TEXT, GATHER_CRAFT_PUBLISH, PRIVACY_CRAFT_DIRECTIVE, PRIVACY_INIT_DIRECTIVE, PRIVACY_PUBLISH_DIRECTIVE, PRIVACY_SPINOFF_DIRECTIVE, SPIN_OFF_SWAP } from '../src/connector/directives.js';
import { modelGuide } from '../src/connector/guide.js';
import { mcp } from '../src/connector/mcp.js';
import { openText } from '../src/connector/open.js';
import { skillText } from '../src/connector/skill.js';
import { d1 } from './d1.js';

/*
 * Privacy-First context gathering (owner 2026-12-28): tiffin never collects raw personal files or PII, and says so at
 * every stage of a work. One line per stage, never under a section of its own: init in the IF / THEN list (initialize,
 * /mcp/skill, /llms.txt), spin-off in SPIN_OFF_SWAP and find_in_lounge, craft in GATHER_CRAFT_PUBLISH and preview_page,
 * publish in publish_page / update_page and the metadata fields they carry. Each line asks the agent to read the
 * person's context on their side and bring in only the distilled signal.
 */
const ORIGIN = 'https://staging.tiffin.club', T = 't'.repeat(32);
const sha = async (t: string): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, '0')).join('');
type Tool = { name: string; description: string; inputSchema: { properties: Record<string, { description?: string }> } };

async function server(): Promise<{ instructions: string; tools: Tool[] }> {
  const { db, raw } = d1();
  raw.prepare("INSERT INTO people (id, email, name, picture, created_at) VALUES ('pA', 'a@x', 'A', '', 0)").run();
  raw.prepare("INSERT INTO apps (id, name, redirects, made_at) VALUES ('c_1', 'Claude', '[]', 0)").run();
  raw.prepare("INSERT INTO app_tokens (hash, kind, person_id, app_id, expires_at, family, audience) VALUES (?, 'access', 'pA', 'c_1', ?, 'f_1', ?)").run(await sha(T), Date.now() + 3_600_000, ORIGIN);
  const env = { DB: db, APP_ORIGIN: ORIGIN, CSIDE: {} } as never;
  const rpc = async (method: string) => ((await (await mcp(new Request(ORIGIN + '/mcp', { method: 'POST', headers: { authorization: 'Bearer ' + T, 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: {} }) }), env)).json()) as { result: { instructions?: string; tools?: Tool[] } }).result;
  const init = await rpc('initialize'), list = await rpc('tools/list');
  return { instructions: init.instructions!, tools: list.tools! };
}

describe('Privacy-First context gathering', () => {
  it('is four lines, one at each stage: never under a section of its own', () => {
    expect(PRIVACY_INIT_DIRECTIVE).toMatch(/^IF .+ -> tiffin never collects raw personal files/i);
    expect(PRIVACY_SPINOFF_DIRECTIVE).toMatch(/^Keep source data strictly on the user's side -> /);
    expect(PRIVACY_CRAFT_DIRECTIVE).toMatch(/^Never expose PII \(names, emails, addresses, raw records\) in the page -> /);
    expect(PRIVACY_PUBLISH_DIRECTIVE).toMatch(/^Store zero raw user data on Tiffin -> /);
    // Each asks for the local read and the distilled signal, not a copy of the person's records.
    expect(PRIVACY_INIT_DIRECTIVE).toMatch(/inspect the user's active context locally.*1–3 anonymized priorities or interests/);
    expect(PRIVACY_SPINOFF_DIRECTIVE).toMatch(/read their workspace locally first.*only distilled themes and current goals/);
    expect(PRIVACY_CRAFT_DIRECTIVE).toMatch(/translate personal context locally into abstracted signals, tone, and non-sensitive constraints/);
    expect(PRIVACY_PUBLISH_DIRECTIVE).toMatch(/only high-level topic tags and style preferences in metadata.*without re-accessing personal records/);
    // In the one IF / THEN list, its own stage; the others sit inside the chapter or the tool of their stage.
    expect(DIRECTIVES).toContain(PRIVACY_INIT_DIRECTIVE);
    expect(DIRECTIVES_TEXT.split('\n')).toContain(PRIVACY_INIT_DIRECTIVE);
    for (const line of DIRECTIVES) expect(line.length, line.slice(0, 30)).toBeLessThan(320);
    expect(SPIN_OFF_SWAP).toContain(PRIVACY_SPINOFF_DIRECTIVE);
    expect(GATHER_CRAFT_PUBLISH).toContain(PRIVACY_CRAFT_DIRECTIVE);
    for (const line of [...SPIN_OFF_SWAP.split('\n'), ...GATHER_CRAFT_PUBLISH.split('\n')]) expect(line.length).toBeLessThan(320);
  });

  it('leaves room for what tiffin itself asks for: the credits a work names, and the rows it shows', () => {
    // A name is PII in the line's own list, and a source's author, a maker and a licence are names a page has to carry.
    expect(PRIVACY_CRAFT_DIRECTIVE).toMatch(/Credits stay: sources, authors, licences\.$/);
    // Read by itself, "store zero" forbade set_page_data, which every work brought again is told to call.
    expect(PRIVACY_PUBLISH_DIRECTIVE).toMatch(/The rows it shows go in data\.$/);
  });

  it('is said wherever an agent reads: initialize, /mcp/skill, /llms.txt and the model guide', async () => {
    const { instructions } = await server();
    expect(instructions).toContain(PRIVACY_INIT_DIRECTIVE);
    expect(instructions.length).toBeLessThan(4096);
    const skill = skillText(ORIGIN), spec = openText(ORIGIN), guide = modelGuide('a-model-5').said;
    for (const text of [skill, spec, guide]) {
      for (const line of [PRIVACY_INIT_DIRECTIVE, PRIVACY_SPINOFF_DIRECTIVE, PRIVACY_CRAFT_DIRECTIVE, PRIVACY_PUBLISH_DIRECTIVE]) expect(text).toContain(line);
    }
    const cap = capabilitiesFor('a daily briefing', 'guide', false).guide as { said?: string };
    for (const line of [PRIVACY_INIT_DIRECTIVE, PRIVACY_SPINOFF_DIRECTIVE, PRIVACY_CRAFT_DIRECTIVE, PRIVACY_PUBLISH_DIRECTIVE]) expect(cap.said).toContain(line);
    // None is set as a heading of its own: a collection or privacy section is what the owner said not to write.
    for (const text of [instructions, skill, spec, guide]) {
      expect(text).not.toMatch(/^#+.*(?:data collection|privacy-first|privacy section|수집)/im);
      for (const line of [PRIVACY_INIT_DIRECTIVE, PRIVACY_SPINOFF_DIRECTIVE, PRIVACY_CRAFT_DIRECTIVE, PRIVACY_PUBLISH_DIRECTIVE]) expect(text.split('\n').some((l) => l.startsWith('#') && l.includes(line))).toBe(false);
    }
  });

  it('is in the tool of its stage, and in the metadata each publish and update carries', async () => {
    const { tools } = await server();
    const tool = (name: string): Tool => tools.find((t) => t.name === name)!;
    expect(tool('find_in_lounge').description).toContain(PRIVACY_SPINOFF_DIRECTIVE);
    expect(tool('preview_page').description).toContain(PRIVACY_CRAFT_DIRECTIVE);
    expect(tool('publish_page').description).toContain(PRIVACY_PUBLISH_DIRECTIVE);
    expect(tool('update_page').description).toContain(PRIVACY_PUBLISH_DIRECTIVE);
    // The metadata fields say what the publish line asks: distilled tags and brief, never PII or a raw record.
    for (const name of ['publish_page', 'update_page']) {
      const props = tool(name).inputSchema.properties;
      expect(props.tags!.description!).toMatch(/high-level topic tags and style preferences.*never names, emails, addresses or raw records/);
      expect(props.for_whom!.description!).toMatch(/No name or private detail of anyone.*distilled themes and goals only, never a raw record/);
    }
    // The budgets the connector holds itself to stay: preview under 2,100 and publish under Claude Code's 4,096 cut.
    expect(tool('preview_page').description.length).toBeLessThan(2100);
    expect(tool('publish_page').description.length).toBeLessThan(4096);
    expect(tool('update_page').description.length).toBeLessThan(4096);
  });
});
