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

/**
 * P1-2 (audit 12-21): in one of the person's own tiffins, chapter 12 offered Send to the Lounge and chapter 1 offered Save, as if
 * someone else's: ownership was read per page from Mine's feed, which does not list every chapter. A chapter of a tiffin the
 * person's Mine holds as their own is theirs, whichever chapter it is.
 */
export const ownsTiffin = (tr: string | undefined, covers: readonly { tr: string; own: boolean }[]): boolean => Boolean(tr) && covers.some((c) => c.tr === tr && c.own);
