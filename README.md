# tiffin.club

**The concierge curator.**

Public brand surface for **unspecified third-party visitors** — marketing, investor home, and reserved app/staging hosts.

This project is **fully independent of `campsite.ing`**.  
It does **not** share product UI, auth, data plane, or public messaging with Campsite. What people open on `*.tiffin.club` is Tiffin only.

## Public hosts

| Host | Role | Audience |
|---|---|---|
| https://tiffin.club | Brand / marketing / investor home | Anyone |
| https://www.tiffin.club | 301 → apex | Anyone |
| https://app.tiffin.club | PWA app shell origin (slot → product) | End users (when shipped) |
| https://staging.tiffin.club | Staging twin slot | Internal / gated later |

## GitHub

- Org: https://github.com/tiffin-club  
- **App development repo (private):** https://github.com/tiffin-club/tiffin  
- Local: `~/projects/tiffin`

## Repo layout

- `holding/` → Worker `tiffin-web` (public marketing)
- `app-shell/` → Worker `tiffin-app` (public app origin): plays pages sandboxed, with the bridge and the model-call safety layer. `npm install`, then `npm test`, `npm run check`, `npm run e2e`
- `staging-shell/` → Worker `tiffin-staging`
- `brand/` — wordmark
- `docs/` — host topology, pivot notes, GitHub status
- `.claude/` — coding agent project env

## Deploy

```bash
cd holding && wrangler deploy
cd ../app-shell && wrangler deploy
cd ../staging-shell && wrangler deploy
```

## Independence (non-negotiable for public copy)

- **Do not** tell visitors that Tiffin “runs on Campsite” or is a Campsite rename page.
- **Do not** put Campsite product chrome, login, MCP, or data on these public hosts by accident.
- Internal engineering may still *port* code or dual-run infrastructure later; that is **ops**, not public product identity.
- Any remaining Campsite systems are a **separate product/stack**. Public Tiffin pages stand alone.

## Coding agent

Open this directory (or `~/projects/tiffin`) in the coding agent.

- Rules: `CLAUDE.md`
- Permissions: `.claude/settings.json` + `.claude/settings.local.json` (broad allow for development)
- Hooks: secrets-only outbound guard

## License

[Elastic License 2.0](LICENSE). Copyright 2026 tiffin.club. Self-hosting and internal use are allowed; offering the software to third parties as a hosted or managed service is not.
