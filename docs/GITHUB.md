# GitHub status (Tiffin)

Last verified in-session with `gh` (keep CLAUDE.md in sync when this changes).

## Org `tiffin-club`

- URL: https://github.com/tiffin-club
- Display name: tiffin.club
- Plan: Free
- Blog: https://tiffin.club

## Repositories

| Repo | Visibility | Role |
|---|---|---|
| **tiffin-club/tiffin** | **Private** | **App development monorepo** (Claude env, Workers, brand, future app) |
| tiffin-club/.github | Public | Org profile README |
| tiffin-club/tiffin-plugin | Public | The Claude Code plugin people install, copied by its own workflow from what hermes has released; change `plugins/` here, never there (`plugins/tiffin/README.md`) |

No `tiffin-app` repo. App shell host is `app.tiffin.club` (Worker `tiffin-app` in this repo’s `app-shell/`).

## Local

```bash
cd ~/projects/tiffin
git remote -v   # origin = https://github.com/tiffin-club/tiffin.git
```
