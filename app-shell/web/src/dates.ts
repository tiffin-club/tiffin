/*
 * The day a work was uploaded, as Mine and the Lounge say it (owner 12-23: "정렬이 오늘 올라온 거라든지 뭔가 기준이 있어야
 * 되는데"), by the device's own clock. UI wording is English. No DOM here.
 */
export const sameDay = (a: number, b: number): boolean => new Date(a).toDateString() === new Date(b).toDateString();

// By hand: `toLocaleDateString` makes a formatter for each call, and Mine names a day on every card each time it draws.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** 'Today', 'Yesterday', else the date ('Dec 21', with the year where it is another's). */
export function dayName(at: number, now = Date.now()): string {
  if (sameDay(at, now)) return 'Today';
  const back = new Date(now);
  back.setDate(back.getDate() - 1);
  if (sameDay(at, back.getTime())) return 'Yesterday';
  const d = new Date(at);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}${d.getFullYear() === new Date(now).getFullYear() ? '' : `, ${d.getFullYear()}`}`;
}
