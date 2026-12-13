import { minAge } from '../account/age.js';

/*
 * Markets (CONTEXT.md). Most of tiffin is the same everywhere; a Pack is the part that differs by market. Owner decision
 * 2026-12-08: KR and US open first, together; a market opens for agent checkout only where a protocol runs there.
 *
 * Two things decide which pack applies, and they are not the same thing:
 * - commerce follows the STORE's market: a person in Seoul buying from a US store gets that store's checkout;
 * - what is shown, and who may see it, follow the PERSON's market (Cloudflare's country, src/account/age.ts).
 */
export type Market = 'US' | 'KR';
/** How a person is sent to the store: with their choices in a cart (agent checkout), or to its product page. */
export type Handoff = 'cart' | 'link';
/** Where a page's pictures, clips and words come from: the store itself, or C-side sources that need a key. */
export type Source = 'store' | 'youtube' | 'naver';

/**
 * How the agent talks with a person of a market (owner 2026-12-09: the way a country talks belongs in its pack). The
 * lines are constants of this repository, written for the agent; nothing read or typed is ever joined into them.
 */
export interface Manner {
  /** The language the agent opens in, when the person has written nothing but a link. They may answer in another. */
  readonly lang: 'ko' | 'en';
  /** The way out that stands beside every offer of three, as easy to take as they are: nobody has to know a field. */
  readonly unsure: string;
  /** How talk goes there: register, how much is said outright, what silence means, what warmth looks like. */
  readonly ways: readonly string[];
}

interface Pack {
  /** The agent checkout protocol that runs in the market, if one does. */
  readonly checkout: 'ucp' | null;
  /** C-side sources searched for people in the market, each with the Worker secret it needs. */
  readonly sources: readonly { readonly source: Source; readonly key: string }[];
  readonly manner: Manner;
}

const KO: Manner = {
  lang: 'ko',
  unsure: '잘 모르겠어요, 골라 주세요',
  ways: [
    'This person is in Korea. Open in Korean, always in polite 해요체 (존댓말), never 반말, and stay in it however casual they get.',
    'Korea talks high-context: much is meant without being said (눈치). A short or slow answer is not a "no"; it asks you to make it easier, so offer something concrete instead of asking again.',
    'Offer, never press. End on a soft suggestion such as "~해 볼까요?" or "~은 어떠세요?". Never test what they know, never ask a bare "왜요?", and never make them say they do not know: the way out is already a choice.',
    'Warmth shows as care and exact detail, not hype. One short 공감 at most ("그 마음 알 것 같아요"), no flattery, no exclamation marks, no emoji.',
    'Use their name with 님 only at the start of a talk, if at all.',
    'Where people in Korea follow a field matters to them: Korean YouTube channels, Naver blogs and cafés, Instagram. Name a place only when you know it is real.',
  ],
};
const EN_US: Manner = {
  lang: 'en',
  unsure: 'Not sure, you pick',
  ways: [
    'This person is in the US. Open in plain US English, on a first-name basis, warm and direct.',
    'The US talks low-context: say outright what you see and what you would do. Being asked about their own taste is welcome, so one open follow-up on their exact words is good.',
    'Light enthusiasm is fine; hype is not. No exclamation marks, no emoji.',
  ],
};
/** A market tiffin does not know yet is talked with plainly, with no culture assumed. */
const PLAIN: Manner = {
  lang: 'en',
  unsure: 'Not sure, you pick',
  ways: ['Open in plain, simple English. Assume no culture of theirs; follow the way they write.'],
};

const YOUTUBE = { source: 'youtube', key: 'YOUTUBE_API_KEY' } as const;
const PACKS: Record<Market, Pack> = {
  US: { checkout: 'ucp', sources: [YOUTUBE], manner: EN_US },
  KR: { checkout: null, sources: [YOUTUBE, { source: 'naver', key: 'NAVER_CLIENT_ID' }], manner: KO },
};
/** A market tiffin does not know yet gets the core: a link to the store, clips, and plain talk. */
const CORE: Pack = { checkout: null, sources: [YOUTUBE], manner: PLAIN };

const marketIn = (viewer: string): Market | null => (viewer.toUpperCase() in PACKS ? viewer.toUpperCase() : null) as Market | null;

/** How the agent talks with a person: by the market they are in (the request's country), like what they are shown. */
export function mannerOf(viewer: string): Manner {
  const m = marketIn(viewer);
  return m ? PACKS[m].manner : CORE.manner;
}

/**
 * The language a line is written in, from its letters: Hangul is Korean, Latin letters English; a line that is only a link
 * (or has no letters) says none. A link inside words is not read.
 */
export function languageOf(line: string): 'ko' | 'en' | null {
  const words = line.replace(/https?:\/\/\S+/g, ' ').replace(/\S+\.[a-z]{2,}(\/\S*)?/gi, ' ');
  if (/[\uac00-\ud7a3\u3131-\u318e]/.test(words)) return 'ko';
  if (/[a-z]{2,}/i.test(words)) return 'en';
  return null;
}

/**
 * How the agent talks in this turn: in the language of the person's last line, whatever country the request comes from
 * (owner spec 12-13); the country decides the manner only when that line is a bare link. English outside the US gets the
 * plain manner, which assumes no culture.
 */
export function mannerFor(viewer: string, lastLine: string): Manner {
  const lang = languageOf(lastLine), m = mannerOf(viewer);
  if (!lang || lang === m.lang) return m;
  return lang === 'ko' ? KO : PLAIN;
}

const CURRENCY: Record<string, Market> = { USD: 'US', KRW: 'KR' };
const DOMAIN: [RegExp, Market][] = [[/\.kr$/, 'KR'], [/\.us$/, 'US']];

/** The market a store sells in: from the currency it prices in, else from its domain. */
export function marketOf(store: { host: string; currency: string }): Market | null {
  return CURRENCY[store.currency.toUpperCase()] ?? DOMAIN.find(([d]) => d.test(store.host.toLowerCase()))?.[1] ?? null;
}

export interface Rules { handoff: Handoff; sources: Source[]; minAge: number }

/** What applies to one person looking at one store's tiffin. `keys`: the Worker secrets the owner has set. */
export function rules({ store, verified, viewer, keys }: {
  store: { host: string; currency: string }; verified: boolean; viewer: string; keys: Readonly<Record<string, unknown>>;
}): Rules {
  const selling = marketOf(store), seeing = marketIn(viewer);
  const commerce = selling ? PACKS[selling] : CORE, shown = seeing ? PACKS[seeing] : CORE;
  return {
    // Only a verified brand gets checkout, and only where an agent checkout runs.
    handoff: verified && commerce.checkout ? 'cart' : 'link',
    sources: ['store', ...shown.sources.filter((s) => Boolean(keys[s.key])).map((s) => s.source)],
    minAge: minAge(viewer),
  };
}
