/** A tap the agent offered, as the curtain takes it (Curtain.tsx Choice). */
export interface Offer { label: string; kind: 'solid' | 'quiet'; say?: boolean; make?: string; href?: string; /** Said again as the person's line: the one that got no answer. */ retry?: string }
/** The part of a turn of the talk (Curtain.tsx Turn) a line from another window fills. */
export interface TalkTurn { step: string; answer?: string; tapped?: boolean; lines?: string[]; waiting?: boolean; choices?: Offer[]; visual?: string }

/** One line of the kept talk (src/model/lines.ts), as a window reads it. */
export interface Heard { n: number; win: string; who: 'me' | 'agent'; text: string; att?: number; tap?: boolean; offers?: string[]; unsure?: string; store?: { url: string; name: string }; visual?: string }

/** This window's id, so the lines it said come back to it without showing twice. */
export const WIN = 'w_' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join('');

/**
 * The agent's words as they show: a paragraph to a bubble, four at most, the last holding the rest (past
 * the fourth, words were lost). A fence is one paragraph, whatever blank lines it holds.
 */
export const paragraphs = (text: string): string[] => {
  const out: string[] = [];
  let fenced = false;
  for (const part of text.split(/(\n{2,})/)) {
    if (/^\n+$/.test(part)) { if (fenced) out[out.length - 1] += part; continue; }
    if (fenced) out[out.length - 1] += part; else out.push(part);
    if (((part.match(/^\s*```/gm) ?? []).length) % 2) fenced = !fenced;
  }
  const kept = out.map((l) => l.trim()).filter(Boolean);
  return kept.length > 4 ? [...kept.slice(0, 3), kept.slice(3).join('\n\n')] : kept;
};

/** The turns of the talk as far as a scope needs them (Curtain.tsx Turn). */
type ScopeTurn = { step: string; answer?: string; waiting?: boolean; making?: unknown; scope?: string; lines?: string[]; choices?: unknown[] };
/**
 * Whether a tiffin turned to may speak first (spec 12-11, baseline 2): only over the talk at rest, the greeting, a question
 * waiting or another tiffin's proposal, nothing answered in it; never over a talk the person is in, a page being made, or joining.
 */
export const scopeMay = (turns: ScopeTurn[]): boolean =>
  turns.length === 1 && !turns[0]!.answer && !turns[0]!.waiting && !turns[0]!.making && (turns[0]!.step === 'home' || turns[0]!.step === 'align' || Boolean(turns[0]!.scope));

/**
 * Where a tiffin turned to speaks (staging 12-11): over a talk at rest (scopeMay), after a finished talk, or in place of
 * another tiffin's proposal nobody answered. Null where a talk is going on in it: mid-answer, making a page, waiting on
 * the agent's own taps, already turned to this tiffin, or a step of joining.
 */
export function scopeAt(turns: ScopeTurn[], tiffin: string): 'over' | 'after' | 'swap' | null {
  if (scopeMay(turns)) return turns[0]!.scope === tiffin ? null : 'over';
  const last = turns.at(-1);
  // Another tiffin's proposal still on its way is replaced, so its answer, when it comes, finds no place under this capsule.
  if (last?.waiting && last.scope) return last.scope === tiffin ? null : 'swap';
  if (!last || last.step !== 'talk' || last.waiting || last.making || last.answer) return null;
  if (last.scope) return last.scope === tiffin ? null : 'swap';
  return last.choices?.length ? null : 'after';
}

/** What the agent offered with its words, as taps: its offers, the way out with them, and a store's own tiffin one tap away. */
export const offered = (r: { offers?: string[]; unsure?: string; store?: { url: string; name: string }; google?: [string, string] }): Offer[] => [
  // Google, in the agent's own words: one tap to connect (the address is the app's, never the model's), one to put it off.
  ...(r.google ? [{ label: r.google[0], kind: 'solid' as const, href: '/auth/google/workspace/start' }, { label: r.google[1], kind: 'quiet' as const }] : []),
  ...(r.offers ?? []).map((label) => ({ label, kind: 'quiet' as const, say: true })),
  ...(r.offers && r.unsure ? [{ label: r.unsure, kind: 'quiet' as const, say: true }] : []),
  ...(r.store ? [{ label: `${r.store.name} tiffin`, kind: 'quiet' as const, make: r.store.url }] : []),
];

/** When the house's day ends: UTC midnight, where the server counts it (src/model/rails/house.ts `day`). */
export const dayEnds = (now: number): number => (Math.floor(now / 86_400_000) + 1) * 86_400_000;

/** When the share is back, as the person's own clock says it: "9:00 AM", and "9:00 AM tomorrow" where that is another day for them. */
function comesBack(now: number, tz?: string): string {
  const at = new Date(dayEnds(now)), zone = tz ? { timeZone: tz } : {};
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', ...zone }).replace(/\s/g, ' ');
  const day = (d: Date): string => d.toLocaleDateString('en-US', zone);
  return day(at) === day(new Date(now)) ? time : `${time} tomorrow`;
}

/**
 * A share of the house used up (owner 12-11): the agent says which one it is, when it is back in the person's clock,
 * and the tap to go on at once on their own ChatGPT where that can be of use (`way`: none yet, signed out by OpenAI,
 * or one that works, which has nothing to offer).
 */
export function limited(share: 'talk' | 'make', way: 'connect' | 'reconnect' | 'none', now: number, tz?: string): { lines: string[]; choices: Offer[] } {
  const back = comesBack(now, tz);
  const what = share === 'talk' ? 'We’ve reached today’s free chat limit.' : 'Today’s free page-making limit is reached.';
  const on = share === 'talk' ? 'to keep going right away' : 'to create more now';
  if (way === 'none') return { lines: [`${what} It resets at ${back}.`], choices: [] };
  const verb = way === 'reconnect' ? 'reconnect' : 'connect';
  const ask = share === 'talk' ? `you can ${verb} your ChatGPT ${on}` : `${verb} your ChatGPT ${on}`;
  return { lines: [`${what} It resets at ${back}, or ${ask}.`], choices: [{ label: way === 'reconnect' ? 'Reconnect ChatGPT' : 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }] };
}

/** Hangul in the last words, or no letters at all and a Korean phone: the talk is Korean. */
export const talksKorean = (said: string, phone: string): boolean => korean(said, phone);
const korean = (said: string, phone: string): boolean => /[가-힣]/.test(said) || (!/\p{L}/u.test(said) && /^ko/i.test(phone));

/** With Hermes silent the first way out is the same line said again; with no model at all, saying it again changes nothing. */
const again = (hermesAway: boolean, said: string, label: string): Offer[] => (hermesAway && said.trim() ? [{ label, kind: 'quiet', retry: said }] : []);

/** Hermes gave no sign for too long (hermes.ts hasGoneQuiet): said once, with the person's line to say again. */
export const hermesSilent = (said: string, phone = typeof navigator === 'undefined' ? '' : navigator.language): { lines: string[]; choices: Offer[] } =>
  korean(said, phone)
    ? { lines: ['지금 Hermes가 답하지 않습니다.'], choices: again(true, said, '다시 시도') }
    : { lines: ['Hermes isn’t answering just now.'], choices: again(true, said, 'Try again') };

/** No model here (no ChatGPT of theirs, no house key): what the agent says, in the state the person is in and the language they spoke, and the way out as a tap. */
export const noModel = (hermesAway: boolean, said = '', phone = typeof navigator === 'undefined' ? '' : navigator.language): { lines: string[]; choices: Offer[] } =>
  korean(said, phone)
    ? { lines: [hermesAway ? '죄송합니다, 지금 Hermes가 답하지 않고, 대신 말할 모델도 없습니다.' : '아직 대신 말할 모델이 없습니다.', 'ChatGPT로 이어갈까요?'], choices: [...again(hermesAway, said, '다시 시도'), { label: 'ChatGPT로 이어가기', kind: 'solid', href: '/auth/chatgpt/start' }] }
    : {
      lines: [hermesAway ? 'I’m sorry, Hermes isn’t answering just now, and I have no model to speak with.' : 'Pardon me, I have no model to speak with yet.', 'Shall I use your ChatGPT?'],
      choices: [...again(hermesAway, said, 'Try again'), { label: 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' }],
    };

/**
 * Lines said in another window join this one's talk as if said here: the person's words answer the last turn, the
 * agent's come as a turn of their own. A turn this window is still waiting on stays last.
 */
export function joined<T extends TalkTurn>(turns: T[], lines: Heard[]): (T | TalkTurn)[] {
  let t: (T | TalkTurn)[] = turns;
  for (const l of lines) {
    const end = t.at(-1);
    const waiting = end?.waiting ? [end] : [];
    const rest = waiting.length ? t.slice(0, -1) : t;
    if (l.who === 'me') {
      const last = rest.at(-1);
      // Said again before any answer: a turn of its own, so the first stays.
      t = last ? [...rest.slice(0, last.answer === undefined ? -1 : rest.length), ...(last.answer === undefined ? [{ ...last, answer: l.text, ...(l.tap ? { tapped: true } : {}) }] : [{ step: 'talk', lines: [], answer: l.text, ...(l.tap ? { tapped: true } : {}) }]), ...waiting] : t;
    } else {
      const choices = offered(l);
      t = [...rest, { step: 'talk', lines: paragraphs(l.text), ...(choices.length ? { choices } : {}), ...(l.visual ? { visual: l.visual } : {}) }, ...waiting];
    }
  }
  return t;
}

/**
 * The talk so far, given back when the app opens (a reload showed only the greeting): it goes under the
 * opening turn, above anything that came back before it (a making card of a run still going). The talk at rest gives way to it.
 */
export function restored<T extends TalkTurn & { making?: unknown }>(turns: T[], lines: Heard[]): (T | TalkTurn)[] {
  // The opening turn is the first that is not a making card (a card kept over a start: talked.ts startOver).
  const at = turns.findIndex((t) => !t.making) + 1;
  if (!lines.length || at <= 0) return turns;
  // The talk at rest (home) is only where a talk begins: with a talk kept, it is that talk that stands, not a greeting above it.
  const rest = turns[at - 1]!.step === 'home' && turns[at - 1]!.answer === undefined;
  const talk = joined<TalkTurn>(rest ? [{ step: 'talk', lines: [] }] : turns.slice(at - 1, at), lines);
  const head = talk[0]!;
  return [...turns.slice(0, at - 1), ...(rest && head.answer === undefined && !head.lines?.length ? talk.slice(1) : talk), ...turns.slice(at)];
}

/**
 * What the way back at the curtain's top left does (six taps to leave a talk). In the guided steps (hello,
 * a store's lead and count) it goes one step back; in free talk, and at the first step, it folds the curtain. Earlier
 * lines are read by scrolling up: the way back never takes them away.
 */
export const backOf = (turns: readonly { step: string }[]): 'step' | 'fold' => (turns.length > 1 && !['talk', 'working'].includes(turns[turns.length - 1]!.step) ? 'step' : 'fold');

/**
 * The talk started over (a new step, or a fold after it ended) keeps a page still being made: its card ticks on to its
 * end, made or failed, ahead of the new step. Before, starting over dropped it, and the run went on unseen (outside
 * review 12-11: "New tiffin" while a page was being made lost its card, and its failure was never shown).
 */
export function startOver<T extends { making?: { made?: unknown; failed?: unknown } }>(turns: T[], next: T): T[] {
  return [...turns.filter((t) => t.making && !t.making.made && !t.making.failed), next];
}

/**
 * The thread the curtain's talk stands in (owner spec 2026-12-13: a tiffin is a channel, each of its pages a thread): on
 * Mine, the page on screen in its tiffin; anywhere else, Home (''). Moving to another page is moving to another talk, and
 * a line heard is shown only in the thread it was said in (`lineThread`, the server's room and thread_page).
 */
export const threadOf = (tab: string, tiffin: string | null | undefined, page: string | undefined): string => (tab === 'mine' && tiffin ? `${tiffin}/${page ?? ''}` : '');
export const lineThread = (l: { room?: string | null; thread?: string | null }): string => (l.room ? `${l.room}/${l.thread ?? ''}` : '');
