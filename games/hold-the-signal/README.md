# 신호를 지켜라 / Hold the signal

A 3D first person game kept on tiffin as one page. This folder is its source, apart from the tiffin app.

- `src/` the game (three.js r170), `assets/` its files, `index.html` the page.
- `npm i && npm run build` writes `dist/` (what is uploaded: `index.html`, `app.js`, everything in `assets/`).
- `window.__g` is the test hook: `load(chapter)`, `enter(beat)`, `sim(seconds)`, `draw()`, `s` (state).
- The first source was lost; `src/` was restored from the published bundle on 2026-12-23 and checked against it (same seeded run, same numbers).
