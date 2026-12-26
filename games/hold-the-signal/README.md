# 신호를 지켜라 / Hold the signal

A 3D first person game kept on tiffin as one page. This folder is its source, apart from the tiffin app.

- `src/` the game (three.js r170), `assets/` its files, `index.html` the page.
- `npm i && npm run build` writes `dist/` (what is uploaded: `index.html`, `app.js`, everything in `assets/`).
- `window.__g` is the test hook: `load(chapter)`, `enter(beat)`, `sim(seconds)`, `draw()`, `s` (state).
- The first source was lost; `src/` was restored from the published bundle on 2026-12-23 and checked against it (same seeded run, same numbers).

## The parts

The story is seven parts (`STORY.md`), each a page of its own in the same tiffin and each played as someone else. A page keeps its own records, so nothing carries over; who lives is asked at the start of part 7.

1. The drop: Rin, rifle. `src/` as it stands, `dist/`.
2. **Foam**: Doha, medic, no gun. `src/part2/` over `src/`, `assets2/` beside `assets/`, `dist2/`: `node tools/build.mjs --part 2 && python3 tools/fit.py dist2 src/part2/assets.json`. Private in Mine as `pg_1u084g312t344y354i`.
3. Fire: Ban, flame. 4. Eyes: Sera, spotter. 5. Iron legs: the mechanics. 6. The heron: Marta, pilot. 7. The queen: all of them.

A module of `src/` that also stands in `src/partN/` is taken from there. Who is played is `hero.js`: `game.js` asks it at the seams named in `src/hero.js`; part 1's is `null` and the game is Rin's. Files of `assets/` a part does not need are listed in its `assets.json`.

Part 2: `people.js` who can be hurt and what a wound is, `hero.js` what Doha's hands do (foam, quill, heart, strap, listening), `lamp.js` the camera: its flash, who is blinded and the print it leaves, `line.js` the line that keeps someone on their feet alive, `call.js` who is called away by Nera and how they walk, `foam.js` the foam, `worlds.js` the ferry hall, the drains, the quay, `chapters.js` the beats, `watch.js` the camera for looking on. In tests `window.__byhand = 1` leaves the inputs to the test.

### The camera, the line, the call

- `lamp.js`: the light is one frame of `U.uFill` behind him. What he saw stays on the eye (`gfx.keep()`, uniforms `after` and `burn`). `photo(draw)` draws one more frame from his eyes through a longer lens and puts it on paper; a negative `uFill.w` gives that frame's light a shoulder, so that what is near keeps its shape. Who has no heart is not in it. Up to six prints lie on the end card.
- Who is caught by it: `lost()` moves the blind ones, and `anim.js` has a `blind` clip for the crawler, the spitter and the brute. They strike at whatever is near, their own too.
- `line.js`: 26 points of rope from his pack to theirs. It mends about 17 a second out of the foam tank, takes the edge off what hits them, and comes out past 9.6 m.
- `call.js`: `lure(e, [x, z], {woke, lost})` has someone put their gun down and walk out. The flash in their face brings them back. `beckon()` in `chapters.js` chooses who and when.

### Watching

A part can be looked on at instead of played (`#see` on the title, `V` or the icon by the mute while playing). The same game runs: `auto()` in `hero.js` plays the hands, and `watch.js` holds a camera outside him. Nothing is recorded, so each run differs (who he goes to first, how it ends).

- `watch.js` picks the picture from what he is doing (`wanted`), asks how far back there is room (`room`), and moves `cam` for the drawn frame only (`stand`). The game itself always sees from his eyes.
- A tap goes to `hero.tell`: a person, a leak or a beast near it becomes his next. A tap on nothing asks for the other picture. A drag or a move key gives the hands to whoever does it, at once.
- His gaze (`look`) is a spring with a top speed. It is what makes him look like a person: measure turns and idle seconds after changing it.
- To let another part be watched, give its `hero.js` `stand`, `tell`, `turn` and `watch`.

## Where things are

- `src/chapters.js` the three chapters, beat by beat; `src/story.js` what a run remembers; `src/lines.js` every spoken line (Korean and English); `src/cine.js` the short shots.
- `src/queen.js` Nera and her fight; `src/hazards.js` what she throws; `src/legs.js` planted feet for anything that walks on more than two.
- `src/gear.js` walls, flak, howitzer, sapper, supplies, door gun and walker; `src/growth.js` what grows on the valley, the harbour and the hall.
- `src/game.js` the player, the squad, the swarm, the hud and the loop; `src/render.js` the frame; `src/world.js`, `src/canyon.js` the places.

## Remaking the files

- Models: Blender 5.2 as a Python module, `python tools/blender/<name>.py` (heron, rifle, trooper, vesk, living, creep, gear, nera; for part 2 sprayer, recorder, folk, shelter), Cycles on the CPU. Geometry is packed as gzip `.bin`, textures as `_c` colour, `_n` normal, `_o` (occlusion, roughness, light).
- Voices: `node tools/voice/lines.mjs [part] > lines.json`, `python tools/voice/speak.py` (Qwen3-TTS), `python tools/voice/check.py` (reads each line back and speaks the wrong ones again), then `python tools/voice/pack.py <folder> . [part]` writes `assets/say_*.mp3` and `src/voices.js` (or the part's own). Delete a line's wav to speak it again.
- Recorded sound: `python tools/sound/pack.py <masters folder> .` cuts and levels the owner's Suno Pro files into `assets/sfx.mp3`, `assets/music_<chapter>.mp3` and `src/sounds.js` (where each cut begins is in its table). Neither the masters nor the cut files are in git, by the owner's word: the published page has them, and an `update_page` without them leaves them there. Every one lies over a synthesized sound that plays alone when the file is missing (`src/samples.js`).
- The camera and the line are real recordings too (CC0): `python tools/sound/foley.py <folder of the recordings> .` writes `assets2/foley.mp3` (not in git, as above) and `src/part2/sounds.js`.
- Size: tiffin takes 30,000,000 bytes, counted unpacked. `python tools/squeeze.py` after a build packs the models tighter without loss and says how much is left.
- After a bake: `python tools/mend_uv.py <name>...` lays triangles smaller than a texel onto their neighbour's texture (they show as black chips otherwise).
- The soldier also needs `python tools/tuck.py soldier <soldier_o.webp as baked>` after that, then `python tools/mend_ao.py soldier`: cloth and breastplate end where the shoulder caps begin, so a raised arm pushes nothing through.
- A bake that ends in `OFF THE TEXTURE` wrote a mesh whose UVs are not the ones it baked; the model would render black.

### Before a page goes up

- tiffin's check plays a page with at most 23,000,000 characters of base64 files (about 17.2 MB). Past that it leaves out the largest files no script names, and the page throws a 404 there. `tools/fit.py` sizes a built part's pictures to that and says OK or TOO MANY. The baked pictures in `assets*/` stay as they are.
- The zip keeps the `assets/` folder, as the code asks for it, with `cover.webp` beside `index.html`.
- The check opens the folding phone, the tablet and the web at once with no GPU and looks after about 4 s. `hero.stills` are the title's own frames, put on the canvas while the rest is read; take them again when the title's camera moves.
- `tools/lighten.mjs` takes triangles out of a model's first level (it needs `meshoptimizer`).
