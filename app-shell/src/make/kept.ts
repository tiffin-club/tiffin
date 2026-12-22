/*
 * How people on tiffin read a page (owner 2026-12-21, from 46 staging pages labeled kept or left). Given to an agent only
 * where it looks at its own page: the quiet return (src/make/polish.ts) and the see-it-play skill's judging step
 * (plugins/tiffin/skills/see-it-play/SKILL.md carries these lines as they are). Each line says what people see, never how
 * to build it, and the last points to taking away: a model asked to look again adds (owner: "they add on, they do not
 * remove"), so it asks for less and sharper, and leaves the making to the model. Owner 2026-12-22: the informative editorial had gone, so
 * what is taken away is what says nothing, never the reporting, and a long story is not a fault.
 */
export const READS: readonly string[] = [
  'The point: in three seconds on a phone, someone can say what this is and why it is worth their time. When they cannot, the point is buried or was never there.',
  'Something learned: people leave a page on a real subject knowing something true they did not know, a figure, a date, a name, a reason, and can open its source.',
  'One subject, deep: people stay where there is a world to move in, a subject they can turn, open, follow or play. One thing to explore beats five shallow panels.',
  'Real material: photographs, video, lit 3D and real data read as real; flat vector shapes standing in for the subject read as filler.',
  'Colour from the subject: neon on black and palettes that fight read as generated; fewer colours, taken from the subject, read as made.',
  'Density, not volume: a wall of words on one screen goes unread; a story told a screen at a time, each screen with a point of its own, is read on.',
  'It answers the hand: a finger or a key changes something at once.',
  'Motion that means something: motion that shows change, order or cause is kept; motion for its own sake is noise.',
  'Framed for tiffin: the subject fills its card and is meant to be seen in it.',
  'Alive without a model: a page fed by a free public API is new every day; data frozen at making ages fast.',
  'Worth coming back to: a tool or a game someone opens again, an issue whose next chapter they wait for.',
  'Fast: it answers within a frame or two.',
  'Readable words: words stay whole at line ends (Korean: word-break keep-all), and type is set, not defaulted.',
];

/** What it asks of a change: less, and sharper. */
export const TAKE_AWAY = 'Change it by taking away first: the extra panel, the decorative shape, the second colour, the sentence that says nothing. The facts and their sources stay. Then sharpen what is left.';

/** The lines as one block of text, numbered. */
export const howPeopleRead = (): string => READS.map((l, i) => `${i + 1}. ${l}`).join('\n') + '\n' + TAKE_AWAY;
