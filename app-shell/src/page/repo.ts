/*
 * Where the code a page is built from is kept (owner 2026-12-27): its repository on GitHub, as its maker or their agent says
 * it. Its Details link there, and the AI of whoever goes on from the page is told of it. tiffin asks GitHub nothing of it: whether
 * the repository is open, and what its licence allows, stand there. An address in the open source a page stands on is asked for (listed.ts).
 * Pure, for the web app reads it too.
 */
const AT = /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/|git@github\.com:)([a-z\d][a-z\d-]{0,38})\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i;

/** The repository's own address, however it was pasted, or null: github.com alone, and nothing beside it that could be a key. */
export function repoOf(v: unknown): string | null {
  const m = typeof v === 'string' && v.length <= 500 ? AT.exec(v.trim()) : null;
  return m && m[2]!.length <= 100 && !/^\.+(git)?$/i.test(m[2]!) ? `https://github.com/${m[1]}/${m[2]}` : null;
}
/** Its name as GitHub says it: owner/name. */
export const repoName = (repo: string): string => repo.slice('https://github.com/'.length);
