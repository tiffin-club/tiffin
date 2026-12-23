# 신호를 지켜라 / Hold the signal

A 3D first person game kept on tiffin as one page. This folder is its source, apart from the tiffin app.

- `src/` the game (three.js r170), `assets/` its files, `index.html` the page.
- `npm i && npm run build` writes `dist/` (what is uploaded: `index.html`, `app.js`, everything in `assets/`).
- `window.__g` is the test hook: `load(chapter)`, `enter(beat)`, `sim(seconds)`, `draw()`, `s` (state).
- The first source was lost; `src/` was restored from the published bundle on 2026-12-23 and checked against it (same seeded run, same numbers).

## Where things are

- `src/chapters.js` the three chapters, beat by beat; `src/story.js` what a run remembers; `src/lines.js` every spoken line (Korean and English); `src/cine.js` the short shots.
- `src/queen.js` Nera and her fight; `src/hazards.js` what she throws; `src/legs.js` planted feet for anything that walks on more than two.
- `src/gear.js` walls, flak, howitzer, sapper, supplies, door gun and walker; `src/growth.js` what grows on the valley, the harbour and the hall.
- `src/game.js` the player, the squad, the swarm, the hud and the loop; `src/render.js` the frame; `src/world.js`, `src/canyon.js` the places.

## Remaking the files

- Models: Blender 5.2 as a Python module, `python tools/blender/<name>.py` (heron, rifle, trooper, vesk, living, creep, gear, nera), Cycles on the CPU. Geometry is packed as gzip `.bin`, textures as `_c` colour, `_n` normal, `_o` (occlusion, roughness, light).
- Voices: `node tools/voice/lines.mjs > lines.json`, `python tools/voice/speak.py` (Qwen3-TTS), then `python tools/voice/pack.py <folder> .` writes `assets/say_*.mp3` and `src/voices.js`. Delete a line's wav to speak it again.
