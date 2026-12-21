/**
 * Whether Mine offers the first page in one tap (spec 12-11, baseline 4): signed in, the pages loaded, and none of them
 * the person's own (a page they keep, pg_…, a store tiffin, t-…, or a fork, f-…); the house page alone does not count.
 */
export const firstDue = (pages: { id: string; tiffin?: string }[], signedIn: boolean): boolean =>
  signedIn && pages.length > 0 && !pages.some((p) => /^(pg_|t-|f-)/.test(p.id));

/** The first ask's words, in the talk's language (axis 4, 12-13): never English while the talk is Korean. */
export const firstWords = (ko: boolean): { ask: string; go: string } =>
  ko ? { ask: '에이전트가 올린 것이 여기 모여요', go: '연결' } : { ask: 'What your agents upload lands here', go: 'Connect' };

/** The curtain's own words, in the talk's language: its hint, its call when docked, its reply box. */
export const chromeWords = (ko: boolean): { hint: string; ask: string; reply: string } =>
  // The curtain's chrome is the app's, English in every language (P1-1, audit 12-21); what is said in the talk follows the person.
  ({ hint: 'Connect your agents', ask: 'Agents', reply: 'Reply...' });
