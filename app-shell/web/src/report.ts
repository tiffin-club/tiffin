/**
 * A report cannot be taken back (src/marks/marks.ts), so it takes two taps: the first arms the Report row (More.tsx), red
 * with a filled flag, and it lets go after ARMED_FOR or when the sheet closes; a tap on the armed row sends. Outside
 * review 12-11: one stray click filed a report. No sentence asks "are you sure": the row's shape says it.
 */
export const ARMED_FOR = 4000;

/** What a tap on the Report row does. */
export const reportTap = (armed: boolean): 'arm' | 'send' => (armed ? 'send' : 'arm');
