import { fatal, firstFatal, machineFaults, screenFault, unkeepable, VIEWPORTS, type Look } from './critic.js';
import { externalImports, scriptFaults } from './scripts.js';
import { bareThree } from '../play/three.js';
import { granted, SCRIPT_HOSTS } from '../play/serve.js';

/*
 * The five gates a made page is judged by, in one place (spec G1~G5, 2026-12-16: a 3D page that drew nothing passed
 * every check and was kept as done). Each gate is judged from what a machine measured, never by a model:
 * - G1 bundle: the page reaches no site it may not reach when it plays;
 * - G2 boot: every script parses, and nothing is thrown as it plays;
 * - G3 pixels: the face's main canvas is drawn, at the phone's pixels and not one tone; a page with no canvas moves
 *   and shows something; no box stands empty and no picture is broken;
 * - G4 two faces: the back turns, is used, and the front rests behind it;
 * - G5 the 390 by 844 screen: nothing is under the app, off the side, or over the title.
 * A gate with no eyes on it is 'unchecked', never 'pass': the card writes no tick it did not measure. G1 is read from
 * the page's own text where no box logged what it reached for. G4 says 'unchecked' until the owner decides whether a page
 * of one face is refused (spec §8-1; the connector's guide asks for one face since 12-15).
 * Only the server judges; the app reads the words (web/src/doing.ts).
 */
export type Gate = 'g1' | 'g2' | 'g3' | 'g4' | 'g5';
export type Verdict = 'pass' | 'fail' | 'unchecked';
export const GATES = ['g1', 'g2', 'g3', 'g4', 'g5'] as const;

export interface Gates {
  g1: Verdict; g2: Verdict; g3: Verdict; g4: Verdict; g5: Verdict;
  /** One line for each gate that failed, in the builder's own words (what to change). At most 5. */
  says: string[];
  /** The one-line repair this page was given, and whether the screen changed after it. */
  repair?: { line: string; tried: boolean; changed: boolean | null };
  /** The 390 by 844 front and back as the gate last shot them (base64 JPEG), for the evidence gate. */
  shots?: { front?: string; back?: string };
  at: number;
}

/** No gate failed: what tiffin's own maker repairs its page toward before it uploads it, as any careful maker may. Never what decides keeping. */
export const clean = (g: Gates): boolean => !GATES.some((k) => g[k] === 'fail');
/** A face with nothing at all on it. */
const bare = (d: { kind: string; px: string }): boolean => d.kind === 'EMPTY_SCREEN' && /^0(\.0+)?% /.test(d.px);
/**
 * Whether a page may be kept, whoever made it: a person's upload, tiffin's own maker or Hermes (owner 12-16; one standard,
 * 12-21, after #825 held the house's own pages to more: "what is safe, what plays and what a finger does are checked the same
 * for everyone, with no list of exceptions", CLAUDE.md). Only what is never kept refuses it, a reach outside (G1), a throw, a canvas that drew
 * nothing or an empty box (critic.ts unkeepable), or a face with nothing at all on it. The motion and layout rules (a
 * still front, a sparse screen, G5) are recorded on it and said as advice, not held to: a plain page of text failed them
 * (tools/smoke/gate.mjs, 12-16).
 */
export const keepable = (g: Gates, look: Look | null): boolean => g.g1 !== 'fail' && g.g2 !== 'fail'
  && !(look && (unkeepable(look, OWN_PLAYS) || (look.defects ?? []).some(bare)));
/** Why a page is not kept, and nothing else the look found: the lines of what `keepable` refuses. Empty where it is kept. */
export const stopsOf = (g: Gates, look: Look | null): string[] => [...new Set([
  ...g.says.slice(0, Number(g.g1 === 'fail') + Number(g.g2 === 'fail')),
  ...(look ? machineFaults({ frameMs: null, errors: look.errors, voids: look.voids, defects: (look.defects ?? []).filter((d) => bare(d) || (fatal(d) && !OWN_PLAYS.includes(d.kind))) }) : []),
])];
/**
 * What plays all the same (12-21, Deep Time refused for it): a main canvas drawn under its box's resolution is soft, not
 * broken. It fails G3 and is said as advice, on every page alike.
 */
export const OWN_PLAYS = ['CANVAS_SCALE'];
/** The gates that failed, for the card and the log: [] when none did. */
export const failed = (g: Gates): Gate[] => GATES.filter((k) => g[k] === 'fail');

/** A page that draws: a canvas in its markup, or one its script makes (three.js makes its own). */
const DRAWS = /<canvas\b|getContext\s*\(|WebGLRenderer|createElement\(\s*["']canvas["']\)/i;
const PHONE = VIEWPORTS[0].name;

const ORIGIN_FREE = /^(data:|blob:|about:)/;
/**
 * Where a page may reach when it plays: its own origin, and the library hosts its CSP grants (src/play/serve.ts), which
 * the makers are told to load from. Anything else is refused where the page plays, so the page waits on it in vain.
 * Whether the granted hosts are left too (every library inline, or the app's own files) is the owner's (spec §8-2).
 */
/** What the page reached for that it may not reach when it plays. */
export const outside = (asked: readonly string[] = []): string[] => asked.filter((u) => !ORIGIN_FREE.test(u) && !granted(u));
const host = (u: string): string => { try { return new URL(u).host; } catch { return u.slice(0, 60); } };

/** G1: what the page's scripts import from the web (its text), and what it reached for as it played (the box's log). */
function bundle(html: string, look: Look | null): [Verdict, string?] {
  const url = externalImports(bareThree(html)).find((u) => !granted(u));
  if (url) return ['fail', `a script imports ${url} from the web; a page reaches only ${SCRIPT_HOSTS.join(', ')} when it plays, so load it from one of them or inline it, and change nothing else`];
  const out = outside(look?.asked);
  if (out.length) return ['fail', `the page reached outside itself as it played: ${[...new Set(out.map(host))].slice(0, 3).join(', ')}; a page reaches only ${SCRIPT_HOSTS.join(', ')} when it plays, so inline what it loads from there, and change nothing else`];
  return ['pass'];
}

/** G2: a script that does not parse, or what the page threw; the first, in one line. */
function boot(html: string, look: Look | null): [Verdict, string?] {
  const bad = scriptFaults(html)[0];
  if (bad) return ['fail', bad.says];
  if (!look) return ['unchecked'];
  return look.errors[0] ? ['fail', `the page throws: ${look.errors[0]}`] : ['pass'];
}

/** G3: what the phone saw drawn. The smoke measures only what is never kept, so it can fail this gate, never pass it. */
function pixels(html: string, look: Look | null): [Verdict, string?] {
  if (!look) return ['unchecked'];
  const dead = firstFatal(look.defects);
  if (dead) return ['fail', machineFaults({ frameMs: null, errors: [], defects: [dead] })[0]];
  if (look.voids?.length) return ['fail', machineFaults({ frameMs: null, errors: [], voids: look.voids.slice(0, 1) })[0]];
  if (look.smoke) return ['unchecked'];
  if (!DRAWS.test(html)) {
    if (look.still) return ['fail', machineFaults({ frameMs: null, errors: [], still: true })[0]];
    const empty = (look.defects ?? []).find((d) => d.kind === 'EMPTY_SCREEN' && d.at.includes(PHONE));
    if (empty) return ['fail', machineFaults({ frameMs: null, errors: [], defects: [empty] })[0]];
  }
  return ['pass'];
}

/** G5: what the 390 by 844 screen shows wrong on either face; the smoke does not measure it. */
function screen(look: Look | null): [Verdict, string?] {
  if (!look || look.smoke) return ['unchecked'];
  const bad = (look.defects ?? []).find(screenFault);
  return bad ? ['fail', machineFaults({ frameMs: null, errors: [], defects: [bad] })[0]] : ['pass'];
}

/** The five gates for a page and its look (null: no eyes answered). */
export function verdictOf(input: { html: string; look: Look | null; now?: number }): Gates {
  const [g1, s1] = bundle(input.html, input.look), [g2, s2] = boot(input.html, input.look), [g3, s3] = pixels(input.html, input.look), [g5, s5] = screen(input.look);
  const says = [s1, s2, s3, s5].filter((s): s is string => !!s).map((s) => s.replace(/\s+/g, ' ').slice(0, 300));
  return { g1, g2, g3, g4: 'unchecked', g5, says, at: input.now ?? Date.now() };
}
