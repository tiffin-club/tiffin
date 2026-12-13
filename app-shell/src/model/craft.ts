import { subjectOf } from '../track/track.js';

/*
 * The craft of keeping a talk going (owner 2026-12-09: "사람이 반응이 없으면 망한 것", learn how talk is kept up). What the
 * research says, as the agent is told it and as the code holds it:
 * - Follow-up questions, on what the person just said, are what make people like the one asking: they show listening
 *   (Huang, Yeomans, Brooks, Minson, Gino, "It doesn't hurt to ask", JPSP 2017). Questions that only mirror the same
 *   question back, or switch to oneself, do not.
 * - Engagement peaks just after a topic changes and fades as it is worn; people more often feel they covered too few
 *   topics than too many (Brooks, HBS). A flat talk wants a new angle, not one more question on the old one.
 * - Tapped choices help people go on and act (Milana, Costanza, Fischer, CUI 2023), but a talk of buttons only loses
 *   people, and suggestions that do not fit what they want go unused. So three, now and then, with a way out.
 * The culture of the talk (register, how much is said outright, what silence means) is the market's: src/market/packs.ts.
 */

/** Lines for the agent: constants, the same in every market. */
export const CRAFT = [
  'Keep the talk alive; a person who stops answering is the one way this fails. Each reply ends on an open door: a follow-up on their own words, or a small offer.',
  'Follow up on the exact thing they said (a word, a wish, a doubt) instead of starting your own topic. Never answer a question with the same question back.',
  'Ask at most one question in a reply.',
  'The material carries "pulse", how the person is answering. warm: they ask, ask for more or show delight; go deeper on what they just said. flat: plain answers; change the angle, do not ask more of the same. quiet: a word or a bare yes; ask nothing open, offer three concrete things or simply say what you will put in.',
  'An offer of three goes on the last line by itself, written as » first | second | third, each at most five words, all in the language of your reply. tiffin adds a way out beside them for someone who does not know the field, so never offer one yourself. Offer three when a field first comes up and when the pulse is flat or quiet; not every turn.',
  'When they take the way out, do not ask again: choose for them as a curator and say in one line what you chose and why it is a good place to start.',
];

export type Pulse = 'warm' | 'flat' | 'quiet';

/** A line that only acknowledges: yes, ok, a nod. */
const NOD = /^(ok(ay)?|k|yes|yeah|yep|sure|fine|cool|nice|good|got it|hm+|응+|어|네+|넹|넵|예|ㅇㅇ|ㅇㅋ|그래요?|좋아요?|괜찮아요?|알겠어요?|글쎄요?|음+)[.!~…]*$/i;
/** Signs of a person warming: they ask, ask for more, or show delight. */
const WARM = /[?？]|(^|\s)(what|how|why|which|who|where|can you|could you|more|also|another|love|wow|haha|lol)\b|ㅋㅋ|ㅎㅎ|(^|\s)(와+|오오+|우와)(?=$|[\s~!.…])|대박|신기|궁금|더\s|추가|또\s|해\s?줘|해\s?주세요|알려\s?주|보여\s?주|!/i;

/** How the person is answering, from their own lines of the talk: what the next reply should do with them. */
export function pulse(said: readonly { who: string; text: string; tap?: boolean }[]): Pulse {
  // An offer tapped, the way out included, is a choice made: the person is leaning in.
  if ([...said].reverse().find((s) => s.who === 'me')?.tap) return 'warm';
  const theirs = said.filter((s) => s.who === 'me').map((s) => s.text.replace(/https?:\/\/\S+/g, '').trim()).filter(Boolean);
  const last = theirs[theirs.length - 1];
  if (!last) return 'flat';
  if (WARM.test(last)) return 'warm';
  if (NOD.test(last) || [...last].length <= 3) return 'quiet';
  const before = theirs[theirs.length - 2];
  // Answering at more length than before is warming up; at much less, cooling.
  if (before && last.length >= before.length * 1.5 && last.length > 20) return 'warm';
  if (before && last.length * 3 <= before.length) return 'quiet';
  return 'flat';
}

/** A reply as the app shows it: what is said, and the three things offered with it, if any. */
export interface Offered { text: string; offers?: [string, string, string] }

/** Takes the offer line off the end of a reply. An offer is three short, distinct choices, or it is dropped whole. */
export function offersOf(reply: string): Offered {
  const lines = reply.trim().split('\n');
  const tail = lines[lines.length - 1]?.trim() ?? '';
  if (!tail.startsWith('»')) return { text: reply.trim() };
  const text = lines.slice(0, -1).join('\n').trim();
  const offers = tail.slice(1).split('|').map((o) => o.replace(/\s+/g, ' ').trim());
  const fits = offers.length === 3 && offers.every((o) => o && [...o].length <= 40) && new Set(offers.map((o) => o.toLowerCase())).size === 3;
  return fits ? { text, offers: offers as [string, string, string] } : { text };
}

/** The sign the talk puts before a brief: a line by itself, as ▸ tiffin — what the page holds. */
export const BRIEF = '▸';
/** A reply as the app takes it when it names a page to make: what is said, the page's brief, and the tiffin it goes in. */
export interface Briefed { text: string; brief?: string; into?: string; /** The page open under the talk is made again (↻), not a page added. */ redo?: true }
/** The sign that opens a brief that makes the open page again, changed as the person said (owner 12-13). */
export const REDO = '↻';

const cut = (s: string, n: number): string => [...s.replace(/\s+/g, ' ').trim()].slice(0, n).join('');

/**
 * Takes the brief off a reply wherever its ▸ line stands (a model often puts its » offers after it): the tiffin's name
 * (when named) and one line of what the page will hold. The last ▸ line is the brief; every ▸ line, and the offers after
 * it, leave what is said.
 */
export function briefOf(reply: string): Briefed {
  const lines = reply.trim().split('\n');
  const at0 = lines.map((l) => l.trim().startsWith(BRIEF)).lastIndexOf(true);
  if (at0 < 0) return { text: reply.trim() };
  const tail = lines[at0]!.trim();
  const text = lines.filter((l, i) => !l.trim().startsWith(BRIEF) && !(i > at0 && l.trim().startsWith('»'))).join('\n').trim();
  const line = tail.slice(BRIEF.length), at = line.search(/\s[—|]\s/);
  const into = at > 0 ? cut(line.slice(0, at), 60) : '', said = cut(at > 0 ? line.slice(at + 2) : line, 301);
  const redo = said.startsWith(REDO), brief = cut(redo ? said.slice(REDO.length) : said, 300);
  return brief ? { text, ...(into ? { into } : {}), brief, ...(redo ? { redo: true as const } : {}) } : { text };
}

/**
 * Pages to look at while one is made: the reply's ▹ line, the ids of pages the agent chose from "unseen". Only the ids
 * are read here; the server keeps those that are in what it offered (talk.ts).
 */
export const MEANWHILE = '▹';
export function meanwhileOf(reply: string): { text: string; ids: string[] } {
  const lines = reply.trim().split('\n');
  const i = lines.findIndex((l) => l.trim().startsWith(MEANWHILE));
  if (i < 0) return { text: reply.trim(), ids: [] };
  const text = lines.filter((_, j) => j !== i).join('\n').trim();
  return { text, ids: [...new Set(lines[i]!.trim().slice(MEANWHILE.length).split(/[\s,]+/).filter(Boolean))].slice(0, 6) };
}

/** What the talk asked tiffin to make: a tiffin of one character on one subject, from the reply's ⊕ line. */
export interface ToMake { character: 'tracking' | 'travel'; subject: string }

/** Takes the make line off a reply: ⊕ tracking: AI chips, or ⊕ travel: Lisbon. A line that does not fit is dropped. */
export function makeOf(reply: string): { text: string; make?: ToMake } {
  const lines = reply.trim().split('\n');
  const i = lines.findIndex((l) => l.trim().startsWith('⊕'));
  if (i < 0) return { text: reply.trim() };
  const m = lines[i]!.trim().match(/^⊕\s*(tracking|travel)\s*:\s*(.+)$/i);
  const text = lines.filter((_, j) => j !== i).join('\n').trim();
  const subject = m ? subjectOf(m[2]) : null;
  return m && subject ? { text, make: { character: m[1]!.toLowerCase() as ToMake['character'], subject } } : { text };
}

/** A search the agent asks the server to run on the person's connected Google: the reply's ⌕ line, `⌕ gmail: from:lee newer_than:7d`. */
export interface Look { product: 'gmail'; query: string }

/** Takes the search line off a reply, whether or not it will be run: it is never said. */
export function lookOf(reply: string): { text: string; look?: Look } {
  const lines = reply.trim().split('\n');
  const i = lines.findIndex((l) => l.trim().startsWith('⌕'));
  if (i < 0) return { text: reply.trim() };
  const m = lines[i]!.trim().match(/^⌕\s*gmail\s*:\s*(.+)$/i);
  const query = m ? m[1]!.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  const text = lines.filter((_, j) => j !== i).join('\n').trim();
  return query ? { text, look: { product: 'gmail', query } } : { text };
}

/**
 * The count of the writer's sentences ("문장 1:", "Sentence 2)") is an instruction to the model, never words to the
 * person (staging): where one leaks into a reply, only the label goes, at a line's start or after a full stop.
 */
const LABEL = /(^|\n|[.!?。] )[ \t]*(?:[-*•]\s*)?(?:문장|sentences?|satz|phrase|frase|oración)\s*\d+\s*(?:[:：)\].-]|–|—)\s*/giu;
export const unlabeled = (text: string): string => text.replace(LABEL, '$1');
/** A label begun and not yet finished, while a reply is still coming in. */
const LABEL_OPEN = /^[ \t]*(?:[-*•]\s*)?(?:문장|sentences?|satz|phrase|frase|oración)\s*\d*\s*$/iu;

/**
 * What of a reply still being written may show: what is said, without the lines that start something (⊕, ▸) or offer
 * (»), and without a line until it is plain it is not one of them. The finished reply is read by the functions above.
 */
/**
 * Takes the Google line off a reply: "⊞" and two labels, one to connect and one to put it off, in the person's own
 * language. It is never said. Two short, distinct labels, or the line is dropped whole.
 */
export function googleOf(reply: string): { text: string; google?: [string, string] } {
  const lines = reply.trim().split('\n');
  const i = lines.findIndex((l) => l.trim().startsWith('⊞'));
  if (i < 0) return { text: reply.trim() };
  const text = lines.filter((_, j) => j !== i).join('\n').trim();
  const labels = lines[i]!.trim().slice(1).split('|').map((o) => o.replace(/\s+/g, ' ').trim());
  const fits = labels.length === 2 && labels.every((o) => o && [...o].length <= 30) && labels[0]!.toLowerCase() !== labels[1]!.toLowerCase();
  return fits ? { text, google: labels as [string, string] } : { text };
}

export function shownOf(partial: string): string {
  // A visual is drawn, never shown as words: what follows its fence is not said.
  const s = partial.replace(/^\s+/, '').replace(/(^|\n)[ \t]*`[\s\S]*$/, '');
  if ('You:'.startsWith(s.slice(0, 4)) && s.length < 4) return '';
  const lines = unlabeled(s.replace(/^You:\s*/, '')).split('\n');
  const open = lines.pop() ?? '';
  const sign = (l: string): boolean => /^[⊕▸▹»⌕⊞]/.test(l.trim());
  const kept = lines.filter((l) => !sign(l));
  if (open.trim() && !sign(open) && !LABEL_OPEN.test(open)) kept.push(open);
  return kept.join('\n').trimEnd();
}
