/*
 * P1-5 (usability audit 12-21): the Chapters button stood on every Focus rail, and on the 8 one-chapter tiffins of the Lounge it
 * opened a full sheet holding the one page already on stage. How many chapters a tiffin shows this person: their Mine's count
 * where it is one of theirs (its maker sees every chapter), else its chapters in the Lounge. DOM-free.
 */
export function chapterCount(tr: string, covers: readonly { tr: string; count: number }[], lounge: readonly { tr?: string }[]): number {
  const mine = covers.find((c) => c.tr === tr);
  return mine ? mine.count : lounge.filter((p) => p.tr === tr).length;
}

/** The Chapters button stands only where there is another chapter to go to. */
export const hasChapters = (n: number): boolean => n > 1;
