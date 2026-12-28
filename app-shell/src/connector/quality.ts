import { EMPTY, TAKE_AWAY } from '../make/kept.js';
import { STUDY_FIRST } from './exemplars.js';

/*
 * What makes a page premium, as an agent is told it before it designs (find_capabilities, kind quality; asked for on
 * 2026-12-24, after an outside agent had read frame, design, motion and reading and still needed a person to correct its
 * page four times). It holds what those chapters did not: what a figure is held to, what reads as generated, what the media and
 * its rights are, how sure a page is, and where it leads. How people read a page stays in kind frame (make/kept.ts) and is
 * pointed at, never said twice. Each line is an outcome someone can see on the page; the technique stays the agent's.
 * Told, never a gate: nothing here refuses a page (CLAUDE.md "Platform promises").
 */
export const QUALITY_CHAPTER = {
  first: STUDY_FIRST,
  bar: 'A page is finished when a person would keep it without having asked for one correction. If it reads like a memo it is not there yet, and neither is a moving picture that tells nothing.',
  infographic: [
    'The graphic is the information: take the words away and the figures, their order and their size still say it.',
    'Motion carries data: what moves is a quantity, a sequence, a place or a cause, and where it stops is a value the reader can name. A globe that only turns, or a glow that only drifts, says nothing.',
    'Dense, and read in one look: one figure leads the screen, the ones that explain it stand beside it, and a touch opens the rest.',
    'Few words: a headline, a label on each thing shown, one line of meaning. Where a paragraph is wanted, a picture, a clip or a figure usually says it better.',
  ],
  honest_scale: [
    'A bar starts at zero, or says on it where it starts. Things compared share one scale, and the scale is printed.',
    'Every length, area, angle and position comes from a number the page holds, with its unit, its date and its source.',
    'Where there is no number, show words, a place or an order. A score, a percentage or a width chosen by feel is an invented fact.',
  ],
  reads_as_generated: [
    'Near-black, gold or neon, and the same rounded card again and again, whatever the subject is.',
    'Motion as decoration: drifting particles, a slow spin, everything fading in.',
    'Bars, rings and meters with no scale, or with values nobody measured.',
    'Type with no system: many sizes near one another, spacing that changes from block to block, a small spaced capital label over everything.',
    'An icon or an emoji standing where a photograph of the subject belongs.',
    'Silence where the subject has a sound: rain nobody hears, an instrument that is only drawn, a street with no one in it.',
    'Music of bare electronic tones: a beep for each note, every one as loud as the last, a few bars round and round.',
  ],
  media: [
    'Bring the subject in, so the person need not go and look for it: photographs of the real thing as it is now, a still or a clip, a picture made for the page where none can exist.',
    'Where video is the right next step, link the clip itself: tiffin plays a YouTube link in its own player when it is tapped. Not every page wants one.',
    'A work is heard as well as seen: its voice, its music or its place is on from the first tap, and it is the real thing, a recorded instrument playing music that goes somewhere, soft and loud, or the place itself. Kind sound and kind craft have both ready.',
    'A picture you generated says so on the page, and never stands as evidence of something that happened.',
  ],
  must_not_appear: [
    'A wall-of-text blog scroll: a long essay of paragraphs alone, with no scene, no figure and nothing that moves. Over about 1,600 characters of prose with no scene and no motion is refused (AI_SLOP_ESSAY).',
    'Rounded SaaS cards repeated whatever the subject is, and generic gradients: purple-blue mesh, neon glow, a dark gradient behind everything.',
    'Stock icons or emoji where the subject\'s own photograph or drawing belongs.',
    'A long scroll: a page is one screen; what would be read again stands behind a tap, a turn or a scroll inside the card.',
  ],
  motion_budget: [
    'Real time at 60 frames a second: one frame of the page\'s own work is under 16.7 ms; build geometry, materials and gradients once, never inside a frame.',
    'One lead object per screen, and one leader per moment: start the rest 4 frames later.',
    'A phone\'s pixel ratio is capped at 1.5 (2 on a laptop); 3D files in total are 2 MB or less; a 3D scene off screen pauses its frame loop and starts again when it shows.',
    'Main content shows in 2.5 s or less, a tap answers in 200 ms or less, and layout shifts by 0.1 or less.',
  ],
  rights: [
    'For each picture, clip and quotation, know whose it is, where it came from and what its licence allows. Credit it on the page, by it or in one list at the end.',
    'Where a licence is not known, link to the thing and do not copy it in. A public page is not a free one.',
    'A quotation is the speaker\'s exact words, with who, where and when. A translation says it is one.',
    'What is paid for, or earns from a sale, says so quietly and plainly beside the thing itself.',
  ],
  sure: [
    'Read beyond what you were handed: the primary source, and what has happened since it was written. One source told again is not a page.',
    'Check each fact that carries the page against a second, independent source.',
    'Show where the sources agree, where they conflict and who says which, and what is not known, by the shape of the page and not in a footnote.',
    'Date what will change. The reader leaves surer, and with more of the context, than the source left them.',
  ],
  leads_on: [
    'A page is where the next thing begins: it ends at one next step worth taking, the clip, the fuller story, the booking, the thing itself to buy, linked straight to it.',
    'A price is shown with its currency, its seller and the day it was read.',
  ],
  for_one_person: [
    'Choose the subject, the angle and the depth for the one person it is for.',
    'Keep the choice unspoken: a page never says why it was chosen, what is known of the person, or what kind of person they are.',
  ],
  sharpen: { take_away: TAKE_AWAY, empty: EMPTY },
  see_also: 'kind frame has how people on tiffin read a page (how_people_read). kind components has infographic components as typed data, for a page that wants them.',
} as const;
/** The same in a line, where the whole answer was asked for. */
export const QUALITY_LINE = 'Ask with kind quality, or with about opening "quality:", before you design: what an infographic and its motion are held to, honest scales, what reads as generated, media and its rights, how facts are checked across sources, and where a page leads.';
