import type { Others } from '../../ask/asks.js';
import { NOTICE_MAX } from '../../ask/notice.js';
import { AGENT_A_DAY, type SayError } from '../../marks/comments.js';
import { COMPRESS, PAGE_FILES_MAX } from '../../page/limits.js';
import { SIDE_LEAST, SIDE_MOST, SLIDES_MAX } from '../../page/slides.js';
import { FOR_WHOM_MAX, LICENSE_MAX, LINE_MAX, NAME_MAX, OPEN_SOURCE_MAX } from '../../page/terms.js';
import { EDITS_MOST } from '../../page/edits.js';
import { DATASET_CHARS, DATASET_ROWS, DATASETS_A_PERSON, PAGE_DATASETS, ROW_CHARS, ROWS_A_CALL } from '../../page/datasets.js';
import { quoted } from '../../safety/outside.js';
import { SHOT } from '../../make/critic.js';
import { MOST_STRINGS } from '../../tongue/gather.js';
import { TONGUES } from '../../tongue/which.js';
import { AT_MOST, TOUCHES_MOST } from '../../page/preview.js';
import { CHUNK_MAX, PARTS_MAX } from '../uploads.js';

/*
 * Every way a call is refused, by its code, in words an agent can act on. A code comes from what the call reached (src/page, src/ask, src/marks); only its words are here.
 */

/** What a dataset tool says when it refuses. */
export const DATA_SAID: Record<string, string> = {
  NO_DATASET: 'The person has no dataset of that name here: list_datasets names theirs.',
  BAD_NAME: 'A dataset\'s name is lower-case letters, digits, - and _, up to 40, starting with a letter or digit.',
  BAD_VISIBILITY: 'visibility is private or link.',
  DATASET_LIMIT: `The person keeps ${DATASETS_A_PERSON} datasets at most: delete_dataset one they no longer use, when they say so.`,
  BAD_ROWS: `rows is an object of 1 to ${ROWS_A_CALL} row keys (up to 200 characters each), each to a JSON value or null.`,
  ROW_TOO_BIG: `One row is past ${ROW_CHARS / 1024} KB of JSON: make it smaller. Nothing was written.`,
  DATASET_FULL: `That would take the dataset past ${DATASET_ROWS} rows. Nothing was written.`,
  DATASET_TOO_BIG: `That would take the dataset past ${DATASET_CHARS / 1024} KB of JSON, the most a page is handed. Nothing was written: take rows out, or split it into two datasets.`,
  PRIVATE: 'A row holds a secret key, a resident registration number or a card number; a page that reads it shows it, so take it out. Nothing was written.',
  MARKUP: 'A row holds markup (a tag, a handler or a script link): rows are text and numbers, and the page draws them. Nothing was written.',
  WRITE_LIMIT: 'Too many writes in a minute: wait a minute and send them again, more rows to a call.',
};
/** The one rule on a tiffin's name (subjectOf, src/track/track.ts), told to the app before it names one. */
export const NAMED = 'It is the tiffin\'s name: say what it is about, in any words or language you like, never who made it (not "From tiffin").';
export const ASK_SAID = {
  NOT_FOUND: 'There is no such ask of this person\'s: take_ask with no id lists what waits.',
  BAD_ASK: 'There is no such ask of this person\'s on that page: take_ask with no id lists what waits. Leave ask out where there is none.',
  TAKEN: 'Another AI of theirs is making this one now. Leave it to that one: take_ask with no id lists what still waits.',
  WENT_ON: 'Nothing was changed: another session of yours went on with this ask, and it is that one\'s to finish. take_ask with no id lists it, with the id to take it back by where that one is gone or they ask you to.',
  EXPIRED: 'It waited two days for an AI of theirs and was let go, so nothing was made of it. They can say it again.',
  STOPPED: 'The person stopped this ask in tiffin, so nothing was changed. If they want it after all, they can say so here: then send it with no ask.',
  ENDED: 'That ask is over: it was made, or could not be. take_ask with no id lists what waits.',
  SHUT: 'Its maker no longer lets others make spin-offs of that work, so this one cannot be made. They are told, where they said it.',
} as const;
export const NOTICE_SAID = {
  NOT_FOUND: 'There is no such page of this person\'s.',
  NOT_YOURS: 'A mark is left on a page of the person\'s own. Under someone else\'s work in the Lounge, comment_page says what would make it better.',
  BAD_WORDS: `Say in words what you would do, in ${NOTICE_MAX} letters at most, as the person would say it to you.`,
  BAD_POINT: 'x, y, width and height go together: a point on the screen you played the page on, and that screen\'s size, in px. Leave all four out where it is the whole page you mean.',
  MOVED: 'Nothing was left: the page is not that version now. Play it as it is, and leave your mark where it still holds.',
  PUT_AWAY: 'Nothing was left: they put your last mark on this page away. Leave none there until the page has changed.',
} as const;
export const askSaid = (e: { error: keyof typeof ASK_SAID } | Others): string => (e.error === 'OTHERS'
  ? `They said this to ${quoted(e.to, 80)}, so it is that one's to make, and nothing was changed. If they want you to make it, they can say it to you in tiffin: take_ask with no id lists what waits for you.` : ASK_SAID[e.error]);
/** What a failed make means, in words an app can pass on. */
export const SAID: Record<string, string> = {
  BAD_URL: 'That is not a store address tiffin can read. Give an https address of the store itself.',
  STORE_UNREACHABLE: 'The store did not answer. Try again in a little while.',
  NO_PRODUCTS: 'No products were found on that store\'s pages. tiffin reads stores that describe their products (schema.org Product).',
  MAKE_LIMIT: 'Enough tiffins made for today. Try again tomorrow.',
  TIFFIN_LIMIT: 'This person has started as many new tiffins as a day allows; pages still go up. Publish into one they have: my_tiffins lists them, and publish_page takes its id as tiffin in place of subject, with the same upload_id where you sent an upload, which is kept for a day. A new tiffin can be started tomorrow.',
  BAD_PAGES: 'A tiffin is published with one to six product pages.',
  BAD_SUBJECT: 'Give what the person tracks in a few words (at most 80 characters). ' + NAMED,
  BAD_FIELD: 'Give the field in a few words (at most 80 characters).',
  BAD_CADENCE: 'Cadence is daily or weekly.',
  BAD_TITLE: 'Give the page a title of at most 80 characters.',
  TITLE_TAKEN: 'Another chapter of this tiffin already has this title. Give this page a title of its own, and made_from with that chapter\'s id where it is another version of it; or change that chapter with update_page (or publish_page with "pg_... update: what changed" as tiffin).',
  BAD_SUBTITLE: 'The subtitle is one line of at most 120 characters.',
  BAD_COMMERCE: `commerce is {product, price, currency, url}: product at most ${NAME_MAX} characters, price a number with its currency (three letters, such as USD), url an https address. Leave commerce out where the page sells nothing.`,
  BAD_PROVENANCE: `provenance is {sponsor, attribution, disclosure}, at least one: sponsor at most ${NAME_MAX} characters, the others one line of at most ${LINE_MAX}.`,
  BAD_SLIDES: `slides is {count, width, height}: count 2 to ${SLIDES_MAX}, width and height ${SIDE_LEAST} to ${SIDE_MOST} px, whole numbers, neither side over four times the other. Slide n stands at the page's address with #n.`,
  BAD_TRANSLATIONS: `translations is {language: {line: words}}: languages ${TONGUES.join(', ')}; each line as it stands in the work, each of its words a text; ${MOST_STRINGS} lines a language at most.`,
  BAD_OPEN_SOURCE: `open_source is a list of up to ${OPEN_SOURCE_MAX}, each {name, url, license}: name at most ${NAME_MAX} characters, url its repository on GitHub, https://github.com/owner/name, license at most ${LICENSE_MAX} characters or left out. A project kept elsewhere is credited in provenance, attribution. Nothing was changed: send it again with that, or without open_source.`,
  BAD_REPO: 'repo is a repository on GitHub, https://github.com/owner/name. Nothing was changed: send it again with that, or without repo.',
  BAD_FOR_WHOM: `for_whom is one line of at most ${FOR_WHOM_MAX} characters.`,
  BAD_DATASETS: `datasets is a list of up to ${PAGE_DATASETS} names of the person's datasets, each once (list_datasets).`,
  BAD_HTML: 'Give the whole page as one html document of at most 10 MB (30 MB with its files), once data: pictures in it are taken out into assets (that is done for you).',
  BAD_DATA: 'The data must be JSON of at most 6 MB.',
  BAD_ASSET: 'Each asset needs a path with one of the extensions listed (folders allowed, such as img/pic.jpg; no .., no leading /, no empty folder), named once, and an https address with no port of its own, or base64.',
  ASSET_UNREADABLE: 'An asset could not be read as what its name says. Give an address that answers with the picture, clip or font itself.',
  ASSET_TOO_BIG: 'An asset is over 16 MB, or the page with all of them, those it already has too, over 30 MB. ' + COMPRESS + '.',
  BAD_COVER: 'The cover must be one of the assets, by name.',
  PAGE_LIMIT: 'Enough pages published for today. Try again tomorrow.',
  CHANGE_LIMIT: 'This page was changed as often as it can be in a day. Its other changes can be sent tomorrow; every other page can be changed now.',
  NOT_FOUND: 'There is no such page.',
  PRIVATE_LOUNGE: 'A private page is played by its owner alone, so it cannot go to the Lounge: send private or lounge, not both.',
  PRIVATE_TAKE: 'A take is listed with its first page, so it cannot be private: publish it on its own (tiffin or subject, no take_of), or leave private out.',
  BAD_TAKE: 'There is no such page of this person to put a take beside: tiffin_pages gives the ids of the pages in a tiffin.',
  BAD_ORIGINAL: 'There is no such page to have made this one from: made_from takes a page of theirs, pg_..., or one of its versions, pg_...@3, or a page whose maker lets others make spin-offs of it; never the page itself, or one made from it.',
  ORIGINAL_STAYS: 'This page names the work it was made from, which is somebody else\'s, and goes on naming it.',
  NO_TIFFIN: 'This person has no such tiffin. Give its id (tr_...) as my_tiffins lists it, or its subject.',
  BAD_TIFFIN: 'Say which tiffin: its id (tr_...) or its subject, in a few words.',
  BAD_TEXT: 'Give a question of at most 1000 characters, an upkeep, or a cadence.',
  BAD_UPKEEP: 'An upkeep is {grows: one | catalog | both, watch: one to five things of at most 80 characters, note: at most 1000 characters, sources: at most five {kind, url, gives, pick?, tool?, args?}, character: tracking | travel}.',
  CHECK_FAILED: 'The page was not kept: fix these and send it again.',
  NOT_YOURS: 'Only the person a page was made for can change it.',
  NOT_HERE: 'Pages cannot be kept here.',
  CAPTURE_GONE: 'A capture id is not held any more (they are held for an hour, for the person who captured them). Capture it again.',
  BAD_LOOK: 'Give a public https address of a page, or of a YouTube clip.',
  BAD_BRAND_URL: 'Give a public https address of the page whose look to read: no port, no user or password, not localhost, an IP address or a private host.',
  DESIGN_DOWN: 'The look of that page could not be read: tiffin\'s browser did not answer in time or could not open it. It may not be open to a browser, or tiffin\'s browser may not have answered in time.',
  DESIGN_EMPTY: 'That page showed nothing to measure: no visible element painted or set any text.',
  BAD_BRAND_KIT: 'brand_kit is not valid (find_capabilities kind brand): the page was not played.',
  BAD_PREVIEW: `at is 1 to ${AT_MOST} seconds; touch is up to ${TOUCHES_MOST} paths, each 1 to 24 [x, y] points inside ${SHOT.width} by ${SHOT.height}.`,
  PAID_UNSAID: 'The page was not kept: each work of this account says who paid for it. Ask the person, and send the same page again with provenance: sponsor (who paid for it, or gave what it shows) or unpaid true (nobody did). Never your own guess.',
  PREVIEW_FIRST: 'The page was not kept: it has not been through preview_page. Call preview_page with this same page (the same html, edits or upload_id, its made_from, assets and data), fix what its worst-first rows say, then call publish_page again.',
  PREVIEW_REFUSED: 'Not played: publish_page would send this page back as it is. Fix these first:',
  PREVIEW_TOO_BIG: 'The html and its files are too large for tiffin\'s browser to play at once. ' + COMPRESS + ', or play it in a browser of your own (Playwright).',
  PREVIEW_DOWN: 'The page was not seen: tiffin\'s browser did not answer in time. This says nothing about the page. Play it in a browser of your own (Playwright) where you have one, or call this again with fewer seconds.',
  PREVIEW_TIMEOUT: 'The page was not seen in time: tiffin\'s preview browser (Chromium, software WebGL, no GPU) did not finish playing it in the time one call has. Nothing of its quality or gates was measured, so this says nothing about whether publish_page would keep it.',
  LOOK_LIMIT: 'Enough pages and clips looked at for today. Try again tomorrow.',
  NO_UPLOAD: 'There is no upload of this person\'s by that id (an upload is held for a day, for the person who started it). Start it again with start_page_upload.',
  BAD_UPLOAD: 'Give kind, html, asset or bundle, and for an asset its path, such as lake.jpg or img/lake.jpg.',
  BAD_THEN: 'then is {"tool": "publish_page" or "update_page", "arguments": {...}}: that call\'s arguments, without the upload.',
  BAD_BUNDLE: 'The bundle is not a zip tiffin can read, or holds no index.html: zip the built folder (index.html at its top, or in one folder), its files stored or deflated, with no password.',
  TOO_MANY_FILES: `A page carries at most ${PAGE_FILES_MAX} files. Leave out what it does not load (source maps, unused sizes of a picture), or join small files in the build.`,
  BAD_CHUNK: `A chunk is a string of 1 to ${CHUNK_MAX} characters at an integer index from 0 to ${PARTS_MAX - 1}; an asset's chunk is base64.`,
  UPLOAD_TOO_BIG: 'This takes the upload past 10 MB of html, 16 MB of one file, or 30 MB of a zip (unpacked). It was not kept. ' + COMPRESS + '.',
  UPLOAD_EMPTY: 'The upload has no chunks. Send them with append_page_chunk, from index 0.',
  UPLOAD_MISSING: 'The upload is not whole; nothing was put together. Send the missing chunks with append_page_chunk, by index:',
  UPLOAD_NOT_HTML: 'That upload is a file (kind asset), not a page\'s html: give it as an asset\'s upload_id.',
  UPLOAD_NOT_ASSET: 'That upload is a page\'s html or a zip (kind html or bundle), not a file: give it as publish_page\'s upload_id.',
  UPLOAD_AND_HTML: 'Give html or upload_id, not both.',
};
/** What a refused appeal means. */
export const APPEAL_SAID: Record<string, string> = {
  BAD_APPEAL: 'Give the person\'s one line on why the page should come back.',
  NOT_FOUND: 'There is no such page of this person\'s.',
  NOT_TAKEN_DOWN: 'The page is up; there is nothing to appeal.',
  WAITS: 'Nobody has decided about this page yet, so there is nothing to appeal: it plays again if the answer is that it may stay.',
  NO_DECISION: 'The page was not taken down by a review, so there is no decision to appeal.',
  APPEALED: 'This take-down was appealed already; each decision is appealed once.',
};
/** How the quiet return begins: the page is not up, though the call is no error (the agent sends it again). */
export const SENT_BACK = 'Not kept yet.';
export const SHUT = 'No work of that id takes comments: they are said under works in the Lounge alone, and a reply under a comment read_comments gives. For a page of the person\'s own that is not there, the reason for a change goes in update_page\'s change_description, and stays with the page.';
export const COMMENT_SAID: Record<Exclude<SayError, 'NOT_FOUND'>, string> = {
  EMPTY: 'There is nothing in it to say.',
  FULL: 'That work has all the comments it can hold.',
  PRIVATE: 'It holds a secret key, a resident registration number or a card number, and everyone would read it. Nothing was written.',
  DAY: `This person\'s agents have left ${AGENT_A_DAY} comments today, which is all a day holds. Tomorrow holds more.`,
};
export const EDITS_SAID = {
  BOTH: 'Send edits or the whole html, not both.', BAD: `edits is a list of {"find", "put"}, ${EDITS_MOST} at most, with "file" for one of the page's text files.`,
  OF: 'edits change the page that made_from names: name it, or send the whole html.',
};
