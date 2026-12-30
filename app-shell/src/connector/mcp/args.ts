import { isFeatured, saidOver, saysWhoPaid } from '../../page/featured.js';
import { shownTerms, termsOf } from '../../page/terms.js';
import type { Scope } from '../oauth.js';
import { elsewhere, placeOf } from '../../page/place.js';
import type { McpEnv } from './env.js';
import { own } from './rpc.js';

/*
 * What a call was sent, as this place reads it: an id of another place named as nothing, a page asked for under a tiffin's name, a change sent as a new page, what a call lacks, and what the person let the app do.
 */

/** What a `then` lacks that its call always needs, told before a byte is sent (12-22: Lit Room's 7.8 MB went up to be refused for want of a change_description). */
export function lacksOf(then: unknown): string[] {
  const { tool, arguments: a } = (then ?? {}) as { tool?: unknown; arguments?: unknown };
  if (!a || typeof a !== 'object') return [];
  const has = (k: string): boolean => { const v = (a as Record<string, unknown>)[k]; return typeof v === 'string' && v.trim() !== ''; };
  if (tool === 'update_page') return ['id', 'change_description'].filter((k) => !has(k));
  if (tool === 'publish_page') return [...(has('title') ? [] : ['title']), ...(has('subject') || has('tiffin') || has('take_of') ? [] : ['subject (or tiffin, by its id)'])];
  return [];
}
/** The same of who paid, for a Featured account: asked of its agent now, since the file may be a person's to put there and they could not answer it. */
export async function whoPaidLacks(env: McpEnv, person: string, then: unknown): Promise<string[]> {
  const { tool, arguments: a } = (then ?? {}) as { tool?: unknown; arguments?: { id?: unknown; provenance?: unknown } };
  if (!a || typeof a !== 'object' || (tool !== 'publish_page' && tool !== 'update_page') || !(await isFeatured(env.DB!, person))) return [];
  const t = termsOf(a.provenance === undefined ? {} : { provenance: a.provenance }), kept = tool === 'update_page' ? (await shownTerms(env.DB!, String(a.id ?? ''))).provenance : null;
  return !('error' in t) && saysWhoPaid(saidOver(kept, t.provenance)) ? [] : ['provenance: who paid for it (sponsor, or unpaid true where nobody did), as the person tells you'];
}
/** The argument that names a page, of every tool that acts on one page. */
const PAGE_ARG: Record<string, string> = {
  update_page: 'id', set_page_data: 'id', list_page_versions: 'id', get_page_version: 'id', revert_page: 'id', get_page_source: 'id',
  delete_page: 'id', restore_page: 'id', page_status: 'id', notice_page: 'id', comment_page: 'id', read_comments: 'id', open_page: 'page', page_action: 'page',
};
/** A tool's arguments as this place reads them: a page made in the other place (src/page/place.ts) is named as nothing, so each tool answers as it does for an id that never was. */
export async function inPlace(env: McpEnv, name: string, args: Record<string, unknown>): Promise<Record<string, unknown>> {
  const arg = own(PAGE_ARG, name);
  return arg && await elsewhere(env.DB!, args[arg], placeOf(env)) ? { ...args, [arg]: '' } : args;
}
/** The scopes a tool needs, any one of them (A2); a tool not here only reads and needs none. */
export const NEED: Record<string, Scope[]> = {
  publish_page: ['pages:create'], copy_template: ['pages:create'], keep_track: ['pages:create'],
  preview_page: ['pages:create', 'pages:edit'], start_page_upload: ['pages:create', 'pages:edit'], append_page_chunk: ['pages:create', 'pages:edit'],
  update_page: ['pages:edit'], set_page_data: ['pages:edit'], revert_page: ['pages:edit'], page_action: ['pages:edit'], align: ['pages:edit'], group_tiffins: ['pages:edit'],
  delete_page: ['pages:trash'], restore_page: ['pages:trash'],
  list_datasets: ['datasets'], get_dataset: ['datasets'], create_dataset: ['datasets'], write_dataset_rows: ['datasets'], delete_dataset: ['datasets'],
  comment_page: ['comments'],
  take_ask: ['pages:create', 'pages:edit'], notice_page: ['pages:create', 'pages:edit'],
};
export const DOES: Record<Scope, string> = { 'pages:create': 'put up pages', 'pages:edit': 'change pages', 'pages:trash': 'move pages to the Trash', datasets: 'keep data for pages', journal: 'read or draft the journal', comments: 'comment under their name' };
/**
 * A page's id where a tiffin's is asked for (owner 2026-12-22). ChatGPT keeps the tool list it read as it connected until
 * its person presses Refresh, and can send no tool and no argument that list lacks. tiffin has been a plain string of
 * tiffin_pages and publish_page since 2026-12-13, so what a later tool does with a page is reached through it: tiffin_pages
 * reads the page as get_page_source does, and publish_page puts up a take of it (bundle.ts). A read stays behind a tool
 * marked as reading and a write behind one marked as writing, so the app asks its person as it should.
 * "pg_1", "pg_1@3" (that version of it), "pg_1 40000" (from there on), "pg_1 app.js", "pg_1 app.js 40000", "pg_1 data".
 */
export function pageAsked(v: unknown): { id: string; file?: string; offset: number } | null {
  const [, id, file, offset] = /^\s*(pg_[a-z0-9]+(?:@\d{1,9})?)(?:\s+(\S.*?))??(?:\s+(\d+))?\s*$/i.exec(typeof v === 'string' ? v : '') ?? [];
  return id ? { id, ...(file ? { file } : {}), offset: Number(offset ?? 0) } : null;
}
/**
 * And update_page (owner 2026-12-22: a new score for 40 works, each on its own link): publish_page with "pg_1 update: what
 * changed" as tiffin is that call. Read before the scopes are, so it needs what update_page needs; null for any other call.
 */
export function updateAsked(name: unknown, args: Record<string, unknown>, app: string): Record<string, unknown> | null {
  const [, id, what] = name === 'publish_page' && typeof args.tiffin === 'string' ? /^\s*(pg_[a-z0-9]+)\s+update(?![\w-])[\s:,.–—-]*(.*)$/is.exec(args.tiffin) ?? [] : [];
  if (!id) return null;
  const { tiffin: _t, subject: _s, take_of: _o, made_from: _m, lounge: _l, ...rest } = args;
  return { ...rest, id, change_description: what?.trim() || `Changed from ${app}` };
}
