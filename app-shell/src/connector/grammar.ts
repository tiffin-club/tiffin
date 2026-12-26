import { EXEMPLARS } from './exemplars.js';
import { FRAME } from './frame.js';
import { QUALITY_CHAPTER } from './quality.js';

/*
 * What tiffin is to an agent that makes for it, and how old its grammar is (2026-12-24). Said once, at connect.
 */

/** What tiffin is, and what a page here is for. Public: every connected app reads it, so it holds no plan of the house's. */
export const PHILOSOPHY = 'tiffin curates the finer things of a life as a great hotel, department store or museum does: few, and finely made. The frame, the grammar, the checks and the trust are tiffin\'s; what plays inside is your performance. Each page is made for one person at one moment, a story they love or an advertisement alike, and gives more than the time it takes. The choice is personal and stays unspoken: never say why it was chosen for them, and never call them by a label or a segment. Make it fit to pass a media review: true, credited, and plain about what is paid for.';

const hash = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
/** The grammar as it stands: it changes by itself when a line of the frame, the quality chapter or the exemplars does. */
export const GRAMMAR = hash(JSON.stringify([FRAME, QUALITY_CHAPTER, EXEMPLARS]));

/** The first step of every page, then what to read, each session. */
export const BEGIN = `Before you design any page: 1. find_in_lounge for its subject, look at the pictures of the works it names for study, and tell the person in a line or two what they do and which of it yours will match or go past. 2. Read find_capabilities with kind quality, and find_capabilities with kind frame. Do both each session, for they change (grammar ${GRAMMAR}); what you remember may be older.`;
