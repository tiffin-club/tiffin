/*
 * The first talk after Google asks one thing at a time (owner 12-09): an answered question does not stay piled
 * above the next one, which read as being questioned. The turns are kept, so the way back still works.
 */
export const ONE_AT_A_TIME: readonly string[] = ['born', 'young', 'agree', 'about', 'ready'];

export const inView = <T extends { step: string }>(turns: T[]): T[] => {
  const last = turns.at(-1);
  return last && ONE_AT_A_TIME.includes(last.step) ? [last] : turns;
};
