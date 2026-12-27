/*
 * A new account brings one agent before it goes on (owner 2026-12-27: "at least one agent has to be connected"). Whoever
 * was here before is asked nothing (src/account/auth.ts needsAgent), and a work opened by its link is looked at first.
 */
export const bringsOne = (p: { needsAgent?: boolean; /** Still on the work a link brought them to. */ guest: boolean; /** Joining, or already on the agents' line, in the curtain. */ curtain: string; /** Their own page, where they sign out, delete the account or read what is kept. */ profile: boolean }): boolean =>
  Boolean(p.needsAgent) && !p.guest && p.curtain === 'closed' && !p.profile;
