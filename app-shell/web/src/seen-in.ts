/** The kinds a work is kept in Mine for (src/make/personal.ts KINDS), as its maker reads them: never the words themselves. */
export const SEEN: Record<string, string> = { contact: 'Contact details', address: 'An address', name: 'A name', family: 'Family', health: 'Health', money: 'Money', company: 'Company matters', picture: 'Pictures of yours', own: 'Your own days' };
export const seenIn = (kinds: readonly string[]): string => kinds.flatMap((k) => SEEN[k] ?? []).slice(0, 3).map((s, i) => (i ? s[0]!.toLowerCase() + s.slice(1) : s)).join(', ');
