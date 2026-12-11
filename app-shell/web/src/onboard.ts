/*
 * The first talk after Google keeps every question with the person's answer under it (owner 12-09), so it reads as
 * a talk going on, not as questions piled up unanswered.
 */
export const bornSaid = (b: { year: number; month?: number; day?: number }): string =>
  b.month && b.day
    ? new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(Date.UTC(b.year, b.month - 1, b.day))
    : String(b.year);

const listOf = (xs: string[]): string => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
/** The second line of the home talk (owner 12-11: never "I’m keeping ..."): what is on the board, up to three, not what the agent is doing. */
export const homeLine = (subjects: string[]): string =>
  subjects.length ? `On your board: ${listOf(subjects.slice(0, 3))}.` : 'Tell me what you keep checking, and I’ll bring you pages on it.';
