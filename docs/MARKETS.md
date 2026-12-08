# Markets: one row per country

tiffin is one global app. Each country has its own agent shopping protocol, rules and API set, so each one is mapped
as a single row. Owner decisions: **open a country for commerce only where an agent shopping protocol
actually runs there**, and expand from those. **KR and US go first**, together; others follow as rows.

The app itself (pages, the curtain, the agent) is the same everywhere. Only the commerce layer and the consumer-side
sources change by row. The country is read from Cloudflare on each request (`countryOf`, `src/account/age.ts`), the same
way the age rules already are.

## What does not change by country

- Anyone can make a tiffin from a store. Product figures (price, stock, options) come only from the store's own answer,
  and buy links go only to the store's own domain.
- Only a verified brand (app installed) gets checkout. tiffin hands the person to the store's checkout and never holds
  the money. The fee is a share of each **matched** order, so tiffin's revenue tracks GMV.
- Report sits in a page's ⋯ menu, with "This is my brand" for the real owner to claim.

## The rows

| Country | Checkout protocol | Consumer-side sources | Rules to meet | Keys and apps | Status |
|---|---|---|---|---|---|
| US | UCP (Shopify stores, Google). ACP (OpenAI, Stripe) to check | YouTube Data API, web | COPPA under 13 (`age.ts`), state privacy laws, sales tax shown by the store | YouTube key; Shopify Partner app (verify + order webhooks) | **First** |
| KR | No agent protocol yet (Cafe24, Naver). Link to the store's product page only | YouTube, Naver Search API | Guardian consent under 14 (`age.ts`), PIPA, e-commerce act | Naver key; Cafe24 developer app | **First** |
| Other | Added as a protocol opens there, after checking the protocol's own docs | YouTube | From `age.ts`, plus the country's consumer law | Per row | — |

A protocol is marked as running in a country only after its own documentation says so, or a live checkout there
answers. Campsite saw this matter: a store can list an item as available and refuse it at checkout for an address
abroad (Campsite `next/worker/offers.ts`).

## Core and country packs

There is no country picker. The code is one core plus one pack per row:

- **Core (every country):** reading a store (`src/store/read.ts`), pages, the agent, YouTube, link-out checkout,
  report, and the click record on every way out.
- **Pack (per row):** the checkout protocol, the consumer-side sources, the rules and the keys. US: UCP (Shopify)
  cart handoff. KR: Naver Search, Cafe24 app.

Which pack applies depends on what is being decided:
- Commerce follows the **store's** country, read from its currency and domain. A US person looking at a Korean store
  gets that store's way to buy.
- Content and rules follow the **person's** country, read from Cloudflare on each request.

## Keys

Keys go into Cloudflare as Worker secrets only, set by the owner, never in git or chat:

```bash
npx wrangler secret put YOUTUBE_API_KEY --env staging
```

- **YouTube Data API v3:** enable it in the GCP project *Tiffin* (`tiffin-club-58df75`), create an API key, and restrict
  it to the YouTube Data API. The free quota is per day, and a search costs much more than a read, so searches are
  cached.
- **Naver Search API (KR row):** comes with the KR row, not before.
- **Shopify Partner app (US row)** and **Cafe24 developer app (KR row):** come with brand verification.
