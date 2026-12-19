/*
 * The curtain is the connection screen (owner 12-19, PRODUCT.md "No agent of our own"): each agent a person can connect to
 * tiffin, with whether it is connected, and one tap to connect it. The state is a shape on its row, never a sentence.
 */
export type Plug = 'on' | 'fix' | 'off';
/** An agent's apps as /api/connectors names them: connected now (`live`) or once. */
export type Seen = { name: string; live: boolean };

/** Connected now, connected once and gone quiet (connect again), or never. */
export function plugOf(seen: RegExp, apps: Seen[]): Plug {
  const mine = apps.filter((a) => seen.test(a.name));
  return mine.some((a) => a.live) ? 'on' : mine.length ? 'fix' : 'off';
}

/** What one tap on a row does: open the agent where it connects (or, connected, a new chat there), copying the address first where that agent cannot take it from a link. */
export function tapOf(a: { add: (url: string) => string; chat: string; copy?: boolean }, plug: Plug, url: string): { open: string; copy?: string } {
  if (plug === 'on') return { open: a.chat };
  return a.copy ? { open: a.add(url), copy: url } : { open: a.add(url) };
}

/** The steps of making an account (sign in, birth date, agreement, tone, likes): the curtain still walks a person through these. */
export const ACCOUNT = ['hello', 'test', 'born', 'young', 'agree', 'tone', 'about'];

/** What the curtain shows of the talk: the account steps while a person is making one, else the connection screen alone. */
export function curtainTurns<T extends { step: string }>(turns: T[]): (T | { step: 'connect' })[] {
  const end = turns.at(-1);
  return end && ACCOUNT.includes(end.step) ? turns.filter((t) => ACCOUNT.includes(t.step)) : [{ step: 'connect' }];
}
