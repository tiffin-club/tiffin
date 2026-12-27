/*
 * Finding a work again (review 12-23: past works could not be searched). It looks through what the app already holds, so
 * the answer stands as it is typed: the person's own tiffins, what they saved, what they were sent, and the Lounge. No DOM here.
 */
type Work = { id: string; title: string; written?: string; tiffin: string; tr?: string; subtitle?: string; maker?: { name: string } };

/** Every work in hand, once each: Mine's (`mine`, newest first), then the Lounge's. A work of their own stands as theirs, not again as its Lounge copy (`own`: their tiffins). */
export function everyWork<P extends Work>(mine: readonly P[], lounge: readonly P[], own: ReadonlySet<string>): P[] {
  const by = new Map<string, P>();
  for (const p of mine) if (!by.has(p.id)) by.set(p.id, p);
  for (const p of lounge) {
    const had = by.get(p.id);
    // Mine's covers carry a name alone; the Lounge knows the work's line and its maker.
    if (had) by.set(p.id, { ...p, ...had });
    else if (!p.tr || !own.has(p.tr)) by.set(p.id, p);
  }
  return [...by.values()];
}

const plain = (s: string): string => s.normalize('NFKC').toLowerCase();

/** The works that hold every word asked for, in their name, their tiffin's, their line or their maker's; those named so first. Nothing asked: all. */
export function found<P extends Work>(works: readonly P[], asked: string): P[] {
  const words = plain(asked).split(/\s+/).map((w) => w.replace(/^@/, '')).filter(Boolean);
  if (!words.length) return [...works];
  const hits = works.filter((p) => { const all = plain([p.title, p.written, p.tiffin, p.subtitle, p.maker?.name].join('\n')); return words.every((w) => all.includes(w)); });
  const named = (p: P): boolean => { const t = plain([p.title, p.written].join('\n')); return words.every((w) => t.includes(w)); };
  return [...hits.filter(named), ...hits.filter((p) => !named(p))];
}
