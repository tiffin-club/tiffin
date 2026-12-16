/** The steps a making card reads, as the run tells them (api.ts MakingStep); kept here so tests read it without the app's fetch. */
type MakingStep = ({ step: 'tiffin' | 'search' | 'read' | 'pictures' | 'check' | 'item' | 'unchecked' | 'gate' } & Record<string, unknown>) | { step: 'write'; chars: number; at?: number } | { step: 'stage'; stage: 'design' | 'build' | 'look' | 'fix'; round?: number; of?: number; at?: number };

const k = (chars: number): string => `${(chars / 1000).toFixed(1)}k`;
const STAGE = { design: 'Designing the page', build: 'Building the page', look: 'Checking the screen', fix: 'Refining the details' } as const;
const WROTE = { design: 'Designing', build: 'Building', look: 'Checking', fix: 'Refining' } as const;
const STAGE_KO = { design: '페이지 설계 중', build: '페이지 만드는 중', look: '화면 확인 중', fix: '세부 다듬는 중' } as const;
const WROTE_KO = { design: '설계 중', build: '만드는 중', look: '확인 중', fix: '다듬는 중' } as const;

/**
 * What the making card says the run is doing: the stage it is in, from the last step told (staging 2026-12-10: the card
 * said "Writing · 3.4k" for minutes while the page was designed and built in silence). A stage's round shows as 1/3,
 * what it has written so far as 12.0k, and, given the time now, how long it has been in the stage as 42s, so a stage
 * that thinks before it writes still moves on the card.
 */
export function doingOf(steps: readonly MakingStep[], time?: number, ko = false): string {
  const at = steps.findLastIndex((x) => x.step === 'stage' || x.step === 'write' || x.step === 'check');
  const now = steps[at];
  // Before the run has told anything, the card says nothing: its ticking clock and breathing dot show it has begun (no waiting line).
  if (!now) return steps.some((x) => x.step === 'pictures') ? (ko ? '사진 담는 중' : 'Capturing pictures') : steps.some((x) => x.step === 'search' || x.step === 'read' || x.step === 'item') ? (ko ? '자료 읽는 중' : 'Reading') : '';
  if (now.step === 'check') return ko ? '페이지 점검 중' : 'Checking the page';
  const stage = steps.slice(0, at).findLast((x) => x.step === 'stage');
  if (now.step === 'write') return stage?.step === 'stage' ? `${(ko ? WROTE_KO : WROTE)[stage.stage]} · ${k(now.chars)}${since(stage, time, ko)}` : `${ko ? '쓰는 중' : 'Writing'} · ${k(now.chars)}`;
  if (now.step !== 'stage') return '';
  return (ko ? STAGE_KO : STAGE)[now.stage] + (now.round && now.of ? ` · ${now.round}/${now.of}` : '') + since(now, time, ko);
}

/** What a page cost tiffin, measured, as the done card says it: two places, three under ten cents; nothing when it cost nothing. */
export const costLine = (usd: number | null | undefined): string | null => (usd ? '$' + (usd < 0.1 ? usd.toFixed(3) : usd.toFixed(2)) : null);

/** The cells the page left unchecked, as its card says them (#512): in the talk's language; nothing when every one was found. */
export function uncheckedOf(steps: readonly { step: string; n?: unknown }[], ko: boolean): string | null {
  const n = steps.findLast((x) => x.step === 'unchecked')?.n;
  return typeof n === 'number' && n > 0 ? (ko ? `확인 못 한 항목 ${n}개` : `${n} not checked`) : null;
}

/**
 * What the five gates measured, as the done card says it (src/make/verdict.ts judges; the app only reads): the gates that
 * failed, or the ones no eyes reached, or all five passed. Never a tick for a gate that was not measured.
 */
export function gateOf(steps: readonly { step: string; v?: unknown }[], ko: boolean): string | null {
  const v = steps.findLast((x) => x.step === 'gate')?.v as Record<string, string> | undefined;
  if (!v) return null;
  const g = ['g1', 'g2', 'g3', 'g4', 'g5'] as const;
  // Gates in a row are said as a range, so the line fits under the card's title (G2–G5, not G2 G3 G4 G5).
  const said = (want: string, sep: string): string => {
    const n = g.map((k, i) => (v[k] === want ? i + 1 : 0)).filter(Boolean), runs: number[][] = [];
    for (const x of n) { const r = runs.at(-1); if (r && r.at(-1) === x - 1) r.push(x); else runs.push([x]); }
    return runs.flatMap((r) => (r.length > 2 ? [`G${r[0]}${ko ? '~' : '–'}G${r.at(-1)}`] : r.map((x) => `G${x}`))).join(sep);
  };
  const bad = said('fail', ko ? '·' : ' '), none = said('unchecked', ko ? '·' : ' ');
  if (bad) return ko ? `${bad} 미통과` : `${bad} ✗`;
  if (none) return ko ? `${none} 미검사` : `${none} not checked`;
  return ko ? 'G1~G5 통과' : 'G1–G5 ✓';
}

/** How long a stage has run, as " · 42s", or nothing where the time is not known. */
const since = (s: { at?: number }, now?: number, ko = false): string => (now !== undefined && typeof s.at === 'number' ? ` · ${Math.max(0, Math.floor((now - s.at) / 1000))}${ko ? '초' : 's'}` : '');

/**
 * The page a run shows while it still works on it (the first keepable page is shown at once, the look and
 * the fixes go on behind it): the card's link, once, from the run's page; nothing before it has one, or once the card has it.
 */
export function cardShownOf(v: { page: { id: string; title: string; color: string; cover?: string | null } | null; link: string | null; startedAt: number }, card: { made?: unknown }, now = Date.now()): { made: { id: string; title: string; color: string; link: string; took: number; cover?: string | null } } | null {
  return !card.made && v.page && v.link ? { made: { id: v.page.id, title: v.page.title, color: v.page.color, link: v.link, took: now - v.startedAt, ...(v.page.cover ? { cover: v.page.cover } : {}) } } : null;
}

/**
 * A card as the run's end leaves it (#508): one still making becomes the made or the failed card; one already made
 * (shown early, above) keeps its page and takes the whole time and the measured cost, which only the end knows.
 */
export function cardEndedOf<C extends { made?: { took: number; cost?: number | null } }>(card: C, end: { made?: { took: number; cost?: number | null }; failed?: string }): C {
  if (!card.made) return { ...card, ...end };
  return end.made ? { ...card, made: { ...card.made, took: end.made.took, cost: end.made.cost ?? null } } : card;
}
