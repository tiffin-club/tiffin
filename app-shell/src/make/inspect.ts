import { faceFaults, motionFaults, stageFaults, type Fault } from '../track/character.js';
import { gateFaults } from './gate.js';
import { lookAt, machineFaults, oneLine, smokeAt, type Look } from './critic.js';
import { keepable, ownKeepable, verdictOf, type Gates } from './verdict.js';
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
 * How a page is held to the gate where it is published. The house's own pages are held before they are kept
 * (src/page/make.ts) and a person's own page is theirs as it is: no hold. A page from Hermes or a connected app is sent
 * back with its faults ('block'), each in the words the builder fixes it by (owner spec 12-13: a text-only or frozen
 * page from an app was being kept with advice nobody read). 'advise' stays for a hold that keeps and tells.
 */
export type Hold = 'block' | 'advise';
export const heldBy = (by: string): Hold | null => (by === 'hermes' || by.startsWith('app:') ? 'block' : null);

/**
 * How the played look (the five gates, src/make/verdict.ts) holds a page where it is published. A person's own page is
 * played too (owner 12-16: an upload that drew nothing or threw was kept as done): it is held to what the phone measured,
 * never to the house's static floor above, which is the agents' (`heldBy`). The house's own pages are played in their make.
 */
export const playedBy = (by: string): Hold | null => (by === 'person' ? 'block' : heldBy(by));

/**
 * The page played on four phone screens in C-Side, as the house's own are (no model is asked), and judged by the five
 * gates (src/make/verdict.ts): a page a gate fails is told everything the look found, so the agent fixes it in one round. `looked` is false when no eyes are bound, none answered, or the day's looks are spent: the
 * page is then let through on the static gate alone, and its maker marks it unchecked rather than passed.
 */
export async function played(env: CSideEnv & { DB?: D1Database }, person: string, html: string, files: readonly { name: string; base64: string; type?: string }[], own = false): Promise<{ faults: Fault[]; looked: boolean; gates: Gates }> {
  if (!env.CSIDE || (env.DB && !(await spendLook(env.DB, person)))) return { faults: [], looked: false, gates: verdictOf({ html, look: null }) };
  // Where the whole look did not answer, the smoke plays it once for what is never kept (src/make/critic.ts smokeAt).
  const look: Look | null = await lookAt(env, 'publish-' + person, html, files) ?? await smokeAt(env, 'publish-' + person, html, files);
  const gates = verdictOf({ html, look });
  if (!look) return { faults: [], looked: false, gates };
  // The gates decide; the agent is told what each gate said and everything else the look found, so it fixes it in one round.
  // A person's own page is held only to what is never kept (verdict.ts ownKeepable); every other page to all five gates.
  if (own ? ownKeepable(gates, look) : keepable(gates)) return { faults: [], looked: !look.smoke, gates };
  const found = machineFaults(look), told = [...gates.says.filter((x) => !found.includes(x)), ...found];
  // The one line to fix first, as the house's own repair is given it (src/make/critic.ts oneLine): the agent fixes it and sends again.
  const line = oneLine(look) ?? gates.says[0];
  return { faults: told.map((says): Fault => ({ code: 'LOOK', at: 'phone', says })), looked: !look.smoke, gates: line ? { ...gates, repair: { line, tried: false, changed: null } } : gates };
}
