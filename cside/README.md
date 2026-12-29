# cside — C-Side, the browser tiffin brought from Campsite

Cloudflare Containers (standard-2: 1 vCPU, 6 GiB, at most 60) running headless Chromium, behind the Worker `tiffin-cside`. Copied from Campsite
(`ReliOptic/Campsite` `next/services/cside` and `next/worker/csideObject.ts` @ `0cf5056`); Cloudflare Browser Rendering
is not used.

- **What for:** reading a site as it is drawn when a tiffin is made (acquisition): its words after scripts run, its
  pictures. Keeping a tiffin never browses: it reads the agreed sources (`app-shell/src/track/sources.ts`).
- **Reached:** only through the app's service binding (`CSIDE`), `POST /load` or `/captions` with `x-box: <make id>`.
  No route, no workers.dev address. Each load goes to a free box, first the one its name just used (`src/pool.ts`); one
  caller's loads never take the boxes the others need. A box sleeps 10 s after its last load.
- **Capture:** a `/load` step `{pictures: {max}}` (net `open`) scrolls the page, then returns the photographs it shows as the browser received them (`box/pictures.mjs`); the app keeps them as a page's own files (`app-shell/src/make/capture.ts`).
- **Watch:** `/captions` gives what a YouTube clip says by time; a `/load` step `{frames: {at: [seconds]}}` on its watch page plays the clip in the browser and returns stills at those seconds, because YouTube refuses the media to a cloud box. Stills only: no video is downloaded or made (`app-shell/src/make/watch.ts`).
- **Box API:** `box/server.mjs` (as in Campsite): `/load` takes `{page?, files?, loads:[{url|html, viewport, net, steps}]}`. `files` are a page's own
  (`{name, type, base64}`, or raw after the JSON for a page's whole files, `box/body.mjs`), answered under `box/page.mjs` `OWN`, where the page's `<base href>` points, at every path it
  plays at when served (`/play/<id>/<path>`).
- **Hand:** a `/load` step `{touch: {path}}` puts a real finger on the page through the browser's own input (`box/hand.mjs`): one point is a tap, more a drag. A load with `maxMs` gives back what it did by then (`cut`), and with `compare` says of each shot how much of the screen changed since the one before (`seen`).
- **Deploy:** `.github/workflows/cside.yml` on changes here: `tiffin-cside` for staging, `tiffin-cside-production` for production. Needs Docker, and a Cloudflare token with
  Containers edit besides Workers Scripts edit.
- **Checks:** `app-shell/tests/cside.test.ts` (no address of its own, script hosts in step, nothing secret in).
