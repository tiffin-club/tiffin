/*
 * P1-11 (usability audit 12-21): Profile's AI apps row listed all seven connected apps' raw names, cut mid-word ("Antigravity
 * Tiffin Uploader · C…"), while the AI apps page showed three. The row names the known agents first, two at most, and counts
 * the rest; the page's All lists every one. DOM-free.
 */
const KNOWN = ['Claude', 'ChatGPT', 'Grok', 'Gemini', 'Hermes'];

export function appsLine(names: readonly string[]): string {
  const rank = (n: string): number => { const i = KNOWN.findIndex((k) => n.toLowerCase() === k.toLowerCase()); return i < 0 ? KNOWN.length : i; };
  const sorted = [...new Set(names)].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  const shown = sorted.slice(0, 2), more = sorted.length - shown.length;
  return shown.join(', ') + (more > 0 ? ` +${more}` : '');
}
