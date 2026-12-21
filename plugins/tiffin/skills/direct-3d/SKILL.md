---
name: direct-3d
description: Direct a 3D page like a film that plays live - shots, full-frame lenses, camera moves and cuts in three.js, framed for an upright phone, sought to any second and open to the finger. Use when the person wants a cinematic 3D scene, a 3D motion graphic, camera work or cuts in a page, or a filmed or C++/Blender motion guide remade as html. Not for a 3D tool or game with no story in time.
---

# Direct a 3D page

The page is the film: it draws live, so the person can hold it, scrub it and push the camera. The story, the look and the
subject are yours. `scripts/shots.js` beside this file only carries the parts that are arithmetic.

- `film({fps, shots})`: shots in whole frames. `at(t)` gives the shot, `u` (0 to 1 through it) and `s` (seconds since its
  cut); `checks()` gives the seconds of each shot's first, middle and last frame.
- `aim(camera, {from, look, mm, roll, fit}, swing)`: the camera in metres and full-frame millimetres.
- `hand(canvas)`: a finger or the arrow keys swing the camera round the shot, and it eases back.
- `play(dur, draw)`: the clock. It obeys tiffin's hold, resume and seek, and holds still for reduced motion.

Paste it into the page's module script, or keep it beside `index.html` in a built folder. Import three by its CDN address
(`https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js`); tiffin serves its own copy. Use WebGLRenderer:
tiffin's import map does not carry `three/webgpu`.

1. **Shot list first.** For each shot: its frames, its lens, where the camera stands and goes, what happens, and what the
   person learns from it that they did not know before the cut.
2. **Block it in plain shapes,** at real sizes in metres, posed from `t` alone. Staging that reads in grey reads in anything.
3. **Frame it for the phone.** An upright screen sees about half as wide as a film frame with the same lens. Give `fit`,
   the metres that must stay in view, or restage the shot in depth and height, which an upright frame has plenty of.
4. **Look at the cuts.** Run see-it-play's `frames.mjs` with `--at` set to the `checks()` seconds (twelve at a time). On the
   two sides of a cut, is it clear where we are and what we are looking at?
5. **Then the look:** material, light, air. Its frames against the grey ones: does the subject still stand out?
6. **Give it to the hand.** Put `<meta name="tiffin-mode" content="play">` in the head and draw with `hand`'s swing, or
   something better that this subject can do when touched. Shoot it with `--touch`.

A look to start from: github.com/petergpt/cpp-3d-styles keeps 630 (MIT), as C++ to learn a technique from. The way of
directing here is after github.com/cth9191/cpp-motion-guide (MIT).
