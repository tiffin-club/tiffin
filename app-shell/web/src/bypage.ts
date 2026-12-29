import { tongueOf, type Tongue } from '../../src/tongue/which.js';

/*
 * A browser's own translation of a page (CONTEXT.md Translation): Chrome's, and what works as it does. It reads the app's
 * page and not the frame a work plays in there, and it reads all of it as the one tongue <html lang> names once the page is
 * parsed (src/tongue/shown.ts). So a work's lines in that tongue stand here too, out of sight and outside React's root, and
 * what the browser writes over them is read back (translator.ts). What comes out of a frame is anyone's: it is put here as
 * text and as the marks of a sentence alone, and what is read back goes to that work as data.
 */
/** The tongue the browser takes this page to be in: read as the app starts, before a translation changes it. */
export const pageTongue: Tongue | null = typeof document === 'undefined' ? null : tongueOf(document.documentElement?.lang ?? '');

/** The most lines that stand here; the oldest go first. */
const MOST = 3000;
const rows = new Map<string, HTMLElement>(), lines = new Map<Node, string>(), said = new Map<string, string>(), hears = new Set<(on: boolean) => void>(), touched = new Set<Node>();
let box: HTMLElement | null = null, settling: ReturnType<typeof setTimeout> | 0 = 0;

/** A line as it stands in its row: its text, and what is marked in it. */
const read = (n: Node): string => [...n.childNodes].map((c) => (c.nodeType === 3 ? (c as Text).data : c.nodeName === 'B' ? `<b>${read(c)}</b>` : read(c))).join('');
function settle(): void {
  settling = 0;
  for (const row of touched) {
    const line = lines.get(row), now = line === undefined ? '' : read(row).trim();
    if (line === undefined) continue;
    // Chrome wraps what it has read, also where it says the same.
    if (now && (now !== line || (row as HTMLElement).querySelector('font'))) said.set(line, now); else said.delete(line);
  }
  touched.clear();
  for (const f of hears) f(said.size > 0);
}
function open(): HTMLElement {
  if (box) return box;
  box = document.createElement('div');
  box.lang = pageTongue ?? ''; box.ariaHidden = 'true'; box.translate = true; box.dataset.lines = '';
  box.style.cssText = 'position:fixed;inset:0;z-index:-1;overflow:hidden;contain:strict;opacity:0;pointer-events:none;user-select:none;-webkit-user-select:none;font-size:10px';
  new MutationObserver((ms) => {
    for (const m of ms) { let n: Node | null = m.target; while (n && n.parentNode !== box) n = n.parentNode; if (n) touched.add(n); }
    if (touched.size && !settling) settling = setTimeout(settle, 120);
  }).observe(box, { subtree: true, childList: true, characterData: true });
  document.body.append(box);
  return box;
}

/** Puts lines where the browser reads them, each once. */
export function ask(asked: readonly string[]): void {
  for (const line of asked) {
    if (rows.has(line)) continue;
    const row = document.createElement('p');
    let into: HTMLElement = row;
    for (const piece of line.split(/(<\/?b>)/)) if (piece === '<b>') row.append(into = document.createElement('b')); else if (piece === '</b>') into = row; else if (piece) into.append(piece);
    rows.set(line, row); lines.set(row, line);
    open().append(row);
    if (rows.size > MOST) { const [old, gone] = rows.entries().next().value!; rows.delete(old); lines.delete(gone); said.delete(old); gone.remove(); }
  }
}
/** What the browser wrote over a line; none until it has, or once the person has it show the original. */
export const saysOf = (line: string): string | undefined => said.get(line);
/** Takes every line away again. */
export function forget(): void { rows.clear(); lines.clear(); said.clear(); box?.replaceChildren(); }
/** Whether the browser has the page translated now. */
export const pageOn = (): boolean => said.size > 0;
/** Called each time the browser has written over lines, or has put them back. */
export const onPage = (f: (on: boolean) => void): (() => void) => { hears.add(f); return () => { hears.delete(f); }; };
