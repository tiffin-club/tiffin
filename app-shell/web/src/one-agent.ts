/*
 * A new account brings one agent before it goes on (owner 2026-12-27: "at least one agent has to be connected"). Whoever
 * was here before is asked nothing (src/account/auth.ts needsAgent), and a work opened by its link is looked at first.
 */
export const bringsOne = (p: { needsAgent?: boolean; /** Still on the work a link brought them to. */ guest: boolean; /** Joining, or already on the agents' line, in the curtain. */ curtain: string; /** Their own page, where they sign out, delete the account or read what is kept. */ profile: boolean }): boolean =>
  Boolean(p.needsAgent) && !p.guest && p.curtain === 'closed' && !p.profile;

/** Whoever has none left is brought to connecting as they speak to a work, with the work and what they said kept under it. `ais`: null until they are read. */
export const noneLeft = (p: { /** They spoke, or asked to connect. */ bringing: boolean; person: boolean; ais: readonly unknown[] | null; /** Where Hermes hears them, none is missing. */ withHermes: boolean }): boolean =>
  p.bringing && p.person && !p.withHermes && p.ais !== null && !p.ais.length;
