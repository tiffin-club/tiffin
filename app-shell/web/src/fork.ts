/** Whether the page can be made the person's own (spec 12-11, Lounge Fork): a store tiffin's page, in the Lounge. */
export const forkable = (tab: string, id: string): boolean => tab === 'lounge' && /^t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?$/.test(id);

/** What the twist asks to make: one page into the fork's tiffin, on the page of the fork the server reads (`from`). */
export interface Twist { brief: string; into: string; from: string }
/**
 * The question the curtain opens on once a page is made the person's own (spec 12-11, Lounge Fork step 2): fixed words,
 * no model, in the person's language, with keep and twist as the only two taps.
 */
export function forkAsked(page: { id: string; title: string; tiffin: string }, lang = typeof navigator === 'undefined' ? 'en' : navigator.language): { step: 'talk'; lines: string[]; choices: { label: string; kind: 'solid' | 'quiet'; go: string }[]; twist: Twist } {
  const ko = /^ko/i.test(lang);
  return {
    step: 'talk',
    lines: [ko ? '원본 그대로 유지할까요, 아니면 내 맥락(관심사·위치·일정·수준)에 맞게 변주해 드릴까요?' : 'Shall I keep it as it is, or vary it to your own context (what you like, where you are, your plans, your level)?'],
    choices: [{ label: ko ? '그대로 유지' : 'Keep as it is', kind: 'quiet', go: 'fork-keep' }, { label: ko ? '내 맥락으로 트위스트' : 'Twist it to me', kind: 'solid', go: 'fork-twist' }],
    twist: {
      brief: ko ? `${page.title}: ${page.tiffin}의 브랜드와 오퍼를 그대로 살려 내 관심사와 맥락에 맞춘 판` : `${page.title}: keep ${page.tiffin}'s brand and offer as they are, fitted to my interests and context`,
      into: page.tiffin, from: page.id,
    },
  };
}

/** The fork tap's name (owner 12-11): 내 티핀에 담기 on a Korean phone, Make it mine otherwise. */
export const forkLabel = (lang = typeof navigator === 'undefined' ? 'en' : navigator.language): string => (/^ko/i.test(lang) ? '내 티핀에 담기' : 'Make it mine');
