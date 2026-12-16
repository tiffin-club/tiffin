import { parse } from 'acorn';
import type { Fault } from '../track/character.js';

/*
 * A page's own scripts, read before the page is played (staging 2026-12-16: of three 3D pages kept as made, one died
 * on a TypeError in its first frame and one never ran, a ternary missing two brackets; both showed as done, as blank
 * screens). Two things a machine can say with no model:
 *
 * - Whether each inline script parses at all, read in the Worker itself (acorn, no eval). A module that does not parse
 *   runs nothing, so the page is held at the gate with the line it breaks on, on every path (src/make/inspect.ts).
 * - Where an error the page throws as it plays was thrown: each inline script is named for the line of the page it
 *   starts on (`//# sourceURL=tiffin-L<line>.js`), so a stack names the page's own line, and the fixer is told that
 *   line and what it reads rather than "the page throws".
 */

/** The script types a browser runs as JavaScript; anything else (json, an import map, a shader) is data. */
const JS = /^(?:|text\/javascript|application\/javascript|module|text\/ecmascript|application\/ecmascript)$/i;
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi;

interface Inline { module: boolean; body: string; start: number; line: number }

/** The page's inline scripts that run as JavaScript: their text, where it starts, and the page line it starts on. */
export function inlineScripts(html: string): Inline[] {
  const out: Inline[] = [];
  for (const m of html.matchAll(SCRIPT)) {
    const attrs = m[1] ?? '', body = m[2] ?? '';
    if (/\bsrc\s*=/i.test(attrs)) continue;
    const type = (/\btype\s*=\s*["']?([^"'\s>]*)/i.exec(attrs)?.[1] ?? '').trim();
    if (!JS.test(type)) continue;
    const start = m.index! + m[0].indexOf('>') + 1;
    out.push({ module: /^module$/i.test(type), body, start, line: lineAt(html, start) });
  }
  return out;
}

/** The 1-based line of the page a character is on. */
export const lineAt = (html: string, at: number): number => html.slice(0, at).split('\n').length;

/** What a line of the page reads, cut short enough to quote: around the column where one is known (a long line). */
export function lineText(html: string, line: number, col = 0): string {
  const all = html.split('\n')[line - 1] ?? '';
  if (all.trim().length <= 200) return all.trim();
  const from = Math.max(0, col - 120);
  return (from ? '…' : '') + all.slice(from, from + 200).trim() + (from + 200 < all.length ? '…' : '');
}

/** Each inline script that does not parse, as the fixer mends it: its page line and column, and what that line reads. */
export function scriptFaults(html: string): Fault[] {
  const out: Fault[] = [];
  for (const s of inlineScripts(html)) {
    try {
      parse(s.body, { ecmaVersion: 'latest', sourceType: s.module ? 'module' : 'script', allowHashBang: true, allowReturnOutsideFunction: false });
    } catch (e) {
      const loc = (e as { loc?: { line: number; column: number } }).loc;
      const line = s.line + (loc ? loc.line - 1 : 0), col = loc ? loc.column + 1 : 0;
      const why = String((e as Error).message ?? e).replace(/\s*\(\d+:\d+\)\s*$/, '');
      out.push({ code: 'SCRIPT', at: `line ${line}`, says: `a ${s.module ? 'module ' : ''}script does not parse, so none of it runs: SyntaxError: ${why} at line ${line}${col ? `, column ${col}` : ''}; line ${line} reads: ${JSON.stringify(lineText(html, line, col))}. Fix that line (a missing bracket or comma is the usual cause) and change nothing else` });
    }
    if (out.length >= 3) break;
  }
  return out;
}

/** The page with each inline script named for the page line it starts on, so a stack thrown in it names the page's line. */
export function namedScripts(html: string): string {
  let shift = 0, h = html;
  for (const s of inlineScripts(html)) {
    const end = s.start + s.body.length + shift, tag = `\n//# sourceURL=tiffin-L${s.line}.js\n`;
    h = h.slice(0, end) + tag + h.slice(end);
    shift += tag.length;
  }
  return h;
}

/** Where a stack from a named script was thrown, on the page: its line and column, and the function it was in. */
export function placeOf(stack: string): { line: number; col: number; fn: string | null } | null {
  for (const row of stack.split('\n')) {
    const m = /tiffin-L(\d+)\.js:(\d+)(?::(\d+))?/.exec(row);
    if (!m) continue;
    const fn = /^\s*at\s+(?:async\s+)?([\w$.<>]+)\s+\(/.exec(row)?.[1] ?? null;
    return { line: Number(m[1]) + Number(m[2]) - 1, col: Number(m[3] ?? 0), fn: fn && fn !== '<anonymous>' ? fn : null };
  }
  return null;
}

/** An error the page threw, said with where on the page and what that line reads, for the fixer. */
export function located(html: string, message: string, stack: string): string {
  const at = placeOf(stack);
  if (!at) return message;
  return `${message} at line ${at.line}${at.col ? `, column ${at.col}` : ''}${at.fn ? ` in ${at.fn}` : ''}; line ${at.line} reads: ${JSON.stringify(lineText(html, at.line, at.col))}`;
}

/**
 * The addresses a page's inline scripts import from (import or export ... from, and import()): a page that waits on a
 * site it may not reach when it plays (spec G1, 2026-12-16: three 3D pages imported from esm.sh). Five at most.
 */
export function externalImports(html: string): string[] {
  const out: string[] = [];
  for (const s of inlineScripts(html)) {
    for (const m of s.body.matchAll(/\b(?:import|export)\b[\s\S]{0,200}?\bfrom\s*["'](https?:\/\/[^"'\s]+)["']/g)) out.push(m[1]!);
    for (const m of s.body.matchAll(/\bimport\s*\(\s*["'](https?:\/\/[^"'\s]+)["']\s*\)/g)) out.push(m[1]!);
  }
  return [...new Set(out)].slice(0, 5);
}
