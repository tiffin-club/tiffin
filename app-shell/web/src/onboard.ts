/*
 * The first talk after Google keeps every question with the person's answer under it (owner 12-09), so it reads as
 * a talk going on, not as questions piled up unanswered.
 */
export const bornSaid = (b: { year: number; month?: number; day?: number }): string =>
  b.month && b.day
    ? new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' }).format(Date.UTC(b.year, b.month - 1, b.day))
    : String(b.year);
