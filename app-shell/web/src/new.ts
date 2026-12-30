import type { Kind } from '../../src/page/kinds.js';
import type { Goes } from './agents.js';

/* New (New.tsx): what is said to an AI of the person's own, where it went, and what came of it. */

/** A line for each kind, as a person would say it: one thing, with what it is like to have it. In the language they speak with their AI. */
const IDEAS: Record<Kind, [string, string]> = {
  games: ['A small game I can finish while the kettle boils', '물이 끓는 동안 한 판 끝나는 작은 게임'],
  vfx: ['A night sky I can stir with one finger', '손가락 하나로 저을 수 있는 밤하늘'],
  architecture: ['A house by the sea I can walk through', '걸어서 둘러볼 수 있는 바닷가 집'],
  motion: ['My week, told in thirty seconds of moving type', '움직이는 글자로 30초에 담은 나의 한 주'],
  carousels: ['Five slides on something I know well', '내가 잘 아는 것 하나를 다섯 장으로'],
  opensource: ['Something to play with, made with three.js', 'three.js로 만든, 가지고 놀 수 있는 것'],
};
export const ideaOf = (k: Kind, ko: boolean): string => IDEAS[k][ko ? 1 : 0];
/** What the AI is given: the words, and where it goes. */
export const lineFor = (words: string, ko: boolean): string => (ko ? `만들어서 tiffin에 올려 줘: ${words}` : `Make this and put it on tiffin: ${words}`);
/** A new talk at the AI, with the line in its composer where its address takes one. */
export const opensAt = (g: Goes, text: string): string => (g.id === 'claude' ? `${g.to}?q=${encodeURIComponent(text)}` : g.to);
/** The picture that stands for a kind: the first that has one. */
export const turnsOf = <T extends { cover?: string }>(of: readonly T[]): T | undefined => of.find((p) => p.cover) ?? of[0];

const ITS: Record<string, RegExp> = { chatgpt: /chatgpt|openai/i, claude: /^claude(?!.?code)/i, gemini: /gemini/i, grok: /grok|xai/i, codex: /codex/i, code: /claude.?code/i };
/** The name it is connected by, where it is: an app of the same house that works elsewhere is another. */
export const onIn = (g: Goes, ins: readonly { name: string; live: boolean }[]): string | null => ins.find((a) => a.live && ITS[g.id]!.test(a.name) && !(g.id === 'chatgpt' && /codex/i.test(a.name)))?.name ?? null;

/** What was sent last: the words, where to, and what was theirs before; `by`, the AI that has it. */
export interface Sent { words: string; to: string; at: number; had: string[]; by?: string }
const KEY = 'tiffin.new', DAY = 86_400_000;
export function keptNew(store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage, now = Date.now()): Sent | null {
  try { const s = JSON.parse(store?.getItem(KEY) ?? 'null') as Sent | null; return s && typeof s.words === 'string' && typeof s.to === 'string' && Array.isArray(s.had) && now - s.at < DAY ? s : null; } catch { return null; }
}
export function keepNew(s: Sent | null, store: Pick<Storage, 'setItem' | 'removeItem'> | undefined = globalThis.localStorage): void {
  try { if (s) store?.setItem(KEY, JSON.stringify(s)); else store?.removeItem(KEY); } catch { /* it is only not remembered */ }
}
/** The work that came of it: one of their own that was not there as it was sent. */
export const madeIn = <T extends { id: string }>(s: Sent, mine: readonly T[]): T | null => mine.find((p) => !s.had.includes(p.id)) ?? null;
