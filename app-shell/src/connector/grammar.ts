import { EXEMPLARS } from './exemplars.js';
import { FRAME } from './frame.js';
import { QUALITY_CHAPTER } from './quality.js';

/*
 * What tiffin is to an agent that makes for it, and how old its grammar is (2026-12-24). Said once, at connect.
 */

/** What tiffin is, and what a page here is for. Public: every connected app reads it, so it holds no plan of the house's. */
export const PHILOSOPHY = 'tiffin curates as a great hotel, department store or museum does: few, finely made. tiffin\'s is the frame; what plays inside is your performance. Each page: one person, one moment. The choice stays unspoken: never say why it was chosen, nor name them by a label or a segment. Fit a media review: true, credited, plain about what is paid for.';

const hash = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, '0'); };
/** The grammar as it stands: it changes by itself when a line of the frame, the quality chapter or the exemplars does. */
export const GRAMMAR = hash(JSON.stringify([FRAME, QUALITY_CHAPTER, EXEMPLARS]));

/** The first step of every page, then what to read, each session. */
export const BEGIN = `Before you design: 1. find_in_lounge for its subject, look at the works it names and tell the person in a line what they do and where yours goes past. 2. Read find_capabilities with kind quality, then find_capabilities with kind frame, each session: they change (grammar ${GRAMMAR}).`;
