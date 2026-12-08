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

interface Pack {
  /** The agent checkout protocol that runs in the market, if one does. */
  readonly checkout: 'ucp' | null;
  /** C-side sources searched for people in the market, each with the Worker secret it needs. */
  readonly sources: readonly { readonly source: Source; readonly key: string }[];
}

const YOUTUBE = { source: 'youtube', key: 'YOUTUBE_API_KEY' } as const;
const PACKS: Record<Market, Pack> = {
  US: { checkout: 'ucp', sources: [YOUTUBE] },
  KR: { checkout: null, sources: [YOUTUBE, { source: 'naver', key: 'NAVER_CLIENT_ID' }] },
};
/** A market tiffin does not know yet gets the core: a link to the store, and clips. */
const CORE: Pack = { checkout: null, sources: [YOUTUBE] };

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
  const selling = marketOf(store), seeing = (viewer.toUpperCase() in PACKS ? viewer.toUpperCase() : null) as Market | null;
  const commerce = selling ? PACKS[selling] : CORE, shown = seeing ? PACKS[seeing] : CORE;
  return {
    // Only a verified brand gets checkout, and only where an agent checkout runs.
    handoff: verified && commerce.checkout ? 'cart' : 'link',
    sources: ['store', ...shown.sources.filter((s) => Boolean(keys[s.key])).map((s) => s.source)],
    minAge: minAge(viewer),
  };
}
