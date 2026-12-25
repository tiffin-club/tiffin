/*
 * The database has read copies near the people who read it (D1 read replication), a moment behind the original. What everyone
 * sees alike, the Lounge and a maker's page, is read from the nearest. Everything else is read from the original: who is asking,
 * whether a page may play (a stopped link, a deletion, a take-down), what an app may do, and a person's own pages.
 *
 * Someone who just changed something reads the original too for a while (WROTE), so they see it done.
 */
const WROTE = 'tf_wrote', WROTE_S = 60;

/** The database a list for everyone is read from. */
export const near = (request: Request, db: D1Database): D1Database =>
  typeof db.withSession !== 'function' || new RegExp(`(?:^|;\\s*)${WROTE}=1`).test(request.headers.get('cookie') ?? '') ? db : db.withSession('first-unconstrained') as unknown as D1Database;

/** What the app says of its own accord while a page plays: no change a person made. */
const TOLD = /^\/api\/(?:signals$|pages\/[^/]+\/(?:seen|view)$)/;

/** Marks the answer to a change someone made. */
export function wrote(request: Request, answer: Response): void {
  const { pathname } = new URL(request.url);
  if (request.method === 'GET' || request.method === 'HEAD' || !answer.ok || !pathname.startsWith('/api/') || TOLD.test(pathname)) return;
  answer.headers.append('set-cookie', `${WROTE}=1; Path=/api/; Max-Age=${WROTE_S}; HttpOnly; Secure; SameSite=Lax`);
}
