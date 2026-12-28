# Agents

Primary rules: `CLAUDE.md`. What tiffin is and why: `PRODUCT.md`.

**No other brand, ever:** no document, PR, commit message, UI string or agent guidance names another company's brand or product to compare or describe tiffin; write the kind instead (exceptions in `PRODUCT.md`).

**Platform and content stay apart:** the app draws its chrome; a page draws only its subject. Read `CONTENT_BOUNDARY.md` before touching the app's chrome or anything that makes a page.

## Where to work

| | |
|---|---|
| Claude Code root | `~/projects/tiffin` |
| GitHub app-dev repo | **public** `https://github.com/tiffin-club/tiffin` (app code only, `CLAUDE.md` "GitHub") |
| Org | `https://github.com/tiffin-club` (display tiffin.club) |

No separate `tiffin-app` repo — use this monorepo.

Permissions are intentionally broad for development — see `.claude/settings.json` and `.claude/settings.local.json`.
