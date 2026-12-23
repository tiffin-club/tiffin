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
- Voices: `node tools/voice/lines.mjs > lines.json`, `python tools/voice/speak.py` (Qwen3-TTS), `python tools/voice/check.py` (reads each line back and speaks the wrong ones again), then `python tools/voice/pack.py <folder> .` writes `assets/say_*.mp3` and `src/voices.js`. Delete a line's wav to speak it again.
- Recorded sound: `python tools/sound/pack.py <masters folder> .` cuts and levels the owner's Suno Pro files into `assets/sfx.mp3`, `assets/music_<chapter>.mp3` and `src/sounds.js` (where each cut begins is in its table). Neither the masters nor the cut files are in git, by the owner's word: the published page has them, and an `update_page` without them leaves them there. Every one lies over a synthesized sound that plays alone when the file is missing (`src/samples.js`).
- Size: tiffin takes 30,000,000 bytes, counted unpacked. `python tools/squeeze.py` after a build packs the models tighter without loss and says how much is left.
- After a bake: `python tools/mend_uv.py <name>...` lays triangles smaller than a texel onto their neighbour's texture (they show as black chips otherwise).
- The soldier also needs `python tools/tuck.py soldier <soldier_o.webp as baked>` after that, then `python tools/mend_ao.py soldier`: cloth and breastplate end where the shoulder caps begin, so a raised arm pushes nothing through.
- A bake that ends in `OFF THE TEXTURE` wrote a mesh whose UVs are not the ones it baked; the model would render black.
