# Screenshots for the owner (local)

Local sessions capture the **iPhone PWA Simulator** (`com.reliqbit.iphone-pwa-simulator`, Electron, source in `~/projects/PWA - iphone simulator`) — no Xcode iOS runtime needed.

## Flow

1. Window hidden? The app hides to the menu bar. Show it by clicking its **"iPhone" menu-bar item** (computer-use full control; `Shift+Cmd+S` alone and `osascript` key events did not show it).
2. Point it at the page: type the URL in the toolbar's `Page URL` field and press Enter (computer-use `app_*` tools work in the background).
3. Capture: `scripts/sim-shot.sh <name>` → PNG in `.shots/` (gitignored), one JSON log line with the path.
4. Send the path with `SendUserFile`.

`scripts/sim-shot.sh` exit codes: `2` not macOS, `3` simulator window not on screen (show it, retry), `4` `screencapture` failed (grant Screen Recording to the terminal / Claude app).
Env: `TIFFIN_SIM_OWNER` (window owner name), `TIFFIN_SHOTS_DIR` (output dir).

## Cloud

Cloud sessions are Linux: no Xcode, no macOS simulator app. They use the same simulator, **pwa-stage** (`ReliOptic/pwa-stage`, Electron) under Xvfb:

- Installed by `docs/cloud-setup.sh` into `/opt/pwa-stage` (cached with the environment) and kept current by `.claude/hooks/session-start.sh` each session. Details: `docs/CLAUDE-CLOUD-ENV.md`.
- To check a page on every iPhone screen class, light and dark: `scripts/iphone-check.sh <url>` (last line `IPHONE-CHECK: PASS|FAIL`, lists the PNGs; `--selftest` proves the machine can do it). The session hook prints this line into the agent's context.
- Capture command: the pwa-stage `shot` CLI (`npm run shot -- --url <URL> --device <preset> --out <file.png>` inside `$TIFFIN_PWA_STAGE_DIR`). It ships with the pwa-stage PR "agent-friendly headless screenshot CLI"; until that is merged to the configured ref, the app builds but `shot` does not exist.
- Then send the PNG with `SendUserFile`, as locally.
