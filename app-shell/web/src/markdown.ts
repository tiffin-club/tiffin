/**
 * The agent's words as a chat bubble shows them: the little markdown a model writes into a talk (bold, italic, code,
 * lists, headings, quotes, a fence), parsed to a tree and never to html, so nothing a model writes can become markup.
 * A link is shown as its words, or as its site when it is a bare address, and opens outside the app. Only https is a
 * link, and never one with a name or password in it; anything else stays the characters it is. What an own-model answer
 * may name is decided on the server (safety/outside.ts) before it gets here.
 * Marks that never close (a reply still being written) stay as the characters they are.
 */
export type Inline = string | { t: 'b' | 'i' | 's'; c: Inline[] } | { t: 'code'; text: string } | { t: 'a'; href: string; c: Inline[] } | { t: 'br' };
export type Block =
  | { t: 'p' | 'h' | 'quote'; c: Inline[] }
  | { t: 'ul' | 'ol'; items: Inline[][] }
  | { t: 'pre'; text: string };

const word = /[\p{L}\p{N}]/u;
const URL_BODY = String.raw`https:\/\/(?:[^\s()<>]|\([^\s()<>]*\))+`;

/** An address worth a link: https, a host, no name or password. */
const safe = (u: string): string | null => {
  try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.includes('.') && !x.username && !x.password ? x.href : null; } catch { return null; }
};
/** An address as short as it can be said: its site, and an ellipsis where a path was cut. */
export const shortUrl = (u: string): string => {
  try { const x = new URL(u); return x.hostname.replace(/^www\./, '') + (x.pathname.length > 1 || x.search ? '/…' : ''); } catch { return u; }
};

export function inline(s: string): Inline[] {
  const out: Inline[] = [];
  let buf = '';
  const flush = (): void => { if (buf) { out.push(buf); buf = ''; } };
  const wrap = (t: 'b' | 'i' | 's', inner: string): void => { flush(); out.push({ t, c: inline(inner) }); };
  let i = 0;
  while (i < s.length) {
    const rest = s.slice(i), prev = i ? s[i - 1]! : '';
    let m: RegExpMatchArray | null;
    if ((m = rest.match(/^\\([\\`*_~[\]()#>-])/))) { buf += m[1]; i += m[0].length; }
    else if ((m = rest.match(/^`([^`\n]+)`/))) { flush(); out.push({ t: 'code', text: m[1]! }); i += m[0].length; }
    else if ((m = rest.match(/^\*\*(?!\s)([\s\S]*?\S)\*\*/))) { wrap('b', m[1]!); i += m[0].length; }
    else if (!word.test(prev) && (m = rest.match(/^__(?!\s)([\s\S]*?\S)__(?![\p{L}\p{N}])/u))) { wrap('b', m[1]!); i += m[0].length; }
    else if ((m = rest.match(/^~~(?!\s)([\s\S]*?\S)~~/))) { wrap('s', m[1]!); i += m[0].length; }
    else if ((m = rest.match(/^\*(?![\s*])([\s\S]*?[^\s*])\*(?!\*)/))) { wrap('i', m[1]!); i += m[0].length; }
    else if (!word.test(prev) && (m = rest.match(/^_(?![\s_])([\s\S]*?[^\s_])_(?![\p{L}\p{N}])/u))) { wrap('i', m[1]!); i += m[0].length; }
    else if ((m = rest.match(new RegExp(String.raw`^\[([^\]\n]+)\]\((${URL_BODY})\)`))) && safe(m[2]!)) {
      flush();
      const href = safe(m[2]!)!;
      out.push({ t: 'a', href, c: /^https?:\/\//.test(m[1]!) ? [shortUrl(m[1]!)] : inline(m[1]!) });
      i += m[0].length;
    }
    // An address written as <https://…> is a link; its brackets were only there to mark it.
    else if ((m = rest.match(new RegExp(`^<(${URL_BODY})>`))) && safe(m[1]!)) { flush(); out.push({ t: 'a', href: safe(m[1]!)!, c: [shortUrl(m[1]!)] }); i += m[0].length; }
    else if (!word.test(prev) && (m = rest.match(new RegExp('^' + URL_BODY))) && safe(m[0].replace(/[.,;:!?]+$/, ''))) {
      flush();
      const raw = m[0].replace(/[.,;:!?]+$/, '');
      out.push({ t: 'a', href: safe(raw)!, c: [shortUrl(raw)] });
      i += raw.length;
    }
    else { buf += s[i]; i += 1; }
  }
  flush();
  return out;
}

const UL = /^\s*[-*•]\s+(.*)$/, OL = /^\s*\d{1,3}[.)]\s+(.*)$/, HEAD = /^\s*#{1,6}\s+(.*)$/, QUOTE = /^\s*>\s?(.*)$/, FENCE = /^\s*```/;

/** One bubble's text as blocks. A line break inside a paragraph stays one (owner 12-11: two lines showed as one). */
export function blocks(text: string): Block[] {
  const out: Block[] = [];
  let para: string[] = [], code: string[] | null = null;
  const closePara = (): void => { if (para.length) { out.push({ t: 'p', c: para.flatMap((l, i) => (i ? [{ t: 'br' } as const, ...inline(l)] : inline(l))) }); para = []; } };
  for (const line of text.split('\n')) {
    if (code) {
      if (FENCE.test(line)) { out.push({ t: 'pre', text: code.join('\n') }); code = null; } else code.push(line);
      continue;
    }
    let m: RegExpMatchArray | null;
    if (FENCE.test(line)) { closePara(); code = []; }
    else if ((m = line.match(HEAD))) { closePara(); out.push({ t: 'h', c: inline(m[1]!.trim()) }); }
    else if ((m = line.match(QUOTE))) {
      closePara();
      const last = out.at(-1);
      if (last?.t === 'quote') last.c.push(' ', ...inline(m[1]!)); else out.push({ t: 'quote', c: inline(m[1]!) });
    }
    else if ((m = line.match(UL)) || (m = line.match(OL))) {
      closePara();
      const kind = UL.test(line) ? 'ul' : 'ol', last = out.at(-1);
      if (last?.t === kind) last.items.push(inline(m[1]!)); else out.push({ t: kind, items: [inline(m[1]!)] });
    }
    else if (line.trim()) para.push(line.trim());
    else closePara();
  }
  // A fence still open (a reply still being written) shows what it holds so far.
  if (code) out.push({ t: 'pre', text: code.join('\n') });
  closePara();
  return out;
}

/** What a line says, as plain words: for a notification, which cannot show marks. */
export const plain = (text: string): string => {
  const flat = (c: Inline[]): string => c.map((x) => (typeof x === 'string' ? x : x.t === 'code' ? x.text : x.t === 'br' ? ' ' : flat(x.c))).join('');
  return blocks(text).map((b) => (b.t === 'pre' ? b.text : 'items' in b ? b.items.map(flat).join(' ') : flat(b.c))).join(' ');
};
