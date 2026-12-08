# tiffin.club

**The living magazine.**

AI-edited personal and brand magazines — curated continuously, made to be shared.

> Product pivot: `campsite.ing` → **`tiffin.club`**

## Live now

- https://tiffin.club — brand holding (Worker `tiffin-web`)
- https://www.tiffin.club — same

Production app remains on `campsite.ing` until cutover.

## Repo layout

- `brand/` — wordmark assets
- `holding/` — Cloudflare Worker holding page (`wrangler deploy`)
- `docs/PIVOT-CHECKLIST.md` — full pivot inventory

## Deploy holding

```bash
cd holding
wrangler deploy
```
