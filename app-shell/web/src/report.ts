/**
 * A report cannot be taken back (src/marks/marks.ts), so it takes two taps: the first arms the Report row (More.tsx), red
 * with a filled flag, and it lets go after ARMED_FOR or when the sheet closes; a tap on the armed row sends. Outside
 * review 12-11: one stray click filed a report. No sentence asks "are you sure": the row's shape says it.
 */
export const ARMED_FOR = 4000;

/** What a tap on the Report row does. */
export const reportTap = (armed: boolean): 'arm' | 'send' => (armed ? 'send' : 'arm');

/**
 * Why a page is reported (src/page/report.ts REASONS): the Report row opens these in the menu's place, and a tap on one
 * sends it. Opening the list sends nothing, so one stray tap still files no report; the reason is the second tap.
 */
export const REASONS = [
  ['phishing', 'Fake sign-in or payment'],
  ['harm', 'Harmful or dangerous'],
  ['illegal', 'Illegal goods or services'],
  ['hate', 'Hate or harassment'],
  ['sexual', 'Sexual content'],
  ['child', 'Puts a child at risk'],
  ['copyright', 'Uses my work'],
  ['other', 'Something else'],
] as const;
export type ReportReason = (typeof REASONS)[number][0];
