# Share flow probes (2026-12-18)

A link opened as someone with no session, on a 390x844 iPhone-sized Chromium with an iOS in-app browser's user agent
(ChatGPT's on iPhone is a WKWebView). Chromium, not WebKit. Run with `NODE_PATH=$(npm root -g)`.

- `shot.mjs <url> <out> [ms,ms]`: screenshots at those times, the final address, the API answers.
- `flow.mjs <url> <page id> <out> marble|daylight`: time until the named page is on stage, which frames were asked
  for, a use of the page, a vertical drag on it, and a re-share.
- `onward.mjs <url> <out>`: from a shut stage, "Open the Lounge".

The pages driven were test pages of a test person (`POST /auth/test`), never a person's own.
- `back.mjs <page id> <out> owner|other`: local wrangler dev only. A private page's link signed out, "Sign in to open", the test sign-in, and where it lands. The test sign-in always makes a new person, so for `owner` the page is given to that person in the local D1 as joining answers.
