import type { Fault } from '../track/character.js';
import { DATA_FILES, fileFaults } from './private.js';

/*
 * Stage S1 of the upload check (docs/UPLOAD_CHECK.md, least cost): what a page carries that anyone with its link would read,
 * found in the text in milliseconds, before any file is fetched or the page is played. A secret (a private key block, an
 * access token in the shape a service issues it, a .env line that sets one) refuses the upload, named by its file and
 * line and never repeated back. A machine's own path (a home folder, a file address) is told, never refused.
 * Rules over the text, no model and no network. A change to what refuses is written in POLICY_CHANGELOG.md.
 */

/** Each secret kind, by the shape it is issued in; long enough that ordinary words and ids do not match. */
const SECRETS: readonly { kind: string; re: RegExp }[] = [
  { kind: 'a private key', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY(?: BLOCK)?-----/ },
  { kind: 'a cloud access key', re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { kind: 'a code host token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/ },
  { kind: 'a chat workspace token', re: /\bxox[abprs]-[A-Za-z0-9-]{20,}/ },
  { kind: 'a live payment key', re: /\b[rs]k_live_[A-Za-z0-9]{20,}/ },
  { kind: 'a model API key', re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}/ },
  { kind: 'a maps or cloud API key', re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  // A .env line: NAME=value at the start of a line, the name saying it holds a secret, the value long and unquoted or quoted.
  { kind: 'a secret set in an .env line', re: /^[ \t]*(?:export[ \t]+)?[A-Z][A-Z0-9_]*(?:SECRET|TOKEN|API_?KEY|PASSWORD|PRIVATE_KEY)[A-Z0-9_]*=["']?[^\s"'<>]{12,}/m },
];

/** The kind of secret a text holds, or null. */
export const secretIn = (text: string): string | null => SECRETS.find((s) => s.re.test(text))?.kind ?? null;

/** A machine's own path in the text: told, so the uploader can take it out; it refuses nothing. */
const PATHS = /(?:file:\/\/\/[^\s"'<>)]+|\/Users\/[A-Za-z0-9._-]+\/|\/home\/(?!user\/)[A-Za-z0-9._-]+\/|[A-Z]:\\Users\\[A-Za-z0-9._-]+\\)/;

/** The line a match starts on, counted from 1. */
const lineOf = (text: string, at: number): number => text.slice(0, at).split('\n').length;

/** What one text holds: each secret kind refuses (once a kind), a path is told (once). */
export function hygieneOf(name: string, text: string): { refuse: Fault[]; tell: string[] } {
  const refuse: Fault[] = [], tell: string[] = [];
  for (const s of SECRETS) {
    const m = s.re.exec(text);
    if (m) refuse.push({ code: 'SECRET', at: `${name}:${lineOf(text, m.index)}`, says: `${name} line ${lineOf(text, m.index)} holds ${s.kind}; anyone with the page's link would read it, so take it out (and replace it where it was used) and send the page again` });
  }
  const p = PATHS.exec(text);
  if (p) tell.push(`${name} line ${lineOf(text, p.index)} names a path on the machine it was made on; a page plays from its own files, so take the path out`);
  return { refuse, tell };
}

/** The text files of an upload a person could read: scripts, styles, data and drawings; pictures, media and fonts are not read. */
export const TEXT_KINDS = /\.(?:m?js|css|json|svg|gltf|txt|md|csv|xml)$/i;
/** A text file that is one block of base64 (a model or a volume carried as .txt): data, not words, so not read for a secret's shape. */
const BLOB = /^[A-Za-z0-9+/=\r\n]{4096}/;

/** S1 over the html and every text file given: what refuses, and what is told. */
export function hygiene(html: string, files: readonly { name: string; bytes?: Uint8Array; text?: string }[] = []): { refuse: Fault[]; tell: string[] } {
  const read = files.filter((f) => TEXT_KINDS.test(f.name)).map((f) => ({ name: f.name, text: f.text ?? new TextDecoder().decode(f.bytes ?? new Uint8Array()) }))
    .filter((f) => !/\.(?:txt|csv)$/i.test(f.name) || !BLOB.test(f.text));
  const all = [hygieneOf('the html', html), ...read.map((f) => hygieneOf(f.name, f.text))];
  // A data file is also read for the numbers no data may carry (private.ts); a secret already named there is not named twice.
  const refuse = all.flatMap((a) => a.refuse);
  const data = read.filter((f) => DATA_FILES.test(f.name)).flatMap((f) => fileFaults(f.name, f.text)).filter((d) => !refuse.some((r) => d.code === 'SECRET' && d.at.startsWith(r.at.split(':')[0]!)));
  return { refuse: [...refuse, ...data].slice(0, 6), tell: all.flatMap((a) => a.tell).slice(0, 3) };
}
