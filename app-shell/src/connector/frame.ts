import { BOUNDARY } from '../make/boundary.js';
import { ON_IPHONE } from '../make/critic.js';
import { EMPTY, READS, TAKE_AWAY } from '../make/kept.js';
import { FORMAT, LINKS } from '../make/magazine.js';
import { PLAY } from '../make/safe.js';
import { SOUND_NOTE } from '../sound/catalog.js';

/*
 * What tiffin holds a connected agent to, and what it leaves to it (owner 2026-12-22): models keep getting better, so
 * nothing tiffin says may cap one. It asks for the best the agent can do now, and holds the frame alone: that a page
 * plays, its shape in the card, how people read it, and what is safe. How a page is made is in none of these.
 * It lives here, on the server, and is read as it stands today by every client: an installed plugin (plugins/tiffin)
 * points here and repeats none of it, so an old install is not an old rule.
 */

/** Said once at connect, in publish_page, and when a page is sent back: the making is the agent's, at its best of today. */
export const BEST = 'How it is made is yours: make the best work you are capable of today, in the form, with the techniques and the tools you judge best now. You may well know better ones than any named here, so nothing named here is a ceiling. tiffin holds only the frame: it plays on a phone, fills its card, is worth a person\'s time, and is safe.';

/** The one gate every page is held to, whoever made it (src/make/inspect.ts, decision D2): what refuses it, and what is advice. */
export const FLOOR = 'It is played once on phone screens before it is kept, and it is refused only for what never plays: it reaches a server, throws, shows nothing, sends a phone elsewhere in place of the work, or wears tiffin\'s own glass controls. That is the same for every agent, tiffin\'s own included. Anything else the check finds comes back as advice for the next upload, and to you alone: devices in the answer says, for the phone, the tablet and the web, where the page has problems and how to fix each.';

/** What a page can ask of the app it plays in, each optional. */
const IN_THE_PAGE = {
  data: 'window.__INITIAL_DATA__ holds the page\'s data from its first frame. tiffin.live(function (data, said) {...}) hears each new value of a page kept with every (also the tiffindata event).',
  kept: 'tiffin.action({key: value}) keeps what the person did, and tiffin.load() gives it back as {data, mine} on their next visit.',
  played: PLAY,
  sound: SOUND_NOTE,
} as const;

/** find_capabilities, kind frame: all of it, from the constants the gate and the tools use themselves. */
export const FRAME = {
  yours: BEST,
  holds: { plays: FLOOR, phone: ON_IPHONE, card: FORMAT, app: BOUNDARY, links: LINKS },
  how_people_read: { lines: READS, change: TAKE_AWAY, empty: EMPTY },
  in_the_page: IN_THE_PAGE,
} as const;
/** The same in a line, where the whole answer was asked for. */
export const FRAME_LINE = 'Ask again with kind frame, or with about opening "frame:", for what tiffin holds a page to today (that it plays, its shape in the card, what is safe), how people on tiffin read a page, and what a page can ask of the app.';
