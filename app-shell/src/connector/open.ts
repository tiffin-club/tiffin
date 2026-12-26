import { FRAME } from './frame.js';
import { hostOf, placeLine } from './mcp.js';
import { SKILL_PATH, skillText } from './skill.js';
import { DIRECTIVES_TEXT } from './directives.js';
import { MAGAZINE, TAGGED } from '../make/magazine.js';
import { whereSaid, WHERE } from '../page/byitself.js';
import { PAGE_FILES_MAX } from '../page/limits.js';

/*
 * What tiffin holds a page to, for an agent that has no tiffin tool in its session (12-23: one asked to fit a work to
 * tiffin found no address to read, and asked the person for one). Said from the same constants as find_capabilities kind
 * frame, so it is read as it stands today. It is public, so it holds the spec alone (owner 12-24): how to connect, what a
 * page must be and how it goes up. What tiffin is and what makes a page good is told to connected apps only. A person has
 * one address to hand on, {origin}/mcp, so a browser or a reader that opens that is sent here.
 */
export const OPEN_PATH = '/llms.txt';

const list = (lines: readonly string[]): string => lines.map((l) => `- ${l}`).join('\n');
const mb = (n: number): string => `${Math.floor(n / 1_000_000)} MB`;

export function openText(origin: string): string {
  const { holds, sizes, in_the_page: page, going_up: up } = FRAME;
  return `# tiffin

> tiffin keeps the web apps a person's agents make, and one link plays each for anyone. An agent uploads through tiffin's MCP connector: ${origin}/mcp

${placeLine(origin).trim()}

## With no tiffin tool in your session
A work can be made to fit from this page alone. Uploading needs the connector:
- The person adds ${origin}/mcp as a custom connector (an MCP server) in their AI app and signs in. An AI app gives an agent a connector's tools per conversation, so one that lists none may need tiffin turned on for that conversation, or a new one.
- Claude Code: claude mcp add --transport http ${hostOf(origin).startsWith('staging.') ? 'tiffin-staging' : 'tiffin'} ${origin}/mcp
- An agent that can fetch an address and take no connector: the person makes a pairing line in tiffin and pastes it to you. ${origin}${SKILL_PATH} says what to do with it.
- Until then, give the person the work as one html file, or as a zip with index.html at its top and every file beside it. Either goes up as it is.

## With it
- find_capabilities, kind frame: what a page is held to, as data. Kind quality: what makes a page premium. Kind motion, design, 3d, data, pictures, sound or reading: what tiffin can give a page on its subject.
- preview_page, where it is listed: plays a draft on a phone, a tablet and the web, keeps nothing, and answers with its pictures and what to fix on each.
- publish_page: puts it in the person's ${WHERE.read[0]} update_page changes it, and set_page_data gives it new data, under the same link.

## The form
${page.form}

## The size
${sizes.how}
${list(sizes.screens.map((s) => `${s.name}: ${s.width} by ${s.height}`))}
Files: html up to ${mb(sizes.files.html_bytes)}, one file up to ${mb(sizes.files.one_file_bytes)}, ${mb(sizes.files.all_bytes)} and ${PAGE_FILES_MAX} files in all.

## The data
${page.data}
${page.data_changed}

## The time
${page.clock}

## What a page is held to
${list([holds.plays, holds.phone, holds.card, holds.app, holds.links])}

## What a chapter is
${list([MAGAZINE, TAGGED])}

## How a work goes up
${list(Object.values(up))}

## IF / THEN directives
${list(DIRECTIVES_TEXT.split('\n'))}

## Also in the page
${list([page.kept, page.played, page.tilt, page.phone, page.sound])}
`;
}

/** The page itself, and the way to it from the connector's own address; null for any other request. */
export function openFrame(request: Request, origin: string, env: Parameters<typeof whereSaid>[0] = {}): Response | null {
  const path = new URL(request.url).pathname;
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  if (path === OPEN_PATH) return new Response(request.method === 'HEAD' ? null : whereSaid(env, openText(origin)), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
  if (path === SKILL_PATH) return new Response(request.method === 'HEAD' ? null : whereSaid(env, skillText(origin)), { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } });
  // An MCP client's GET asks for an event stream, and is answered 405 as before (src/connector/mcp.ts); what asks for a page is a reader.
  const accept = request.headers.get('accept') ?? '';
  if (path === '/mcp' && accept.includes('text/html') && !accept.includes('text/event-stream')) return new Response(null, { status: 302, headers: { location: origin + OPEN_PATH, vary: 'Accept', 'cache-control': 'no-store' } });
  return null;
}
