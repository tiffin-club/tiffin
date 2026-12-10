/*
 * Whether an AI app has just been connected: one that is live now and was not at the last reading. The first reading
 * only sets what stands (a connection from before is not news), so the agent speaks first once per arrival, not on every visit.
 */
export const arrived = (before: Set<string> | null, apps: { name: string; live: boolean }[]): { now: Set<string>; fresh: boolean } => {
  const now = new Set(apps.filter((a) => a.live).map((a) => a.name));
  return { now, fresh: before !== null && [...now].some((n) => !before.has(n)) };
};
