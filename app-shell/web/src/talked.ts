/** A tap the agent offered, as the curtain takes it (Curtain.tsx Choice). */
export interface Offer { label: string; kind: 'solid' | 'quiet'; say?: boolean; make?: string; href?: string; /** Said again as the person's line: the one that got no answer. */ retry?: string }
/** The part of a turn of the talk (Curtain.tsx Turn) a line from another window fills. */
export interface TalkTurn { step: string; answer?: string; tapped?: boolean; lines?: string[]; waiting?: boolean; choices?: Offer[]; visual?: string }

/** One line of the kept talk (src/model/lines.ts), as a window reads it. */
export interface Heard { n: number; win: string; who: 'me' | 'agent'; text: string; att?: number; tap?: boolean; offers?: string[]; unsure?: string; store?: { url: string; name: string }; visual?: string }

/** This window's id, so the lines it said come back to it without showing twice. */
export const WIN = 'w_' + Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[b % 56]).join('');

/** The agent's words as they show: a paragraph to a bubble, four at most. */
export const paragraphs = (text: string): string[] => text.split(/\n{2,}/).map((l) => l.trim()).filter(Boolean).slice(0, 4);

/** What the agent offered with its words, as taps: its offers, the way out with them, and a store's own tiffin one tap away. */
export const offered = (r: { offers?: string[]; unsure?: string; store?: { url: string; name: string } }): Offer[] => [
  ...(r.offers ?? []).map((label) => ({ label, kind: 'quiet' as const, say: true })),
  ...(r.offers && r.unsure ? [{ label: r.unsure, kind: 'quiet' as const, say: true }] : []),
  ...(r.store ? [{ label: `${r.store.name} tiffin`, kind: 'quiet' as const, make: r.store.url }] : []),
];

/**
 * No model answering here (no Hermes of theirs awake, no ChatGPT, no house key): what the agent says in the state the
 * person is in, in the language of their last line, and the ways out as taps. With Hermes silent, the first is to try the
 * same line again.
 */
export const noModel = (hermesAway: boolean, said = ''): { lines: string[]; choices: Offer[] } => {
  const ko = /[\u3131-\u318e\uac00-\ud7a3]/.test(said);
  const chat: Offer = { label: ko ? 'ChatGPT로 이어가기' : 'Use my ChatGPT', kind: 'solid', href: '/auth/chatgpt/start' };
  if (hermesAway) return {
    lines: ko ? ['Hermes가 지금 답하지 않아요.', '다시 시도하시거나, ChatGPT로 이어갈 수 있어요.'] : ['Hermes isn’t answering just now.', 'Try again, or I can run on your ChatGPT.'],
    choices: [{ label: ko ? '다시 시도' : 'Try again', kind: 'quiet', retry: said }, chat],
  };
  return { lines: ko ? ['아직 이야기를 이어갈 모델이 연결되지 않았어요.', 'ChatGPT로 이어갈까요?'] : ['I have no model to talk with yet.', 'Shall I use your ChatGPT?'], choices: [chat] };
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
      t = last ? [...rest.slice(0, -1), { ...last, answer: l.text, ...(l.tap ? { tapped: true } : {}) }, ...waiting] : t;
    } else {
      const choices = offered(l);
      t = [...rest, { step: 'talk', lines: paragraphs(l.text), ...(choices.length ? { choices } : {}), ...(l.visual ? { visual: l.visual } : {}) }, ...waiting];
    }
  }
  return t;
}
