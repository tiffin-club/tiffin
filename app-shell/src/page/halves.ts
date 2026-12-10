/*
 * A page made in two halves (owner 12-10: the back is what matters, it is where the person touches and where the content
 * is; the front only shows what the back holds and how to use it). The back is built first, as the whole document with
 * the front left as an empty section (STUB). The front is built second, from the work order and the finished back, and
 * comes back as a fragment: its section, its styles, its scripts. The server splices it in. The back is never written
 * twice, so the front cannot change it.
 */

const FRONT_OPEN = /<section\b[^>]*class=["'][^"']*\bface\b[^"']*\bfront\b[^"']*["'][^>]*>/i;
const BACK_FACE = /class=["'][^"']*\bface\b[^"']*\bback\b/i;
/** What the back's build leaves of the front: the empty face, once. */
export const STUB = '<section class="face front"></section>';
const STUB_AT = new RegExp(FRONT_OPEN.source + '\\s*</section>', 'gi');

/** The document whole in a model's answer, or null. */
function documentIn(answer: string): string | null {
  const start = answer.search(/<!doctype html|<html[\s>]/i), end = answer.toLowerCase().lastIndexOf('</html>');
  return start < 0 || end < start ? null : answer.slice(start, end + 7);
}

/** The back's document: whole, with a back face and the front's empty face once; null otherwise. */
export function backIn(answer: string): string | null {
  const html = documentIn(answer);
  return html && BACK_FACE.test(html) && (html.match(STUB_AT) ?? []).length === 1 ? html : null;
}

/** The end of the section that opens at `from`, counting sections inside it; -1 where it does not close. */
function sectionEnd(s: string, from: number): number {
  const tag = /<(\/?)section\b/gi;
  tag.lastIndex = from;
  for (let depth = 0, m = tag.exec(s); m; m = tag.exec(s)) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return s.indexOf('>', m.index) + 1;
  }
  return -1;
}

export interface Front { section: string; styles: string[]; scripts: string[] }

/** The front in a model's answer: its section, its styles and its scripts, wherever it put them; null where it has no section or no time. */
export function frontIn(answer: string): Front | null {
  const open = FRONT_OPEN.exec(answer);
  if (!open) return null;
  const end = sectionEnd(answer, open.index);
  if (end < 0) return null;
  const section = answer.slice(open.index, end), rest = answer.slice(0, open.index) + answer.slice(end);
  const styles = rest.match(/<style\b[\s\S]*?<\/style>/gi) ?? [];
  const scripts = [...(rest.match(/<script\b[\s\S]*?<\/script>/gi) ?? []), ...(section.match(/<script\b[\s\S]*?<\/script>/gi) ?? [])];
  return /tiffinTime/.test(scripts.join('')) ? { section: section.replace(/<script\b[\s\S]*?<\/script>/gi, ''), styles, scripts } : null;
}

/** Selectors in a stylesheet that do not hold `.front`: a front's rules reach only the front. */
function unscoped(css: string): string[] {
  const out: string[] = [];
  const walk = (s: string): void => {
    for (let i = 0; i < s.length;) {
      const open = s.indexOf('{', i);
      if (open < 0) return;
      let depth = 1, j = open + 1;
      for (; j < s.length && depth; j++) depth += s[j] === '{' ? 1 : s[j] === '}' ? -1 : 0;
      const head = s.slice(i, open).trim(), body = s.slice(open + 1, j - 1);
      if (head.startsWith('@')) { if (/^@(media|supports|layer)\b/i.test(head)) walk(body); }
      else for (const sel of head.split(',').map((x) => x.trim()).filter(Boolean)) if (!/\.front\b/.test(sel)) out.push(sel);
      i = j;
    }
  };
  walk(css.replace(/\/\*[\s\S]*?\*\//g, ''));
  return out;
}

/** What a front does that would reach the back: each is something a machine can see. Empty when it stays on its side. */
export function reaches(front: Front): string[] {
  const out: string[] = [];
  for (const sel of front.styles.flatMap((s) => unscoped(s.replace(/^<style[^>]*>|<\/style>$/gi, ''))).slice(0, 3)) out.push(`the CSS rule "${sel.slice(0, 60)}" holds .front: every selector in the front's <style> does`);
  for (const sc of front.scripts) {
    const open = sc.match(/^<script\b([^>]*)>/i)?.[1] ?? '', body = sc.replace(/^<script\b[^>]*>|<\/script>$/gi, '').trim();
    if (/type=["']?(module|application\/(ld\+)?json|importmap)/i.test(open) || (/\bsrc=/i.test(open) && !body)) continue;
    if (!/^[;!]?\s*\(/.test(body)) out.push('each script of the front is one immediately called function, (function () { ... })(), so it leaves nothing on the page');
  }
  return [...new Set(out)];
}

/** The page: the back's document with the front's section in place of the stub, its styles last in the head, its scripts last in the body. */
export function splice(back: string, front: Front): string {
  const at = back.search(STUB_AT);
  let html = back.replace(STUB_AT, () => front.section);
  if (at < 0) return html;
  const head = html.search(/<\/head>/i), low = html.toLowerCase(), body = low.lastIndexOf('</body>') >= 0 ? low.lastIndexOf('</body>') : low.lastIndexOf('</html>');
  if (body >= 0) html = html.slice(0, body) + front.scripts.join('\n') + '\n' + html.slice(body);
  if (head >= 0) html = html.slice(0, head) + front.styles.join('\n') + '\n' + html.slice(head);
  return html;
}
