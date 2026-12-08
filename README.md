# tiffin.club

**The living magazine.**

## GitHub

- Org: https://github.com/tiffin-club  
- **App development repo (private):** https://github.com/tiffin-club/tiffin  
- Local: `~/projects/tiffin`

# tiffin.club

**The living magazine.**

## Live hosts

| Host | Role |
|---|---|
| https://tiffin.club | Brand / marketing home |
| https://www.tiffin.club | 301 → apex |
| https://app.tiffin.club | PWA app shell (slot) |
| https://staging.tiffin.club | Staging twin (slot) |

Production product app remains on **campsite.ing** until cutover.

## Repo

- `holding/` → Worker `tiffin-web`
- `app-shell/` → Worker `tiffin-app`
- `staging-shell/` → Worker `tiffin-staging`
- `brand/` · `docs/HOST-TOPOLOGY.md` · `docs/PIVOT-CHECKLIST.md`


## Claude Code

Open this directory (or `~/projects/tiffin`) in Claude Code.

- Rules: `CLAUDE.md`
- Permissions: `.claude/settings.json` + `.claude/settings.local.json` (broad allow for development)
- Hooks: secrets-only outbound guard (does not Campsite-style block internal product text)
