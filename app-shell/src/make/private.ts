import type { Fault } from '../track/character.js';
import { secretIn } from './hygiene.js';

/*
 * What a page's data must not carry (owner 2026-12-24): a secret key, a Korean resident registration number, a card
 * number. Data is what a page is given and keeps (publish, update, set_page_data, a dataset's rows) and its data files
 * (.json .csv .txt .md .xml). The html and the code are not read for numbers: a page may show a sample one. The value is
 * never said back, only where it sits. Rules over the values, no model. What refuses is written in POLICY_CHANGELOG.md.
 */

export const DATA_FILES = /\.(?:json|csv|txt|md|xml)$/i;

const dated = (yy: string, mm: string, dd: string): boolean => Number(dd) <= new Date(2000 + Number(yy), Number(mm), 0).getDate();
/** Numbers issued since October 2020 keep no check digit, so the hyphenated shape and a real date are enough. */
const RRN = /(?<![\d-])(\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])-[1-8]\d{6}(?![\d-])/g;
/** With no hyphen it is thirteen digits, as a time in milliseconds is: the check digit, and words that say what it is. */
const BARE_RRN = /(?<![\d.])(\d\d)(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])[1-8]\d{6}(?![\d.])/g;
const RRN_WORDS = /주민|resident|\brrn\b|jumin/i;
const checkDigit = (n: string): boolean => (11 - ([2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4, 5].reduce((sum, w, i) => sum + w * Number(n[i]), 0) % 11)) % 10 === Number(n[12]);

/** Written whole, or in the groups a card prints; never a part of a longer number or a decimal. */
const CARD = /(?<![\d.-])(?:\d{4}([ -])\d{4}\1\d{4}\1\d{1,7}|\d{4}([ -])\d{6}\2\d{4,5}|\d{13,19})(?![\d-]|\.\d)/g;
/** The issuers' prefixes and lengths. */
const ISSUED = /^(?:4(?:\d{12}|\d{15}|\d{18})|5[1-5]\d{14}|2(?:22[1-9]|2[3-9]\d|[3-6]\d\d|7[01]\d|720)\d{12}|3[47]\d{13}|3(?:0[0-5]|[68]\d)\d{11}|35\d{14}|6(?:011|5\d\d)\d{12}|62\d{14,17})$/;
function luhn(n: string): boolean {
  let sum = 0;
  for (let i = 0; i < n.length; i++) {
    let d = Number(n[n.length - 1 - i]);
    if (i % 2 && (d *= 2) > 9) d -= 9;
    sum += d;
  }
  return sum % 10 === 0;
}

/** What one string holds, `name` being the key it sits under. */
export function privateKind(text: string, name = ''): string | null {
  const secret = secretIn(text) ?? (/^[A-Z][A-Z0-9_]*$/.test(name) ? secretIn(`${name}=${text}`) : null);
  if (secret) return secret;
  for (const m of text.matchAll(RRN)) if (dated(m[1]!, m[2]!, m[3]!)) return 'a resident registration number';
  for (const m of text.matchAll(BARE_RRN)) if ((RRN_WORDS.test(name) || RRN_WORDS.test(text)) && dated(m[1]!, m[2]!, m[3]!) && checkDigit(m[0])) return 'a resident registration number';
  for (const m of text.matchAll(CARD)) {
    const n = m[0].replace(/[ -]/g, '');
    if (ISSUED.test(n) && luhn(n) && !/^(\d)\1+$/.test(n)) return 'a card number';
  }
  return null;
}

/** Every string, key and whole number of a value, with where it sits. A key that is itself private is not repeated. */
export function walk(value: unknown, see: (text: string, name: string, at: string) => void, at = 'data', name = '', depth = 0): void {
  if (depth > 40) return;
  if (typeof value === 'string') see(value, name, at);
  else if (typeof value === 'number') { if (Number.isInteger(value)) see(String(value), name, at); }
  else if (Array.isArray(value)) value.forEach((v, i) => walk(v, see, `${at}[${i}]`, name, depth + 1));
  else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v], i) => {
    see(k, '', `${at} key ${i + 1}`);
    walk(v, see, privateKind(k) ? `${at} key ${i + 1}` : `${at}.${k.slice(0, 40)}`, k, depth + 1);
  });
}

const fault = (at: string, kind: string): Fault => ({ code: kind.startsWith('a resident') || kind === 'a card number' ? 'PERSONAL' : 'SECRET', at, says: `${at} holds ${kind}; anyone with the page's link would read it, so take it out and send it again` });

/** What refuses in a value. `held` is data the page already had: a refill on the clock is not stopped by what was there. */
export function privateFaults(value: unknown, held?: unknown): Fault[] {
  const had = new Set<string>(), out: Fault[] = [];
  if (held !== undefined) walk(held, (t) => had.add(t));
  walk(value, (text, name, at) => {
    if (out.length >= 6 || had.has(text)) return;
    const kind = privateKind(text, name);
    if (kind) out.push(fault(at, kind));
  });
  return out;
}

/** The same over one data file: JSON by its values, anything else line by line. */
export function fileFaults(file: string, text: string): Fault[] {
  if (/\.json$/i.test(file)) {
    try { return privateFaults(JSON.parse(text)).map((f) => ({ ...f, at: `${file} ${f.at}`, says: `${file}: ${f.says}` })); } catch { /* read as text */ }
  }
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const kind = privateKind(lines[i]!);
    if (kind) return [fault(`${file}:${i + 1}`, kind)];
  }
  return [];
}
