/**
 * Whether Mine offers the first page in one tap (spec 12-11, baseline 4): signed in, the pages loaded, and none of them
 * the person's own (a page they keep, pg_…, a store tiffin, t-…, or a fork, f-…); the house page alone does not count.
 */
export const firstDue = (pages: { id: string; tiffin?: string }[], signedIn: boolean): boolean =>
  signedIn && pages.length > 0 && !pages.some((p) => /^(pg_|t-|f-)/.test(p.id));

/** The first ask's words, in the talk's language (axis 4, 12-13): never English while the talk is Korean. */
export const firstWords = (ko: boolean): { ask: string; go: string } =>
  ko ? { ask: '무엇부터 챙겨 드릴까요?', go: '보여 주세요' } : { ask: 'What should I keep first?', go: 'Show me' };

/** The curtain's own words, in the talk's language: its hint, its call when docked, its reply box. */
export const chromeWords = (ko: boolean): { hint: string; ask: string; reply: string } =>
  ko ? { hint: '무엇을 챙길까요', ask: '물어보기', reply: '답하기...' } : { hint: 'Tell me what to keep', ask: 'Ask me', reply: 'Reply...' };
