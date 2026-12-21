# Squirrel drivers

What fills a person's journal (**Squirrel**, `CONTEXT.md`) and what drafts it. Every request here is real: the routes are
`app-shell/src/squirrel/routes.ts`, held by `app-shell/tests/squirrel-*.test.ts`.

## 1. A token

Profile → Journal tokens → name it (`iPhone 20:40 shortcut`, `vault`) → copy `tf_ing_…`. It is shown once; tiffin keeps
only its SHA-256. Five live at most; stopping one is for good. A token only drops things in: it reads nothing back.

Every drop below sends `Authorization: Bearer tf_ing_…` and `content-type: application/json`, and may send `idem`
(at most 128 characters): the same `idem` within ten minutes, or the same bytes on the same day, is the same item
(`200 { itemId, replay: true }`). The day is Asia/Seoul's, taken from `capturedAt` (ISO 8601 with its offset).

## 2. iOS Shortcut "Tiffin Squirrel 20:40" (photos)

Personal automation, Time of Day 20:40, Run Immediately:

1. **Find Photos** where Date Taken is today, sorted oldest first, limit 30.
2. **Repeat with Each**:
   1. **Convert Image** to JPEG (an iPhone photo is HEIC; tiffin refuses HEIC with `415 UNSUPPORTED_MEDIA`). **Resize
      Image** to width 2048 keeps it well under 10 MB.
   2. **Base64 Encode** the JPEG (Line Breaks: None).
   3. **Get Contents of URL** `https://app.tiffin.club/api/ingest/photo` (staging: `https://staging.tiffin.club`),
      Method POST, Headers `Authorization: Bearer tf_ing_…`, Request Body JSON:
      `capturedAt` = Repeat Item's Date Taken (ISO 8601), `idem` = Repeat Item's name,
      `photo` = Dictionary `{ base64: <Base64 Encoded>, type: "image/jpeg" }`, `caption` (optional, at most 500).
3. Answers: `201` kept, `200` already kept, `413 TOO_BIG`, `415 UNSUPPORTED_MEDIA`, `429 INGEST_LIMIT` (the day's most).

## 3. A spoken note (three times a day)

The words are made on the phone, so the server pays for no speech-to-text:

1. **Dictate Text** (Stop Listening: After Pause).
2. **Get Contents of URL** `…/api/ingest/note`, POST, the same header, JSON
   `{ "capturedAt": <Current Date ISO 8601>, "text": <Dictated Text>, "source": "shortcut_note" }` (at most 4,000 characters).

A memo sent as audio (`/api/ingest/voice`, `audio: { base64, type: "audio/mp4", ms }`, at most 8 MB and three minutes)
is kept and waits, marked `STT_OFF`, until a server transcriber is chosen.

## 4. The vault's daily note (once a day)

A script or an Obsidian plugin posts the day's note as a document:

```bash
curl -sS https://app.tiffin.club/api/ingest/note \
  -H "authorization: Bearer $TIFFIN_INGEST_TOKEN" -H 'content-type: application/json' \
  --data "$(jq -n --rawfile t "Daily/$(date +%F).md" --arg p "Daily/$(date +%F).md" \
     '{capturedAt: (now | todate), source: "vault", path: $p, text: $t, idem: $p}')"
```

At most 200 KB; `path` is inside the vault (never absolute, never `..`). The token lives in the script's own
environment, never in the vault.

## 5. The person's agent drafts the day

With tiffin's MCP connector (Claude, Hermes, or an n8n MCP node), after the day's drops:

1. `squirrel_inbox { number: true }` numbers the day's new items `#01…#NN` by when each was taken, once and never again,
   and lists them.
2. The agent decides each item (lead, support or archive with A, B or C; noise; edit_request; question), writes a one-line
   insight for each photo and an essay in en or ko whose claims mark their item as `[[#03]]`.
3. `squirrel_draft` sends it whole. Every decision but noise names its items in `sourceRefs`; a draft with an empty one
   is kept nowhere (`SOURCE_REQUIRED`, HTTP 422 on `POST /api/issues/{day}/draft`).
4. The person opens the journal (Profile → Open journal), sorts with A/B/C, edits the essay and taps **Approve**. Only
   that tap may spend on the voice.
5. `squirrel_events { issue, after, wait: 25 }` tells the agent what the person changed (`triage.set`, `essay.save`,
   `issue.approve`, `tts.ready` or `tts.failed`) before it drafts again.

## 6. What the person gets back

- The issue's voice: `GET /api/issues/{id}/audio?v={sha16}`, their session only, ranges answered `206`.
- What they dropped in: `GET /api/squirrel/items/{id}/media`, their session only, ranges answered `206`.

Anyone else, a token, or no session gets `404` from both.
