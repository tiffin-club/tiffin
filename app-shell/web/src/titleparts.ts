/**
 * A work's title in its own two lines (owner 12-21: line breaks fall on meaning): what comes before its first separator
 * (" — ", " – ", " | ", " · ", ": ") is its name, what comes after it the line under. A title with none is its name alone.
 */
const SEP = /\s+[—–|·]\s+|:\s+/;

export function titleParts(title: string): { name: string; rest?: string } {
  const m = SEP.exec(title);
  if (!m || m.index === 0) return { name: title.trim() };
  const name = title.slice(0, m.index).trim(), rest = title.slice(m.index + m[0].length).trim();
  return rest ? { name, rest } : { name };
}
