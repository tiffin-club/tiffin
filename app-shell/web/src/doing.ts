/** The steps a making card reads, as the run tells them (api.ts MakingStep); kept here so tests read it without the app's fetch. */
type MakingStep = ({ step: 'tiffin' | 'search' | 'read' | 'pictures' | 'check' | 'item' | 'unchecked' } & Record<string, unknown>) | { step: 'write'; chars: number; at?: number } | { step: 'stage'; stage: 'design' | 'build' | 'look' | 'fix'; round?: number; of?: number; at?: number };

const k = (chars: number): string => `${(chars / 1000).toFixed(1)}k`;
const STAGE = { design: 'Designing the page', build: 'Building the page', look: 'Checking the screen', fix: 'Refining the details' } as const;
const WROTE = { design: 'Designing', build: 'Building', look: 'Checking', fix: 'Refining' } as const;

/**
 * What the making card says the run is doing: the stage it is in, from the last step told (staging 2026-12-10: the card
 * said "Writing · 3.4k" for minutes while the page was designed and built in silence). A stage's round shows as 1/3,
 * what it has written so far as 12.0k, and, given the time now, how long it has been in the stage as 42s, so a stage
 * that thinks before it writes still moves on the card.
 */
export function doingOf(steps: readonly MakingStep[], time?: number): string {
  const at = steps.findLastIndex((x) => x.step === 'stage' || x.step === 'write' || x.step === 'check');
  const now = steps[at];
  // Before the run has told anything, the card says nothing: its ticking clock and breathing dot show it has begun (no waiting line).
  if (!now) return steps.some((x) => x.step === 'pictures') ? 'Capturing pictures' : steps.some((x) => x.step === 'search' || x.step === 'read' || x.step === 'item') ? 'Reading' : '';
  if (now.step === 'check') return 'Checking the page';
  const stage = steps.slice(0, at).findLast((x) => x.step === 'stage');
  if (now.step === 'write') return stage?.step === 'stage' ? `${WROTE[stage.stage]} · ${k(now.chars)}${since(stage, time)}` : `Writing · ${k(now.chars)}`;
  if (now.step !== 'stage') return '';
  return STAGE[now.stage] + (now.round && now.of ? ` · ${now.round}/${now.of}` : '') + since(now, time);
}

/** The cells the page left unchecked, as its card says them (#512): in the talk's language; nothing when every one was found. */
export function uncheckedOf(steps: readonly { step: string; n?: unknown }[], ko: boolean): string | null {
  const n = steps.findLast((x) => x.step === 'unchecked')?.n;
  return typeof n === 'number' && n > 0 ? (ko ? `확인 못 한 항목 ${n}개` : `${n} not checked`) : null;
}

/** How long a stage has run, as " · 42s", or nothing where the time is not known. */
const since = (s: { at?: number }, now?: number): string => (now !== undefined && typeof s.at === 'number' ? ` · ${Math.max(0, Math.floor((now - s.at) / 1000))}s` : '');

/**
 * The page a run shows while it still works on it (the first keepable page is shown at once, the look and
 * the fixes go on behind it): the card's link, once, from the run's page; nothing before it has one, or once the card has it.
 */
export function cardShownOf(v: { page: { id: string; title: string; color: string; cover?: string | null } | null; link: string | null; startedAt: number }, card: { made?: unknown }, now = Date.now()): { made: { id: string; title: string; color: string; link: string; took: number; cover?: string | null } } | null {
  return !card.made && v.page && v.link ? { made: { id: v.page.id, title: v.page.title, color: v.page.color, link: v.link, took: now - v.startedAt, ...(v.page.cover ? { cover: v.page.cover } : {}) } } : null;
}
