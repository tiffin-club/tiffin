# Tech catalog

Version 0, 2026-12-19. Next review: 2027-03-19.

What tiffin's advice may name when it tells an uploader how to make a page better (`docs/UPLOAD_CHECK.md`, Advise).
It is not a fixed list. It changes like a protocol: on a schedule, by written rules, with every change recorded below,
and anyone may propose one. Every advice answer carries the catalog version it was built from.

## What may be listed

Open-source libraries and tools, and openly licensed asset sources (owner, 2026-12-19: the no-other-brand rule's
exception for open-source names, `PRODUCT.md`). Never listed: commercial services, competing platforms, agents, models.
tiffin stays neutral on how a page is made, so the catalog says how to make it work well, never who should make it.

## Each entry carries

| Field | What it holds |
|---|---|
| Use | the problem it solves for an upload, in the words the advice uses |
| Name and source | the project's name and its public source |
| Licence | its licence, read from its source at review |
| Upkeep | last release and whether issues are answered, read at review |
| Measured on tiffin | what it did for real uploads: the measure before and after (bytes, first draw, faults), on how many pages; "not measured" until then |
| State | candidate, listed, replaced, retired, with the date |

## How it changes

- **Review:** every three months, and at once for a security issue. Each review reads every entry's licence and upkeep
  again and adds what the uploads measured since.
- **Add (candidate → listed):** an open licence; a release in the last 12 months; it runs inside a page with no network,
  or before upload on the maker's side; and, once there are uploads to measure, a better measure on at least 20 pages
  that took the advice than on those that did not.
- **Replace:** a candidate for the same use that measures better on the same pages and is no worse on licence or
  upkeep. The replaced entry stays below, marked, so old answers can be read.
- **Retire:** no release in 18 months, a security issue left open, a licence that is no longer open, or a measure that
  shows it made pages worse.
- **Propose:** anyone, through an issue in this repository or the advice tool's own "suggest a tool" field. A proposal
  names the use, the project and why it would do better; it waits as a candidate until the next review.
- **Record:** every change is written in Changes below with the date, the reason and the evidence. A name is never
  added because someone asked loudly or paid; only the rules above add one.

Example of a candidate: the owner noted (2026-12-19) that a sculpting tool may serve makers better than the desktop
modeling suite below. It enters as a candidate under its use once its name and source are confirmed, and the next
review decides it by the rules above, not by this note.

## Entries (version 0)

Upkeep is read at the first review; nothing has been measured on tiffin yet.

| Use | Name and source | Licence | State |
|---|---|---|---|
| Draw 3D in the browser | three.js, github.com/mrdoob/three.js | MIT | listed |
| Bundle and split a page's code | Vite, github.com/vitejs/vite | MIT | listed |
| Shrink 3D models and textures for the web | glTF-Transform, github.com/donmccurdy/glTF-Transform | MIT | listed |
| Compress meshes | meshoptimizer, github.com/zeux/meshoptimizer | MIT | listed |
| Openly licensed textures, light and models | Poly Haven, github.com/Poly-Haven (assets CC0) | CC0 assets | listed |
| Model and render assets before upload (maker's side) | Blender, github.com/blender/blender | GPL | listed |
| Test the page in a real browser (maker's side; tiffin's own look) | Playwright, github.com/microsoft/playwright | Apache-2.0 | listed |
| Render WebGL in software for steady checks (tiffin's own look) | SwiftShader, github.com/google/swiftshader | Apache-2.0 | candidate: whether C-Side's browser already uses it is unread |

Not listed from the owner's list of 2026-12-19, by the rules above: agents and their workspaces (neutrality), a native
game engine and its editor bridge (not a web upload), editor-control bridges for desktop tools (they act on the maker's
machine, not on the page), a human-figure generator (a narrow use, a candidate when a page needs it), and media encoding
(tiffin does not transcode; a candidate if video pages grow).

## Changes

- **2026-12-19, version 0:** first list, from the advice rules in `docs/UPLOAD_CHECK.md` and the owner's list of tools.
