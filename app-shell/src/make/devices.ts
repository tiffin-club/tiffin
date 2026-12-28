import { FIX_SAYS, fatal, VIEWPORTS, WIDE, WIDE_NAME, WIDE_SPAN_MIN, type Look } from './critic.js';
import type { Defect } from './geometry.js';
import { LEANS, LEANS_FIX } from './lean.js';
import { OWN_PLAYS } from './verdict.js';

/*
 * Where a page has problems, by kind of screen, for the agent that sent it (owner 2026-12-19: telling which of phone,
 * tablet and web is wrong is the connector's floor duty, and what it advises goes only to whoever uploaded). Read from
 * the look the gate already played (src/make/critic.ts lookAt), with no model and nothing new measured: each screen's
 * layout defects, the phone's own measures (what it threw, a front that stood still, a drag that changed nothing, the
 * frame time) and the wide screen's spread. It decides nothing: keeping is verdict.ts `keepable`, and `refuses` only
 * says which of these that rule refuses, so the agent fixes those first.
 *
 * Each fix is one thing to change: its code, the screen and face it was seen on, the element, what was measured, the
 * page's own CSS there, and how to fix it. Each also names the axis it bears on (point, alive, framing, craft, motion),
 * so an agent can read the list as a rubric. A screen kind that was not played says 'unchecked', never 'ok'.
 */
export type DeviceKind = 'phone' | 'tablet' | 'web';
export type Axis = 'point' | 'alive' | 'framing' | 'craft' | 'motion';
export const AXES: readonly Axis[] = ['point', 'alive', 'framing', 'craft', 'motion'];
export type Mark = 'ok' | 'fix' | 'unchecked';

export interface DeviceFix {
  code: string; screen: string; face: 'front' | 'back' | null;
  /** The element (tag#id or tag.class, and its first words), or null for the page as a whole. */
  where: string | null;
  measured: string; css: string | null; fix: string; axis: Axis;
  /** Refused at publishing for this (verdict.ts keepable): fix these first. */
  refuses: boolean;
}
export interface DeviceVerdict { verdict: Mark; screens: string[]; fixes: DeviceFix[] }
export interface Devices { phone: DeviceVerdict; tablet: DeviceVerdict; web: DeviceVerdict; axes: Record<Axis, Mark> }

/** The screens of each kind, by the names the look gives them (critic.ts VIEWPORTS, WIDE). */
export const SCREENS: Record<DeviceKind, readonly string[]> = {
  phone: [VIEWPORTS[0].name, VIEWPORTS[1].name],
  tablet: [VIEWPORTS[2].name, VIEWPORTS[3].name, VIEWPORTS[4].name],
  web: [WIDE_NAME],
};
const KINDS: readonly DeviceKind[] = ['phone', 'tablet', 'web'];
export const kindOf = (screen: string): DeviceKind | null => KINDS.find((k) => SCREENS[k].includes(screen)) ?? null;

/** What each layout defect bears on. */
export const AXIS: Record<string, Axis> = {
  TEXT_WALL: 'point', EMPTY_SCREEN: 'framing', OFF_SCREEN: 'framing', H_OVERFLOW: 'framing', V_OVERFLOW: 'framing',
  IMG_CROPPED: 'framing', CHROME: 'framing', ELSEWHERE: 'framing', TEXT_OVERLAP: 'craft', TEXT_CLIPPED: 'craft',
  WORD_BROKEN: 'craft', LOW_CONTRAST: 'craft', IMG_BROKEN: 'craft', CANVAS_SCALE: 'craft', GLASS: 'craft',
  CANVAS_BLANK: 'alive', CANVAS_FLAT: 'alive', [LEANS]: 'framing',
};
/** How to fix the defects FIX_SAYS has no line for. */
const MORE_SAYS: Record<string, string> = {
  TEXT_CLIPPED: 'let the line wrap or give its box room: no fixed width, height or overflow: hidden on a box of words, and no ellipsis or line clamp on what the person must read',
  EMPTY_SCREEN: 'fill the screen with the subject: size the work to the viewport (100vw, 100dvh, or a grid that spans it) rather than a fixed column',
  IMG_CROPPED: 'show the picture whole where most of it is cut: object-fit: contain, or a box with the picture\'s own aspect ratio at this width',
  LOW_CONTRAST: 'lay a scrim under the words, or give them a shadow, so they stand 3:1 or more against the picture behind them',
  WORD_BROKEN: 'set word-break: keep-all with overflow-wrap: break-word on its text',
  [LEANS]: LEANS_FIX,
  TEXT_WALL: 'say less on one screen: keep the point, and move the rest behind a tap, a turn or a scroll inside the card',
};
/** On a screen wider than the phone the same defect is fixed for that width. */
const WIDER = ' at this width: give it a media query (min-width) or a size in vw or clamp(), so it fits the wider screen too';

const fixOf = (d: Defect, screen: string, face: 'front' | 'back' | null): DeviceFix => {
  const kind = kindOf(screen);
  const base = FIX_SAYS[d.kind] ?? MORE_SAYS[d.kind] ?? 'change what the measure names, and nothing else';
  return {
    code: d.kind, screen, face, where: d.selector || null, measured: d.px, css: d.css || null,
    fix: kind && kind !== 'phone' && AXIS[d.kind] === 'framing' ? base + WIDER : base,
    // What keeping refuses (verdict.ts keepable): never the web's, which decides nothing, nor what plays all the same.
    axis: AXIS[d.kind] ?? 'craft', refuses: kind !== 'web' && !OWN_PLAYS.includes(d.kind) && fatal(d),
  };
};

/** One defect seen on several screens ("iPhone 16 front, iPad upright back") as one fix for each screen it was seen on. */
function spread(d: Defect): DeviceFix[] {
  const seen = new Map<string, DeviceFix>();
  for (const at of d.at.split(', ')) {
    const face = at.endsWith(' back') ? 'back' : at.endsWith(' front') ? 'front' : null;
    const screen = face ? at.slice(0, -(face.length + 1)) : at;
    if (!kindOf(screen) || seen.has(screen)) continue;
    seen.set(screen, fixOf(d, screen, face));
  }
  return [...seen.values()];
}

/** The phone's own measures, which are not layout: each is said once, on the first phone. */
function phoneOwn(look: Look, frameMs = 11): DeviceFix[] {
  const at = VIEWPORTS[0].name, own = (code: string, measured: string, fix: string, axis: Axis, refuses: boolean, where: string | null = null): DeviceFix =>
    ({ code, screen: at, face: 'front', where, measured, css: null, fix, axis, refuses });
  return [
    ...look.errors.slice(0, 2).map((e) => own('THROWS', e.slice(0, 200), 'fix what the page throws, at the line named; nothing else plays until it does not throw', 'craft', true)),
    ...(look.voids ?? []).slice(0, 2).map((v) => own('VOID', v.slice(0, 200), 'fill the box with what it was meant to hold (a photograph, a drawn chart or scene, real words) or take it out', 'craft', true)),
    ...(look.still ? [own('STILL', 'the screen at 6 s is the same as at 1.5 s', 'let something of the subject move in every second, and stop it under prefers-reduced-motion', 'motion', false)] : []),
    ...(look.dead ? [own('DEAD_TOUCH', 'a drag across the largest touchable part changed nothing on the screen', 'make what takes touch follow the finger at once and settle with a spring or inertia', 'alive', false)] : []),
    ...(look.frameMs !== null && look.frameMs > frameMs ? [own('SLOW_FRAME', `${look.frameMs} ms of the page's own work per frame at the 95th percentile, over ${frameMs} ms (measured with no GPU)`, 'build geometry, materials and gradients once, never inside a frame', 'motion', false)] : []),
  ];
}

const none = (): DeviceVerdict => ({ verdict: 'unchecked', screens: [], fixes: [] });

/**
 * The look as the agent reads it, by kind of screen. `played` names the kinds that were played: a look that played only
 * the phone (an upload whose phone failed, critic.ts `screens: 1`) leaves tablet and web unchecked; the smoke measures
 * only what is never kept, so its phone says what it found and never 'ok'. No look: every kind unchecked.
 */
export function devicesOf(look: Look | null, played: readonly DeviceKind[] = look ? (look.screens === 1 || look.smoke ? ['phone'] : KINDS) : [], screens: Partial<Record<DeviceKind, readonly string[]>> = {}): Devices {
  const out: Record<DeviceKind, DeviceVerdict> = { phone: none(), tablet: none(), web: none() };
  if (look) {
    const fixes = [...phoneOwn(look), ...(look.defects ?? []).flatMap(spread), ...(look.web ?? []).flatMap(spread)];
    if (look.wide && look.wide.span < WIDE_SPAN_MIN) fixes.push({
      code: 'WIDE_COLUMN', screen: WIDE_NAME, face: 'front', where: null,
      measured: `the front shows something only from x ${look.wide.from} to x ${look.wide.to}, ${Math.round(look.wide.span * 100)}% of the ${WIDE.width} px width`,
      css: null, fix: 'compose the front for the width too (a media query), setting its pictures, type and moving parts across the screen, not a phone column on one side', axis: 'framing', refuses: false,
    });
    for (const k of KINDS) {
      const mine = fixes.filter((f) => kindOf(f.screen) === k).sort((a, b) => Number(b.refuses) - Number(a.refuses)).slice(0, 8);
      const was = played.includes(k);
      out[k] = { verdict: mine.length ? 'fix' : was && !(k === 'phone' && look.smoke) ? 'ok' : 'unchecked', screens: was ? [...(screens[k] ?? SCREENS[k])] : [], fixes: mine };
    }
  }
  const all = KINDS.flatMap((k) => out[k].fixes), any = KINDS.some((k) => out[k].verdict !== 'unchecked');
  // Point is read only as a wall of text: a page with none is not shown to make its point, so it stays unchecked.
  const axes = Object.fromEntries(AXES.map((a) => [a, all.some((f) => f.axis === a) ? 'fix' : any && a !== 'point' ? 'ok' : 'unchecked'])) as Record<Axis, Mark>;
  return { ...out, axes };
}

/** The same, in lines for an agent whose app reads only the text: one per kind, then each fix. */
export function devicesSaid(d: Devices): string {
  const kinds = KINDS.map((k) => `${k} ${d[k].verdict}${d[k].fixes.length ? ` (${d[k].fixes.length})` : ''}`).join(', ');
  const lines = KINDS.flatMap((k) => d[k].fixes.map((f) => `- ${k}, ${f.screen}${f.face ? ` ${f.face}` : ''}: ${f.code}${f.where ? ` at ${f.where}` : ''}, ${f.measured}${f.refuses ? ' (refuses)' : ''}; fix: ${f.fix}`));
  return [`By screen (also in structuredContent.devices): ${kinds}.`, ...lines].join('\n');
}
