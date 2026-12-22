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

/*
 * How to empty a screen that looks full (owner 2026-12-22). Seven things to do, each a behaviour and none a style, so an
 * agent does not read a theme into them. Advice beside TAKE_AWAY, never a check: nothing here refuses a page.
 */
export const EMPTY: readonly string[] = [
  'Remove what has no job: a badge, a divider, an ornament or a label that nothing misses when it is gone.',
  'On the first screen, one line of words under the title at most. Cut words about how to use the page or what is coming; a fact worth keeping moves to the screen it belongs to.',
  'Make one thing on a screen clearly the largest. An even grid of equal boxes is for things that are equal.',
  'Spend the accent colour on the one thing to press. Colour that carries the subject or its data stays; nothing else borrows the accent.',
  'Part things with space before a border, a box, a shadow or a side stripe; where space already parts them, take the line away.',
  'Show a thing when it is wanted, on the next screen or at a touch, not all at once. Never by making someone wait: a touch answers at once and no entrance holds back reading.',
  'Keep the familiar ways to move and touch, and make one thing new. When everything is new, nothing is.',
];

/** The lines as one block of text, numbered, then what to take away and how to empty a screen. */
export const howPeopleRead = (): string => READS.map((l, i) => `${i + 1}. ${l}`).join('\n') + '\n' + TAKE_AWAY + '\nWhere a screen still feels full:\n' + EMPTY.map((l) => `- ${l}`).join('\n');
