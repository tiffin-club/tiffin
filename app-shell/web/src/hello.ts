import { paragraphs } from './talked.js';
/*
 * The greeting on opening the app (spec 12-11, baseline 1): the agent speaks first from what it read, the sources that
 * answered named by the server (src/model/talk.ts) and drawn here as marks with a word, never emoji. Asked once a day.
 */
export const BADGES: Record<string, { label: string; d: string }> = {
  calendar: { label: 'Today', d: 'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM4 10h16M8 3v4M16 3v4' },
  drive: { label: 'Drive', d: 'M9 4h6l6 10.5-3 5.5H6l-3-5.5zM9 4l6 10.5M15 4 9 14.5M3 14.5h18' },
  gmail: { label: 'Mail', d: 'M3.5 6h17v12h-17zM3.5 6.5 12 13l8.5-6.5' },
  hermes: { label: 'Hermes', d: 'M12 3v18M7 7c2.5 0 5 1.5 5 4M17 7c-2.5 0-5 1.5-5 4M8 15h8' },
  tiffins: { label: 'Your tiffins', d: 'M5 5h14v4H5zM5 11h14v4H5zM5 17h14v2H5z' },
};

/** The day as the person's clock has it. */
const dayOf = (now: Date): string => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
/** What is kept once the day's greeting came: who, and which day. */
export const helloMark = (who: string, now = new Date()): string => `${who}|${dayOf(now)}`;
/** Whether today's greeting is still to be asked for this person. */
export const helloDue = (held: string | null, who: string, now = new Date()): boolean => held !== helloMark(who, now);

/** The greeting as shown: at most two paragraphs, whatever the model wrote (spec 12-11). */
export const greetingOf = (text: string): string[] => paragraphs(text).slice(0, 2);
