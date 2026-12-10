/*
 * The first result of a make (owner 12-09: the card must not wait for the whole page). The maker is asked to lead its
 * answer with "data", the facts the page will draw from; the answer streams, and once that object has closed it is
 * held to the character's contract (src/track/character.ts dataFaults) while the page is still being written. An item
 * that passes is on an agreed source and says why it matters: it shows on the card as it is, and nothing that fails or
 * is still being written shows as done. The page that follows draws from this same data.
 */

/** The page data of an answer still streaming, once its object has closed; undefined until then. */
export function dataSoFar(partial: string): unknown {
  const lead = /^\s*(?:```(?:json)?\s*)?\{\s*"data"\s*:\s*/.exec(partial);
  if (!lead) return undefined;
  let depth = 0, inString = false, escaped = false;
  for (let i = lead[0].length; i < partial.length; i++) {
    const c = partial[i]!;
    if (inString) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if (c === '}' || c === ']') {
      depth--;
      if (depth === 0) { try { return JSON.parse(partial.slice(lead[0].length, i + 1)); } catch { return undefined; } }
    }
  }
  return undefined;
}

/** The items a card may show: each one's title and the address it came from, at most `n`. */
export function itemsOf(data: unknown, n = 5): { title: string; url: string }[] {
  const items = data && typeof data === 'object' && Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : [];
  return items.flatMap((it) => {
    const o = it && typeof it === 'object' ? it as { title?: unknown; source?: unknown } : {};
    const title = typeof o.title === 'string' ? [...o.title.replace(/\s+/g, ' ').trim()].slice(0, 120).join('') : '';
    return title && typeof o.source === 'string' ? [{ title, url: o.source }] : [];
  }).slice(0, n);
}
