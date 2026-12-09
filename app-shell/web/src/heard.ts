// What a played page may tell the app about its words (src/play/bridge.client.js, web/src/words.ts). It is untrusted.

const MAX_WORDS = 400, MAX_LEN = 2000;

export interface Heard { lang: string; words: [number, string][] }

/** What a page said about its words, cut to what the app will hold: numbered text, bounded, nothing else. */
export function heard(data: unknown): Heard | null {
  const d = data as { tiffin?: unknown; lang?: unknown; words?: unknown } | null;
  if (!d || d.tiffin !== 'words' || !Array.isArray(d.words)) return null;
  const words: [number, string][] = [];
  for (const w of d.words.slice(0, MAX_WORDS)) {
    if (Array.isArray(w) && Number.isInteger(w[0]) && typeof w[1] === 'string' && w[1].trim()) words.push([w[0], w[1].slice(0, MAX_LEN)]);
  }
  return { lang: typeof d.lang === 'string' && /^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(d.lang) ? d.lang : '', words };
}
