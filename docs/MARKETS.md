# Markets

The markets are code, not this page: [`app-shell/src/market/packs.ts`](../app-shell/src/market/packs.ts), held to
[`tests/market.test.ts`](../app-shell/tests/market.test.ts). Terms are in [CONTEXT.md](../CONTEXT.md).

- KR and US open first, together.
- A market opens for agent checkout only where a protocol runs there: US on UCP now; KR links to the store.
- Commerce follows the store's market; what is shown, and who may see it, follow the person's.
- Only a verified brand gets checkout. tiffin never holds the store payment; pricing and payment terms (including matched orders) are not final yet.

To open a market, add its pack and a test for it.

## Keys

Keys go into Cloudflare as Worker secrets, set by the owner, never in git or chat. A C-side source stays off until
its key is set.

```bash
npx wrangler secret put YOUTUBE_API_KEY --env staging
```

- `YOUTUBE_API_KEY`: YouTube Data API v3 in the GCP project *Tiffin* (`<GCP_PROJECT_ID>`), restricted to that API.
- `NAVER_CLIENT_ID` (KR): Naver Search API.
- Shopify Partner app (US) and Cafe24 developer app (KR) come with brand verification.
