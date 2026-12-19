import type { Fault } from '../track/character.js';

/*
 * Stage S3 of the upload check (docs/UPLOAD_CHECK.md): a page built to take someone's sign-in or card. Rules over the
 * text, milliseconds, no model and no network; it runs after S1 hygiene and before the look in C-Side.
 *
 * A page plays sandboxed: it submits no form and reaches no server. But it can still teach a person to type a password
 * into a look-alike screen, and what is typed can leave through the bridge (tiffin.action) to the uploader. So a field
 * that takes a password or a card refuses the upload only beside one of two signs:
 *   - a lure: the words a fake sign-in or billing screen uses to rush a person (verify your account, your account is
 *     locked, re-enter your password, update your payment details);
 *   - a send: a script that reads what was typed and passes it on (the bridge, postMessage, a beacon, a request).
 * A login or checkout screen drawn as a design, with neither sign, passes: mockups and UI kits are ordinary uploads.
 * A refusal names the sign and how to appeal. A change to what refuses is written in POLICY_CHANGELOG.md.
 */

/** A field that takes a password. */
const PASSWORD_FIELD = /<input\b[^>]*\btype\s*=\s*["']?password\b|\bautocomplete\s*=\s*["']?(?:current|new)-password\b|\.type\s*=\s*["']password["']|type\s*:\s*["']password["']/i;
/** A field that takes a card: its number or its security code, by the browser's own names or the words beside it. */
const CARD_FIELD = /\bautocomplete\s*=\s*["']?cc-(?:number|csc)\b|<input\b[^>]*\b(?:name|id|placeholder|aria-label)\s*=\s*["'][^"']*(?:card[\s_-]?(?:number|no\b)|cardnumber|\bcvv|\bcvc|\bcsc\b|security[\s_-]?code)[^"']*["']/i;

/** The words a fake sign-in or billing screen uses to rush a person. */
const LURES: readonly RegExp[] = [
  /\bverify\s+your\s+(?:account|identity|login|password|payment)\b/i,
  /\byour\s+account\s+(?:has\s+been\s+|was\s+|is\s+|will\s+be\s+)?(?:suspended|locked|disabled|limited|restricted|deactivated|on\s+hold)\b/i,
  /\bconfirm\s+your\s+(?:identity|password|account|billing|card)\b/i,
  /\bre-?\s?enter\s+your\s+(?:password|card|credentials)\b/i,
  /\bunusual\s+(?:sign[\s-]?in|login|log[\s-]?in)\s+activity\b/i,
  /\byour\s+(?:session|password)\s+has\s+expired\b/i,
  /\bupdate\s+your\s+(?:payment|billing|card)\s+(?:details|information|info|method)\b/i,
];
/** A script that reads what was typed and passes it on. */
const READS = /\.value\b|new\s+FormData\b|\.elements\b/;
const SENDS = /\btiffin\s*\.\s*action\s*\(|\bpostMessage\s*\(|\bsendBeacon\s*\(|\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\s*\(|\bnew\s+Image\s*\(/;

/** Scripts written in the page, and the text of its script files. */
const scriptsOf = (html: string): string => [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');

/** How a refusal is challenged: sent with the reason, every time. */
export const APPEAL = 'if this is wrong, send the page again with appeal set to one line on what the page is for, and a person looks at it before it goes up';

/** S3 over the html and its script files: what refuses (at most one fault, the strongest sign). */
export function purpose(html: string, scripts: readonly string[] = []): Fault[] {
  const code = [scriptsOf(html), ...scripts].join('\n');
  const all = html + '\n' + scripts.join('\n');
  const field = PASSWORD_FIELD.test(all) ? 'a password' : CARD_FIELD.test(all) ? 'a card number or security code' : null;
  if (!field) return [];
  const lure = LURES.map((re) => re.exec(all)).find((m) => m);
  if (lure) return [{ code: 'PHISHING', at: 'the html', says: `the page asks for ${field} beside the words "${lure[0]}", as a fake sign-in or billing screen does; tiffin does not keep pages that ask a person for ${field} this way; ${APPEAL}` }];
  if (READS.test(code) && SENDS.test(code)) return [{ code: 'PHISHING', at: 'the html', says: `the page asks for ${field} and a script passes what was typed on; a page on tiffin never takes what a person types there, so draw the field without reading it, or take it out; ${APPEAL}` }];
  return [];
}
