import { NAME } from '../model/persona.js';
import { SCRIPT_HOSTS } from '../play/serve.js';
import { WHERE } from '../page/byitself.js';
import { PAGE_FILES_MAX } from '../page/limits.js';
import { NAME_MAX } from '../page/terms.js';
import { OPEN_SOURCE_DIRECTIVE } from './directives.js';

/*
 * What a Featured account's agent reads in place of the guidance on making a work (CONTEXT.md, src/page/featured.ts): the work is
 * finished, so it goes up as it is, and the conditions of its files. The connector alone knows whose agent it speaks with, so
 * /llms.txt, /mcp/skill and the plugin say what they say to everyone.
 */
const AS_IS = 'Works of this account arrive finished. Put it up as it is: do not redesign, restyle, shorten, re-record or add to it, unless the person asks for that.';
const FILES = `Its own files, each at its own path beside index.html and named so in the html: 16 MB each, 30 MB together, ${PAGE_FILES_MAX} at most. It plays sandboxed, on a phone by touch, and reaches no server: only its own files, Google Fonts, and libraries from ${SCRIPT_HOSTS.join(', ')}.`;
const REFUSED = 'tiffin refuses only what is not safe or does not play. Where it refuses one, tell the person what it names, and change that alone, in your copy, on their word.';
const PAID = 'Who paid is said on every work, in provenance: sponsor (who paid for it, or gave what it shows), or unpaid true (nobody did). Ask the person, never guess; with neither it is refused.';

export const FINISHED = [
  `tiffin keeps the web apps agents make and passes each on by one link. ${AS_IS} ${NAME}`,
  'IF the person hands you a work -> publish_page: its whole html + its files.',
  'IF it is a built app of many files -> start_page_upload (kind bundle: one zip, index.html at its top). IF html > ~64 KB -> start_page_upload (kind html), append_page_chunk its pieces; or publish_page without html: a link comes back.',
  'IF the page is up and they hand you its next version -> update_page (same link); new data alone -> set_page_data.',
  'IF into a tiffin -> my_tiffins first: tr_... id, or new subject.',
  `FILES: ${FILES}`,
  `IF it is refused: ${REFUSED}`,
  'IF an answer says something was cut, soft or still under a drag -> tell the person in a line. The work is up; change nothing for it unless they ask.',
  `WHO PAID: ${PAID}`,
  OPEN_SOURCE_DIRECTIVE,
  'IF somebody asks something of a work -> take_ask gives it to you.',
  'IF a tool is not listed -> find_capabilities kind tools: every tool and its schema.',
  WHERE.start[0] + ' whoever has it plays it until the person stops it.',
].join('\n');

/** The tools of the core that are for making a work: not listed for a Featured account, and answered by name all the same. */
export const FOR_MAKING: readonly string[] = ['preview_page', 'get_model_guide', 'find_in_lounge'];

/** The descriptions that hold an agent to its craft, as a Featured account's agent reads them. */
const SAYS: Record<string, string> = {
  publish_page: `Put a finished web app on tiffin for this person: call this once with its whole html and its own files; to change a page already up, update_page keeps the link. ${AS_IS} File it by subject: read my_tiffins first, give the tiffin of a subject they already keep by its id, and make a new one only for a new subject. ${FILES} A built app of many files goes up as one zip: start_page_upload, kind bundle. A page too large for your call, or a file you cannot send: call this with everything but html, and it answers a link where the person puts the file, which goes up by itself. ${PAID} The open source it stands on goes in open_source: name, url, license of each. ${REFUSED} It goes into their Mine with its link: give it to the person. Whoever has it plays the page, signed in or not, until the person stops it; private true makes no link, ${WHERE.publish[0]}. Its visibility, link and remix come back as three lines: give them as they are. The same page sent again makes no second one, so a call that timed out can be sent again.`,
  update_page: `Put the next version of a page of the person's under the same link, as they hand it to you: the whole html (or upload_id), or edits (only what changes). ${AS_IS} Never publish another page for it. Its link, comments, views and place in the Lounge stay, and files you send join or replace the page's files of the same path; title, subtitle, cover, color and data stay unless you send them. A change to a page others can reach waits for the person's press of Everyone, and they alone see it until then: tell them it is there to look at, never that it is up. Whoever turned that off in Settings has it go live under the same link by itself once its check passes, unless it brings something of somebody's own the work did not have before (personal) or they asked to see it first (hold true). Any change can be undone: revert_page with the version before it. Say what changed in change_description, one line the person would read. What was said of who paid stays, and what provenance says again takes the place of that line alone; a work that does not say it yet is asked for it. ${REFUSED}`,
  preview_page: 'Plays a page on a phone in tiffin\'s browser and gives its pictures; nothing is published or kept. This account needs none before publish_page: tiffin plays the page the same way before the Lounge has it.',
  find_capabilities: 'Every tool this connector answers: kind tools, with about "tools: <name>" for one tool\'s description and input schema, or "tools: all" for every one. Its other kinds are for making a new work, which a finished one does not need.',
};
const ASSETS = `Its own files (js mjs css svg jpg png webp gif avif mp4 webm mp3 m4a ogg woff woff2 ttf otf json, for 3D glb gltf bin ktx2 hdr wasm and Gaussian splats ply spz splat, and files it reads or links: txt md csv xml pdf), each named by its path, folders allowed (img/pic.jpg; at most 8 parts and 200 characters, no .. or leading /), 16 MB each, 30 MB together, counting the files the page already has. Send each as it is.`;
const PROVENANCE = { sponsor: `Who paid for it, or gave what it shows, at most ${NAME_MAX} characters: its Details say "Sponsored by" and this name`, unpaid: 'true where nobody paid for it, on the person\'s word; never with sponsor' };

/** What the html is, with no play asked of the agent first: tiffin plays it before the Lounge has it. */
const HTML: Record<string, string> = {
  publish_page: 'The whole page, one html document, at most 10 MB once any data, as it was handed to you; or give upload_id. Left out, the answer is a link where the person puts the file',
  update_page: 'The whole new page, one html document, as it was handed to you; or give edits, or upload_id',
};

type Tool = { name: string; description: string; inputSchema: { properties?: Record<string, unknown> } };
/** A tool as a Featured account's agent is given it; any other than those above is as everyone's. `said` words where a page goes, as it is here (byitself.ts whereSaid). */
export function finishedTool(t: Tool, said: (x: string) => string): Tool {
  const description = SAYS[t.name], p = t.inputSchema.properties;
  if (!description) return t;
  const { keep_as_is: _, ...rest } = p ?? {}, was = rest.provenance as { properties: Record<string, object> } | undefined;
  return { ...t, description: said(description), inputSchema: { ...t.inputSchema, properties: { ...rest,
    ...(HTML[t.name] ? { html: { ...rest.html as object, description: HTML[t.name] } } : {}),
    ...(rest.assets ? { assets: { ...rest.assets as object, description: ASSETS } } : {}),
    ...(was && t.name !== 'preview_page' ? { provenance: { ...was, description: 'Who paid for it, and whose work is in it: said in its Details', properties: { ...was.properties, sponsor: { ...was.properties.sponsor, description: PROVENANCE.sponsor }, unpaid: { type: 'boolean', description: PROVENANCE.unpaid } } } } : {}),
    ...(t.name === 'find_capabilities' ? { kind: { type: 'string', maxLength: 20, description: 'tools' } } : {}) } } };
}
