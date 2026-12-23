/*
 * The day a work was uploaded, as Mine and the Lounge say it (owner 12-23: "정렬이 오늘 올라온 거라든지 뭔가 기준이 있어야
 * 되는데"), by the device's own clock. UI wording is English. No DOM here.
 */
export const sameDay = (a: number, b: number): boolean => new Date(a).toDateString() === new Date(b).toDateString();

/** 'Today', 'Yesterday', else the date ('Dec 21', with the year where it is another's). */
export function dayName(at: number, now = Date.now()): string {
  if (sameDay(at, now)) return 'Today';
  const back = new Date(now);
  back.setDate(back.getDate() - 1);
  if (sameDay(at, back.getTime())) return 'Yesterday';
  const d = new Date(at);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(d.getFullYear() === new Date(now).getFullYear() ? {} : { year: 'numeric' }) });
}
