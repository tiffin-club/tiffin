/**
 * Whether Mine offers the first page in one tap (spec 12-11, baseline 4): signed in, the pages loaded, and none of them
 * the person's own (a page they keep, pg_…, a store tiffin, t-…, or a fork, f-…); the house page alone does not count.
 */
export const firstDue = (pages: { id: string; tiffin?: string }[], signedIn: boolean): boolean =>
  signedIn && pages.length > 0 && !pages.some((p) => /^(pg_|t-|f-)/.test(p.id));
