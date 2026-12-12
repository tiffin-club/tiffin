import { faceFaults, motionFaults, stageFaults, type Fault } from '../track/character.js';
import { gateFaults } from './gate.js';
import { lookAt, machineFaults, unkeepable, type Look } from './critic.js';
import { orderFaults, type Spec } from './order.js';
import { spendLook } from './held.js';
import type { CSideEnv } from './capture.js';

/*
 * The one gate (owner 2026-12-12: whichever way a page is made, the house's maker, a person's ChatGPT plan, Hermes or a
 * connected app, it passes the same check and is fixed by the same loop). `inspect` says what a page must have before it
 * is kept, with no model: its faces, its arrival and its calm, the stage's floor, and the taps that do nothing. A page
 * made to a work order is held to the order for what the order decides (src/make/order.ts); a page made to none is held
 * to the whole floor. Nobody else composes a floor of their own (tests/inspect.test.ts reads the source).
 *
 * The loop that mends what it finds is src/make/critic.ts `refine` for the house, which fixes the page itself. An outside
 * agent is its own fixer: `held` says whose page is held at publishing, which sends it back with these faults, in the
 * words the builder fixes them by, and the agent publishes again.
 */
export function inspect(html: string, order: Spec | null = null): Fault[] {
  const out: Fault[] = order
    // The order decides whether a page moves; the calm half of the floor holds whatever it says.
    ? [...orderFaults(order, html).map((says): Fault => ({ code: 'OFF_ORDER', at: 'order', says })),
       ...motionFaults(html).filter((f) => f.code === 'NO_CALM').map((f): Fault => ({ ...f, says: 'the page moves, so it has a prefers-reduced-motion rule that shows the final state at once' }))]
    : motionFaults(html);
  out.push(...stageFaults(html), ...gateFaults(html));
  if (!order) out.push(...faceFaults(html));
  return out.filter((f, i, all) => all.findIndex((g) => g.code === f.code && g.at === f.at && g.says === f.says) === i);
}

/** What the finished page does not keep of its work order, and of the floor, each as the builder can fix it. */
export const breaks = (spec: Spec, html: string): string[] => inspect(html, spec).map((f) => f.says).slice(0, 12);

/**
 * Whose page is held to the gate where it is published: a page an outside agent wrote (Hermes, a connected app). The
 * house's own pages are held before they are kept (src/page/make.ts), and a person's own page is theirs as it is.
 */
export const held = (by: string): boolean => by === 'hermes' || by.startsWith('app:');

/**
 * The page played on four phone screens in C-Side, as the house's own are (no model is asked): what a machine finds that a
 * page is never kept with (it throws, an empty box or canvas, a broken picture), told with everything else it found so the
 * agent fixes it in one round. No eyes bound, none that answers, or the day's looks spent, and the page is let through.
 */
export async function played(env: CSideEnv & { DB?: D1Database }, person: string, html: string, files: readonly { name: string; base64: string; type?: string }[]): Promise<Fault[]> {
  if (!env.CSIDE || (env.DB && !(await spendLook(env.DB, person)))) return [];
  const look: Look | null = await lookAt(env, 'publish-' + person, html, files);
  return look && unkeepable(look) ? machineFaults(look).map((says): Fault => ({ code: 'LOOK', at: 'phone', says })) : [];
}
