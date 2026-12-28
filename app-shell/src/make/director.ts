import type { Devices, DeviceFix } from './devices.js';
import { ORDER, type Quality, type QualityCheck } from './reads.js';
import type { PacingIssue, Slop } from './slop.js';

/*
 * The picky art director of the handbook (Part 11), for preview_page and for a refusal of publish_page / update_page:
 * a table of the worst problems first, five rows at most, each measured (where it was seen, by how much) and each with
 * the one exact fix — never praise, never a general plea. An agent reads the rows from the top and stops when it has
 * fixed the first: a list of ten is where a page is left as it is.
 *
 * A row is { problem, where, fix } and reads in one line as `problem / where: … / exact fix: …`. The measurements come
 * from the look that already played the page (devices.ts, reads.ts), the gates (verdict.ts), or the page as sent
 * (slop.ts); nothing here is measured again and nothing is invented.
 */
export interface Worst { problem: string; where: string; fix: string }

/** How many rows an answer carries: the handbook's five, worst first. */
export const WORST_MAX = 5;
/** The head of the list in an answer's text. */
export const WORST_HEAD = 'Worst first (measured, at most five — fix in this order):';

/** A measured sentence, "problem: fix", cut into its two halves; one with no fix is both. */
export function splitSays(says: string): { problem: string; fix: string } {
  const i = says.indexOf(': ');
  return i > 0 ? { problem: says.slice(0, i), fix: says.slice(i + 2) } : { problem: says, fix: says };
}

/** Where each quality check was seen, for `where`. */
const QUALITY_WHERE: Record<string, string> = {
  text: 'one phone screen', edges: 'words drawn on the canvas', touch: 'after the drag', leads_on: 'its links',
  unspoken_choice: 'the words on the page', disclosure: 'the paid link', components: 'the declared components',
  motion: 'between the frames seen', sound: 'the whole page', type: 'the declared type sizes',
};
/** The phone's own fix that already says a quality problem, so the same problem is not said twice. */
const SAME_AS_FIX: Record<string, string> = { text: 'TEXT_WALL', motion: 'STILL', touch: 'DEAD_TOUCH' };
/** What a page with no sound at all is told to do (NO_AUDIO_ASSET, src/make/audio.ts): zero-key open TTS or CC0 BGM first; a Web Audio synth is not audio. */
export const NO_AUDIO_FIX = 'bring audio with no key: open-source TTS (Kokoro 82M for EN/JA/ZH; Qwen3-TTS or Piper for Korean and 10+ languages) or CC0 BGM (SFXMint, Uncommon Ear, FreePD, OpenGameArt, ACE-Step 1.5 MIT) as .mp3/.wav/.m4a/.ogg among the page\'s own files, played from the first tap. A Web Audio synth is not counted as audio; an interactive or game work (3D world, game, simulation, tool) is never asked for a recording, and its sound in code or its silence costs it nothing';

/** One device fix as a row: what was measured, on which screen and element, and the exact fix. */
export function worstOfFix(f: DeviceFix): Worst {
  return { problem: `${f.code}: ${f.measured}`, where: `${f.screen}${f.face ? ' ' + f.face : ''}${f.where ? ` · ${f.where}` : ''}`, fix: f.fix };
}

/** A screen's fixes as rows; the phone's own first (the screen the gate holds), those that refuse before the rest. */
export function worstOfDevices(d: Devices | undefined, kinds: readonly ('phone' | 'tablet' | 'web')[] = ['phone']): Worst[] {
  if (!d) return [];
  return kinds.flatMap((k) => d[k].fixes.map(worstOfFix));
}

/** A quality check as a row: the failed ones in the order they spoil a page (reads.ts ORDER). */
export function worstOfQuality(q: Pick<Quality, 'checks' | 'asks'> | undefined, phoneFixes: readonly Worst[] = [], hadAdvice: readonly string[] = []): Worst[] {
  if (!q) return [];
  const skipped = new Set(Object.entries(SAME_AS_FIX).filter(([, code]) => phoneFixes.some((a) => a.problem.startsWith(`${code}:`))).map(([name]) => name));
  const rank = (name: string): number => { const i = ORDER.indexOf(name); return i < 0 ? ORDER.length : i; };
  const noAudio = hadAdvice.some((a) => a.startsWith('NO_AUDIO_ASSET'));
  return [...q.checks]
    .filter((c) => !c.ok && c.name !== 'media' && !skipped.has(c.name) && !(noAudio && c.name === 'sound'))
    .sort((a, b) => rank(a.name) - rank(b.name))
    .map((c: QualityCheck) => {
      const { problem, fix } = splitSays(c.says);
      return { problem: `${c.name}: ${problem}`, where: QUALITY_WHERE[c.name] ?? 'the page', fix };
    });
}

/** What advice lines (NO_AUDIO_ASSET, the three faults, the gates) add: a measured sentence and the fix it names. */
export function worstOfAdvice(lines: readonly string[]): Worst[] {
  return lines.filter(Boolean).map((line) => {
    if (/^NO_AUDIO_ASSET\b/.test(line)) return { problem: line, where: 'the whole page (no audio file, no <audio>)', fix: NO_AUDIO_FIX };
    const { problem, fix } = splitSays(line);
    return { problem, where: 'the page as it played', fix };
  });
}

/** The slop essay as a row. */
export const worstOfSlop = (s: Slop): Worst => ({ problem: `AI_SLOP_ESSAY: ${s.chars.toLocaleString('en-US')} characters of prose over about ${s.screens} phone screens, with no scene and nothing that moves`, where: s.where, fix: s.fix });
/** A Viral Pacing & Retention rule a page breaks (src/make/slop.ts pacingOf), as a row. */
export const worstOfPacing = (p: PacingIssue): Worst => ({ problem: p.problem, where: `${p.where} (pacing)`, fix: p.fix });

/** The rows, in order, no empty one and no repeat, five at most. */
export function worstRows(rows: readonly (Worst | null | undefined)[], most = WORST_MAX): Worst[] {
  const out: Worst[] = [], seen = new Set<string>();
  for (const r of rows) {
    if (!r) continue;
    const key = r.problem.slice(0, 44).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key); out.push(r);
    if (out.length >= most) break;
  }
  return out;
}

/** The list as the answer's text: one numbered row a line, the handbook's `problem / where / exact fix`. */
export function worstLines(rows: readonly Worst[], head = WORST_HEAD): string[] {
  return rows.length ? [head, ...rows.map((r, i) => `${i + 1}. ${r.problem} / where: ${r.where} / exact fix: ${r.fix}`)] : [];
}

/**
 * The director's rows for a page the look already measured: what stops it (a refusal, or the slop essay), the phone's
 * own fixes (those that refuse first), advice no check said (sound, the three faults), the failed checks in the order
 * they spoil a page, the questions its code raises, the Brand Kit's off-token colours and fonts (src/make/branddrift.ts),
 * then what refuses on a tablet, then pacing advice. Five at most.
 */
export function directorRows(input: {
  slop?: Slop | null; refused?: string | null; devices?: Devices;
  quality?: Pick<Quality, 'checks' | 'asks'>; advice?: readonly string[];
  /** A Brand Kit's drift rows (src/make/branddrift.ts), measured from the page's computed styles. */ drift?: readonly Worst[];
  /** Viral Pacing & Retention rules the page breaks (src/make/slop.ts pacingOf), as rows. */ pacing?: readonly PacingIssue[];
}): Worst[] {
  const { slop, refused, devices, quality, advice = [], drift = [], pacing = [] } = input;
  const phone = devices ? devices.phone.fixes.map(worstOfFix) : [];
  const others = devices ? [...devices.tablet.fixes, ...devices.web.fixes].filter((f) => f.refuses).map(worstOfFix) : [];
  const stop: Worst[] = [];
  if (slop) stop.push(worstOfSlop(slop));
  else if (refused) {
    const i = refused.indexOf('; ');
    stop.push(i > 0 ? { problem: refused.slice(0, i), where: 'the page as it played', fix: refused.slice(i + 2) } : { problem: refused, where: 'the page as it played', fix: refused });
  }
  const checks = worstOfQuality(quality, phone, advice);
  const asks: Worst[] = (quality?.asks ?? []).map((a) => ({ problem: a, where: 'its own code', fix: 'settle it in the code it names, and nothing else' }));
  // Off-token rows come after what the phone and the quality checks measured and before pacing advice: a broken layout
  // or a still page is fixed first, and pacing is advice.
  return worstRows([...stop, ...phone, ...worstOfAdvice(advice), ...checks, ...asks, ...drift, ...pacing.map(worstOfPacing), ...others]);
}

/** A fault of a refused page (src/make/hygiene.ts, track/character.ts, make/critic.ts) as a row. */
export function worstOfFault(f: { code: string; at: string; says: string }): Worst {
  const { problem, fix } = splitSays(f.says);
  return { problem: `${f.code}: ${problem}`, where: f.at, fix };
}

/** The same faults in the refusal's own lines: `1. CODE at AT: says` (upload-misses.ts reads the code after the number). */
export function faultLines(faults: readonly { code: string; at: string; says: string }[], most = WORST_MAX): string[] {
  return faults.slice(0, most).map((f, i) => `${i + 1}. ${f.code} at ${f.at}: ${f.says}`);
}
