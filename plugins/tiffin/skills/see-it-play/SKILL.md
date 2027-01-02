---
name: see-it-play
description: Before a page goes up on tiffin, play it in this session's own browser on a phone screen and look at its frames; when it remakes a reference video, set the reference's frames beside the page's at the same seconds; then run tiffin's own check on it, so what is broken is mended before it goes up. Use before publish_page or update_page for every page you made or changed, above all one that moves, draws in 3D, tells its story in time or remakes a clip, and whenever the person says the page does not look like what they meant.
---

# See it play before it goes up

A page that runs is not yet a page that is good. tiffin's check (step 4) says only whether it plays. Whether it is what you meant,
and the best you can do, is for you to see, here, before you publish. Nothing leaves this machine until you do.

1. **Play it.** From the page's folder (a built app: its built folder), run `scripts/frames.mjs`, beside this file:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/see-it-play/scripts/frames.mjs" index.html --at 1.5,4,8,12 --out frames
   node "${CLAUDE_PLUGIN_ROOT}/skills/see-it-play/scripts/frames.mjs" dist --at 2,6,20 --ref clip.mp4 --touch
   ```

   It plays the page on a 390 by 844 phone screen with only its own files and the library hosts, and shoots it at each
   second. `frames/sheet.png` sets the seconds side by side, with `--ref` the reference's frame above the page's, and
   with `--touch` the page after a finger drags across it. `frames/words.txt` holds the words on the screen alone. It
   prints what the page threw, what tiffin would refuse it to reach, and how much of the screen changed from one second to
   the next (`moved`, the `stillest`, the `liveliest`): where to look, never whether the page is good. It needs Playwright
   (`npm i -D playwright && npx playwright install chromium`).
2. **Look.** Open `sheet.png`. Read `words.txt` without the pictures: can someone tell a friend what this page is? Against
   a reference, name what differs at each second. Then read the page as people on tiffin do: `find_capabilities` with kind
   `frame` says how, as it stands today.
3. **Make it again,** and play it again. Stop when the frames show what you meant, not when the page runs. If a difference
   stays because the session lacks a means (a model, a texture, a sound), say which. `find_capabilities` with kind `motion`
   or `3d` names open tools for taking a reference apart and for making what a page needs, with today's versions.
4. **Check it, as tiffin will.** Once it is what you meant, run tiffin's own check on it, here:

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/see-it-play/scripts/check.mjs" dist --cover cover.jpg
   ```

   It is the code that decides whether a work goes into the Lounge: it plays the page on a phone, then on the other
   screens, and prints `PASS` or `FAIL`, what stops it, the one line to fix first, and what each screen shows wrong. Mend
   it and run it again until it passes: a page that fails here is kept out there. `cover.jpg` is the page's first screen, for
   its card: send it with the page's files and name it in `cover`, unless you have a better picture.
Where Playwright cannot run here, `preview_page` is the way to look: it plays the page in tiffin's own browser, puts a real
finger on it, and publishes nothing. Its time is limited each day, so ask once the page is finished. Where it can, nothing more
is owed: `publish_page` waits for no preview.

Then publish, and tell the person in a line what you saw and changed.
