/*
 * What a page is on tiffin, as the agent that makes it is told (owner 2026-12-20): a tiffin is one subject's magazine and
 * its pages are its chapters; a chapter is full-bleed at a magazine's ratio on every screen, and everything on it is
 * touched, played or acted on ("Make your artifact alive."). Told once, in MAGAZINE, to every call that makes a page,
 * beside BOUNDARY (src/make/boundary.ts). Links out go through the bridge (src/play/bridge.client.js) to the app's own
 * player and browser (web/src/Player.tsx): a page plays with default-src 'none' (src/play/serve.ts), so a player frame
 * inside it never loads.
 */

/** The magazine a tiffin is, and the chapter a page is. */
export const MAGAZINE = 'A tiffin is one subject\'s magazine and each page is one chapter of it: its first page is the cover, and each page after it is the next chapter, kept in the order it is published. A new chapter on a subject they keep goes into that tiffin, never into a new one. People read it as a magazine: the app turns sideways from chapter to chapter and up and down from tiffin to tiffin.';

/** What a chapter leaves its reader with (owner 2026-12-22: the informative editorial had gone, and only scenes to play came up). */
export const REPORTED = 'A magazine is read as well as played. A chapter on a subject in the world tells its reader something true they did not know: what happened, the figures, the people, why it matters, read from sources before it is written, each source linked. It takes as many screens as the story needs, scrolling down inside its card, and what moves or answers the hand carries that story. A game, a tool or a scene is a chapter as it is.';

/** The chapter's frame on every screen. */
export const FORMAT = 'A chapter fills the whole card it is given, edge to edge, at a magazine\'s ratio, on a phone, a tablet and the web alike (it reads its box from the viewport and the --tf-safe-* insets), with no margin or frame of its own around it. Everything on it is touched, played or acted on: a part moves under a finger, a picture opens, a clip plays, a number answers. A card that only stands still is a poster, not a chapter.';

/** The bar a chapter is held to: what a reader finds, never the technique that gives it (owner 2026-12-22). */
export const QUALITY = 'Make your artifact alive: the subject itself is there, real and seen close, in whatever form shows it best, and it answers the person. Real photographs and video of it go up as assets, or are captured with look_at_page and watch_video. It has the finish of an edited magazine: type set with care, never a page of plain text or stock shapes.';

/** How a chapter links out to buy, apply, book or watch. */
export const LINKS = 'A link out is a plain <a href="https://..."> (or window.open): when the person taps it, it leaves through the app, which plays a YouTube, Spotify, Apple Music or SoundCloud link at once in its own player and opens any other link, to buy, apply or book, in its own browser. Link to the clip or the shop page itself; never embed a player frame (it cannot load) and never send the page away by setting location.';

/** What every call that makes a page is told of tags: who reads them, and why. */
export const TAGGED = 'Give every page its category (the one shown), its tags (what it is about) and its audience (who it serves best), as you judge them: tiffin introduces and recommends pages by them, by plain code, and where they are missing it guesses them from the title and subject.';

/** All of it, in the order an agent needs it. */
export const CHAPTER = [MAGAZINE, REPORTED, FORMAT, QUALITY, LINKS, TAGGED].join(' ');
