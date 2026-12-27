# Where the app's sound files come from

The files in `app-shell/web/public/sounds/` are cut from clips made on Suno (Pro account, workspace `TIFFIN · 2026-12`, 2026-12-13; the owner confirmed the licence covers commercial use). A clip is kept here by its source, so a take can be cut again from the original. The files are put in place by `tools/sound/ingest-suno.mjs`, which also writes `PRESENT` in `app-shell/src/sound/catalog.ts`.

Provisional: the cut and the choice of slot are by the shape of the sound, not by ear. Replace a slot by cutting another take from the same clip, or by ingesting a better sheet.

| Source clip (Suno) | Cut (seconds) | Slot |
|---|---|---|
| `sfx-01` pen cap, `suno.com/song/d0980850-34e2-4f81-a5d4-235f33ad5b5e` | 0.90, 1.36 | `tick1`, `tick2` |
| same | 0.55, 1.80 | `pick1`, `pick2` |
| `sfx-02` lid settling, `suno.com/song/566e1382-2c69-482e-99de-a5b12308cdd0` | 1.28 (+0.40) | `thud` |
| same | 2.55 (+0.22) | `settle` |
| `sfx-03` linen on a rail, `suno.com/song/eb3bd8a1-808e-4bc7-afbc-9711b406a695` | 0.12 (+0.45), 5.00 (+0.50) | `slide`, `sweep` |
| `sfx-04` page turn, `suno.com/song/f6dd0d2d-e7ef-4c07-bca1-90a073191982` | 0.62 (+0.50) | `flip` |
| same | 0.60 (+0.25), 2.95 (+0.30) | `paper1`, `paper2` |
| `sfx-05` umbrella, `suno.com/song/4de39036-fce9-43b2-a5ed-6818208e6ed8` | 0.33 (+0.45) | `rise` |

Not yet cut from Suno, so still played by the synth: `knock1`, `knock2`, `drop`, `out`, and the four airs. The three TF03 tracks are music, not slots.

Cut as: mono, 44.1 kHz, 4 ms fade in and 30 ms fade out, 0.6 s of silence between sounds on the sheet; `ingest-suno.mjs --kind sfx --noise -60 --only tick1,tick2,pick1,pick2,thud,settle,slide,sweep,flip,paper1,paper2,rise`.

## Signing in

`app-shell/web/src/opening/notes.mp3` holds the notes of the sign-in screen (`app-shell/web/src/opening/notes.ts` says where each begins). They are recordings of real instruments, played soft and cut to the phrase: an upright piano, a cello section and a viola section from **VSCO 2 Community Edition** by Versilian Studios (`github.com/sgossner/VSCO-2-CE`), CC0 1.0. No synth.
