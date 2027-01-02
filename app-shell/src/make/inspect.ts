import { faceFaults, motionFaults, stageFaults, type Fault } from '../track/character.js';
import { gateFaults } from './gate.js';
import { lookAt, machineFaults, oneLine, smokeAt, type Look } from './critic.js';
import { keepable, stopsOf, verdictOf, type Gates } from './verdict.js';
import { orderFaults, type Spec } from './order.js';
import { roomFor, type MembershipEnv } from '../membership/tier.js';
import { looksADay, spendLook } from './held.js';
import { cachedLook, keepLook, lookKey } from './looks.js';
import type { MeterEnv } from './meter.js';
import type { CSideEnv } from './capture.js';
import type { LookFile } from './box.js';
import { uploadSeen, type UploadSeen } from './reads.js';
import { polishOf, type Polish } from './polish.js';
import { devicesOf, type Devices } from './devices.js';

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
 * One gate, every maker (the upload pivot, owner 2026-12-19, POLICY_CHANGELOG.md): a page is refused only for what never
 * plays, and that floor is the same whoever made it: a person, Hermes, a connected app, or tiffin's own maker and keeper.
 * There is no list of makers held to more or to less of it; what is said of the craft beside it is not said to a Featured
 * account (src/page/featured.ts). What `inspect` reads (faces, arrival, calm, a source link, the
 * stage's floor) is advice to whoever sends the page, never a refusal (decision D2). The house's maker still mends its
 * own pages before it sends them (src/make/critic.ts `refine`): that is its own craft, not a gate the others skip.
 */
export type Hold = 'block' | 'advise';
/** How the static floor (`inspect`) holds a page, by its maker: advice, for every maker alike. */
export const heldBy = (_by: string): Hold => 'advise';
/** How the played look holds a page, by its maker: what never plays refuses it, for every maker alike. */
export const playedBy = (_by: string): Hold => 'block';

/**
 * Why a page went up without being played, said to its agent: "unchecked" alone read as a pass, or as something to fix
 * (six heavy works handed over on 12-23 were kept so, and nothing said why). None of it is a fault of the page.
 */
const UNSEEN = {
  person: 'kept without being played first: this person\'s pages were played as often as they may be in one day',
  month: 'kept without being played first: this person\'s works were played as often as they may be this month, or weigh more together than they may. It plays by its link; its check, and the Lounge, wait until there is room',
  silent: 'kept without being played first: tiffin\'s own browser gave no answer for it (it has no GPU, so a heavy 3D work can be too slow for it and quick on a phone). tiffin tries it again by itself, and page_status says how it went',
};
/** Said of a work on its way to the Lounge whose look waits, as its maker has no room for one this month; null where it has. */
export const noRoom = async (env: MeterEnv & MembershipEnv, person: string): Promise<string | null> => (await roomFor(env, person)) ? null : UNSEEN.month + OPEN_IT;
const OPEN_IT = '; nothing is known to be wrong with it, so change nothing for this: ask the person to open it on their phone and see that it plays';

/** What `played` found, and how: `reused` when the same upload was looked at before. */
export interface Played { /** What the look and the text show of slop on a page it let through (src/make/polish.ts), for the quiet return. */ polish?: Polish[]; /** The phone's frames this look shot (JPEG, base64), for the agent; never kept with a look. */ shots?: string[]; faults: Fault[]; /** Of a page it refused, what refused it alone (verdict.ts stopsOf). */ stops?: Fault[]; looked: boolean; gates: Gates; /** Why it was not played, in words for the agent that sent it. */ unseen?: string; /** Not played because its maker's day of looks is spent. */ over?: true; /** It plays on the phone; the other screens have not answered. */ partial?: true; reused?: boolean; /** The first screen the look shot (critic.ts coverOf); never kept with a reused look. */ card?: string; /** Where it has problems on phone, tablet and web, for the agent that sent it (src/make/devices.ts). */ devices?: Devices; /** What the look measured for the quality read (src/make/reads.ts). */ seen?: UploadSeen }

/** A page nobody has played: what its text says of the gates, and nothing of any screen. */
export const unlooked = (html: string): Played => ({ faults: [], looked: false, gates: verdictOf({ html, look: null }), devices: devicesOf(null) });

/**
 * What code can say of whether a page plays, with no browser: the gates its text decides (G1 an import from a host it may not
 * reach, G2 a script that does not parse) refuse it, and what a look at the same html and files found stands (src/make/looks.ts).
 * Null where only playing it says more.
 */
export async function known(env: CSideEnv & MeterEnv, html: string, files: readonly LookFile[]): Promise<Played | null> {
  const read = unlooked(html);
  if (read.gates.g1 === 'fail' || read.gates.g2 === 'fail') return { ...read, faults: read.gates.says.map((says): Fault => ({ code: 'LOOK', at: 'phone', says })) };
  const before = await cachedLook(env.DB, await lookKey(html, files));
  return before && { ...before, reused: true };
}

/**
 * The page played on the phone screens in C-Side, as the house's own are (no model is asked), and judged by the five
 * gates (src/make/verdict.ts): a page a gate fails is told everything the look found, so the agent fixes it in one round.
 * `looked` is false when no eyes are bound, none answered, or the day's looks are spent: the page is then let through on
 * the static gate alone, and its maker marks it unchecked rather than passed.
 *
 * Cheap first, each step only on what passed the one before:
 * 1. what code can say of it (`known`) wakes no box;
 * 2. the phone is played first, alone, and the other screens only when it plays (src/make/critic.ts LookAsk).
 */
export async function played(env: CSideEnv & MeterEnv & MembershipEnv, person: string, html: string, files: readonly LookFile[], box = 'publish-' + person, ask: { /** Already counted in the person's day: another try at the same page. */ paid?: boolean } = {}): Promise<Played> {
  if (!env.CSIDE) return unlooked(html);
  const before = await known(env, html, files);
  if (before) return before;
  if (!ask.paid && !(await roomFor(env, person))) return { ...unlooked(html), unseen: UNSEEN.month + OPEN_IT, over: true };
  if (env.DB && !ask.paid && !(await spendLook(env.DB, person, looksADay(env)))) return { ...unlooked(html), unseen: UNSEEN.person + OPEN_IT, over: true };
  // Where the whole look did not answer, the smoke plays it once for what is never kept (src/make/critic.ts smokeAt).
  const look: Look | null = await lookAt(env, box, html, files, { rest: (phone) => keepable(verdictOf({ html, look: phone }), phone) }) ?? await smokeAt(env, box, html, files);
  if (!look) return { ...unlooked(html), unseen: UNSEEN.silent + OPEN_IT };
  const { card, shots, ...out } = judged(html, files, look);
  // A look that played is kept for the next upload of the same files; not the smoke, nor a pass seen on the phone alone.
  if (!look.smoke && !out.partial) await keepLook(env.DB, await lookKey(html, files), out);
  return { ...out, ...(card ? { card } : {}), ...(shots ? { shots } : {}) };
}

/**
 * What one look says of a page. The gates decide; the agent is told what each gate said and everything else the look
 * found, so it fixes it in one round. Every page is held to what never plays (verdict.ts keepable), whoever made it, and
 * to nothing more.
 */
function judged(html: string, files: readonly LookFile[], look: Look): Played {
  const gates = verdictOf({ html, look }), seen = uploadSeen(look), shots = [look.front, look.back].filter((x): x is string => typeof x === 'string');
  const shown = { looked: !look.smoke, devices: devicesOf(look), ...(seen ? { seen } : {}), ...(look.card ? { card: look.card } : {}), ...(shots.length ? { shots } : {}) };
  if (keepable(gates, look)) return { faults: [], gates, ...shown, ...(look.smoke ? {} : { polish: polishOf(html, files, look) }), ...(look.screens === 1 ? { partial: true as const } : {}) };
  const found = machineFaults(look), told = [...gates.says.filter((x) => !found.includes(x)), ...found];
  // The one line to fix first, as the house's own repair is given it (src/make/critic.ts oneLine): the agent fixes it and sends again.
  const line = oneLine(look) ?? gates.says[0];
  const fault = (says: string): Fault => ({ code: 'LOOK', at: 'phone', says });
  return { faults: told.map(fault), stops: stopsOf(gates, look).map(fault), gates: line ? { ...gates, repair: { line, tried: false, changed: null } } : gates, ...shown };
}
