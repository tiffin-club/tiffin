---
name: see-it-play
description: Before a page goes up on tiffin, play it in this session's own browser on a phone screen and look at its frames; when it remakes a reference video, break the reference down with rea-video and set its frames beside the page's at the same seconds. Use before publish_page or update_page for any page that moves, draws in 3D, tells its story in time or remakes a clip, and whenever the person says the page does not look like what they meant.
---

# See it play before it goes up

A page that runs is not yet a page that is good. tiffin's check says only whether it plays. Whether it looks like what
was meant is for you to see, here, in this session, before you publish. Nothing below leaves this machine or costs
tiffin anything.

1. **Know the reference.** When the page remakes a video, break it down first, with the clip file the person gave you:
   install rea-video (`claude plugin marketplace add JuneYaooo/rea-video && claude plugin install rea-video@rea-video`,
   or ask to install https://github.com/JuneYaooo/rea-video; it needs ffmpeg and Python 3.10+), run it on the clip, and
   read its `VIDEO.md` level by level: the card, the timeline (one line a shot), then the shots you will remake. Note for
   each shot its space, material, light, camera move, timing and type. Learn how it is made; never copy its footage,
   music or people into the page. With only a YouTube link, the tiffin MCP server's `watch_video {url, at}` gives what
   it says by time and clean stills at the seconds you name.
2. **Bring real pictures.** A page made in code feels real when it carries real photographs and stills of its subject,
   like a magazine's. `look_at_page {url}` keeps a page's photographs and `watch_video {url, at}` a clip's stills, each as
   an id (`cap_...`) to give `publish_page` as an asset. Use them where the subject is real; draw what only code can draw.
   Mathematics, physics or a mechanism in 3D can be a scene made here with ManimGX (`uv tool install --python 3.14
   manimgx`; its primer is https://manimgx.academa.ai/llms.txt). Render it at the phone's ratio (`manimgx render
   scene.py Scene -r 1080x1920 --fps 30 -o scene.mp4`), and the page carries it as its own file: muted, inline, its time
   turned by a finger.
3. **Make the page,** as the make-page skill says.
4. **Play it and look** with `scripts/frames.mjs`, beside this file (in the plugin,
   `${CLAUDE_PLUGIN_ROOT}/skills/see-it-play/scripts/frames.mjs`), from the page's folder (a built app: its built folder):

   ```bash
   node "${CLAUDE_PLUGIN_ROOT}/skills/see-it-play/scripts/frames.mjs" index.html --at 1.5,4,8,12 --out frames
   node "${CLAUDE_PLUGIN_ROOT}/skills/see-it-play/scripts/frames.mjs" dist --at 2,6,20 --ref clip.mp4 --touch
   ```

   It plays the page on a 390 by 844 phone screen, as tiffin's sandbox would (only its own files and the library hosts),
   shoots it at each second, and writes `frames/sheet.png`: each second a column, with `--ref` the reference's frame
   above the page's at the same second, and with `--touch` the page after a finger drags across it. It prints what the
   page threw, what tiffin would refuse it to reach, and frames that are one colour or the same as the one before. It
   writes `frames/words.txt`, the words on the screen at each second and nothing else, and gives each second the share of
   the screen that changed since the one before (`moved`), naming the `stillest` and the `liveliest`. A page
   whose clock runs by `tiffinseek` (tk.scrub) is shown each second at once; any other is played for real. It needs
   Playwright (`npm i -D playwright && npx playwright install chromium`).
   Where Playwright cannot run here, and once more before it goes up, the tiffin MCP server's `preview_page {html or
   upload_id, at, touch}` plays the page in tiffin's own browser as tiffin serves it, puts a real finger on it and gives
   back its frames, what publishing would send it back for, and publishes nothing. tiffin's browser has only so much time
   a day, so do the looking again and again here.
5. **Judge it, then make it again.** Open `sheet.png` and read it as people on tiffin read a page (from what they
   kept and what they left). Against a reference, name what differs at each second.

   Read `words.txt` alone first, without the pictures: from the words only, someone can tell a friend what this page is.
   Then put another subject's name in place of this one's: a line or a panel that still reads true belongs to any page,
   not to this one. Set the stillest second beside the liveliest: where the point has landed and nothing new comes, the
   page runs longer than it needs to; a tool may rest until it is touched. The numbers say where to look, never whether
   the page is good.

   1. The point: in three seconds on a phone, someone can say what this is and why it is worth their time. When they cannot, the point is buried or was never there.
   2. Something learned: people leave a page on a real subject knowing something true they did not know, a figure, a date, a name, a reason, and can open its source.
   3. One subject, deep: people stay where there is a world to move in, a subject they can turn, open, follow or play. One thing to explore beats five shallow panels.
   4. Real material: photographs, video, lit 3D and real data read as real; flat vector shapes standing in for the subject read as filler.
   5. Colour from the subject: neon on black and palettes that fight read as generated; fewer colours, taken from the subject, read as made.
   6. Density, not volume: a wall of words on one screen goes unread; a story told a screen at a time, each screen with a point of its own, is read on.
   7. It answers the hand: a finger or a key changes something at once.
   8. Motion that means something: motion that shows change, order or cause is kept; motion for its own sake is noise.
   9. Framed for tiffin: the subject fills its card and is meant to be seen in it.
   10. Alive without a model: a page fed by a free public API is new every day; data frozen at making ages fast.
   11. Worth coming back to: a tool or a game someone opens again, an issue whose next chapter they wait for.
   12. Fast: it answers within a frame or two.
   13. Readable words: words stay whole at line ends (Korean: word-break keep-all), and type is set, not defaulted.

   Change it by taking away first: the extra panel, the decorative shape, the second colour, the sentence that says nothing. The facts and their sources stay. Then sharpen what is left.

   Play it again, and stop when the frames show what you meant, not when the page runs. If a difference stays because
   the session lacks a means (a 3D model, a texture, a sound), say which and what would close it.
6. **Then publish** with `publish_page` (or `update_page` for a page already up), and tell the person what you saw and
   changed, in a line.
