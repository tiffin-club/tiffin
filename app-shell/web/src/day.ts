/**
 * The day a kept page last changed, as a mark at its foot (owner 12-18, VC Lounge A3): a small calendar leaf with the
 * day's number, lit when it is today. Shown for a week; past that the page is not alive enough to say so.
 */
const DAY = 86_400_000;
export function dayMark(at: number | undefined, now = Date.now()): { n: number; today: boolean; label: string } | null {
  if (!at || now - at > 7 * DAY || at > now + DAY) return null;
  const d = new Date(at);
  return { n: d.getDate(), today: d.toDateString() === new Date(now).toDateString(), label: 'Kept ' + d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) };
}
