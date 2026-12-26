import { DATA_FILES, walk } from './private.js';

/*
 * Phone numbers and email addresses (owner 2026-12-24): told to whoever uploads, never refused, and kept nowhere else.
 * Read in the html's words, the data and the data files; code is not read (a library names its authors). The place is
 * said, never the number or the address.
 */

/* Starting only where the run of letters starts, so a long run is read once. */
const EMAIL = /(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@(?!example\.)[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.(?!(?:png|jpe?g|gif|webp|svg|avif)\b)[A-Za-z]{2,}/;
/** A Korean mobile with or without hyphens; a Korean landline, a +country number or a North American one in its groups. */
const PHONE = /(?<![\d.-])(?:01[016789][- ]?\d{3,4}[- ]?\d{4}|0\d{1,2}-\d{3,4}-\d{4}|\+\d{1,3}(?:[- .]?\(?\d\)?){7,12}|(?:\(\d{3}\) ?|\d{3}[-.])\d{3}[-.]\d{4})(?![\d-]|\.\d)/;

export const contactKinds = (text: string): string[] => [...(PHONE.test(text) ? ['a phone number'] : []), ...(EMAIL.test(text) ? ['an email address'] : [])];

export function contactNotice(html: string, data?: unknown, files: readonly { name: string; bytes: Uint8Array }[] = []): string | null {
  const found = new Map<string, string>();
  const see = (text: string, at: string): void => { for (const k of contactKinds(text)) if (!found.has(k)) found.set(k, at); };
  see(html.replace(/<(script|style)\b(?![^>]*json)[\s\S]*?<\/\1>/gi, ' ').replace(/data:[^"'\s)]+/g, ''), 'the html');
  if (data !== undefined) walk(data, (t, _n, at) => see(t, at));
  for (const f of files) if (DATA_FILES.test(f.name)) see(new TextDecoder().decode(f.bytes), f.name);
  if (!found.size) return null;
  return `This page holds ${[...found].map(([k, at]) => `${k} (in ${at})`).join(' and ')}, which anyone who plays it can read. It was kept as sent; if it should not be there, take it out and send the page again.`;
}
