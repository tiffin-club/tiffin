/** Whether the page can be made the person's own (spec 12-11, Lounge Fork): a store tiffin's page, or (owner 12-18) any page, in the Lounge. */
export const forkable = (tab: string, id: string): boolean => tab === 'lounge' && (/^t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?$/.test(id) || /^pg_[a-z0-9]{12,32}$/.test(id));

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
    // Owner spec 12-13: where the copy went first, then the two ways on from it.
    lines: [ko ? '내 Mine에 담겼어요. 이제 내 데이터와 취향으로 바꿀 수 있어요.' : 'In your Mine. Now you can change it with your own data and taste.'],
    choices: [{ label: ko ? '그대로 보기' : 'See it as it is', kind: 'quiet', go: 'fork-keep' }, { label: ko ? '내 버전으로 변형' : 'Make my version', kind: 'solid', go: 'fork-twist' }],
    twist: {
      brief: ko ? `${page.title}: ${page.tiffin}의 브랜드와 오퍼를 그대로 살려 내 관심사와 맥락에 맞춘 판` : `${page.title}: keep ${page.tiffin}'s brand and offer as they are, fitted to my interests and context`,
      into: page.tiffin, from: page.id,
    },
  };
}

/**
 * Whether the question waiting on a fork is put now: once Mine shows the fork's own tiffin, not the one it happened to
 * show, and the thread on screen has had its kept talk read back (`heard`), so the talk put back does not take its place.
 */
export const forkAskNow = (waiting: { tiffin: string } | null, tab: string, shown: string | null | undefined, heard: boolean): boolean =>
  Boolean(waiting) && tab === 'mine' && shown === waiting!.tiffin && heard;

/** The rail's fork, in the app's own English in every language (P1-1, audit 12-21: "내 티핀에 담기" on an English rail). */
export const forkLabel = (_lang?: string): string => 'Save';

/** Why a fork was refused, in one line under its title, and the way on: the same tap again (#566). */
export function forkRefused(code: string, _lang?: string): string {
  if (code === 'OFFLINE') return 'No connection. Tap it again.';
  if (code === 'NOT_FOUND') return 'This page is no longer shared.';
  return 'It was not kept. Tap it again.';
}

/*
 * "Make it mine" tapped signed out on a Lounge page (owner 12-18, S3): the sign-in carries the page's own address with
 * `&mine=1` (src/account/auth.ts PAGE_THEN, the one way back #651 built), and the app makes the page theirs once it lands.
 */
/** A Lounge page that can come back theirs: a page, or a store tiffin's cover or product (the same ids as src/account/auth.ts PAGE_THEN). */
export const bringable = (id: string): boolean => /^(?:pg_[a-z0-9]{12,32}|t-[a-z0-9-]{1,48}(?:\.[1-9]\d?)?)$/.test(id);
/** Where the sign-in sends the person back: the page, to be made theirs there. */
export const bringBack = (id: string, key: string | null = null): string => `/?p=${id}&mine=1${key ? `&k=${encodeURIComponent(key)}` : ''}`;
/** The page an address asks to make the person's own, or null. */
export function bringing(search: string): string | null {
  const q = new URLSearchParams(search), p = q.get('p');
  return q.get('mine') === '1' && p && bringable(p) ? p : null;
}
/*
 * P1-17 (audit 12-21, M3): Like tapped signed out asks one thing, a sign-in, in a small sheet; the sign-in comes back to the
 * page with `&like=1`, and the like is kept once they land (as `&mine=1` keeps a save).
 */
/** Where the sign-in sends the person back to like the page. */
export const likeBack = (id: string, key: string | null = null): string => `/?p=${id}&like=1${key ? `&k=${encodeURIComponent(key)}` : ''}`;
/** The page an address asks to like, or null. */
export function liking(search: string): string | null {
  const q = new URLSearchParams(search), p = q.get('p');
  return q.get('like') === '1' && p && /^pg_[a-z0-9]{12,32}$/.test(p) ? p : null;
}
/** Google's start, going back to a page to like it. */
export const googleLike = (id: string, key: string | null = null): string => '/auth/google/start?then=' + encodeURIComponent(likeBack(id, key));
/** Google's start, going back to a page to make it theirs when one is asked for. */
export const googleStart = (bring: string | null, key: string | null = null): string => '/auth/google/start' + (bring ? '?then=' + encodeURIComponent(bringBack(bring, key)) : '');
