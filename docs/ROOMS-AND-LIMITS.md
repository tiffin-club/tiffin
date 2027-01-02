# Rooms, and what one work may weigh

Status: **M1 only** (the schema and the numbers: `app-shell/migrations/0136_rooms.sql`, `app-shell/src/room/limits.ts`, held by
`app-shell/tests/rooms-schema.test.ts`). Nothing opens a room, no door takes a larger work, and `MEMBERSHIPS` stays off. The words are `CONTEXT.md`'s:
**Room**, **Membership**, **Lounge**, a **spin-off** and its original.

## To decide before M2

| | Question | Proposed |
|---|---|---|
| **D1** | Who holds the connection: the app, or the page with a token of its own? | The app. The page's CSP stays as it is ("Who holds the connection") |
| **D2** | What does the monthly ceiling count? | Two purses that never touch: one all Free makers share, let out day by day, and each member's own. Stopped in tiffin's code |
| **D3** | Who opens a room, who comes in, and whose minutes are they? | A signed-in player opens it, anyone with its invite comes in, nobody is matched with strangers, the minutes are the maker's. A page with a room is not given the camera, the microphone or the place |
| **D4** | A work over 30 MB: when do the doors open, and what of a Free person's spin-off of one? | Once the three things under "100 MB" are there. A spin-off may be as large as its original |
| **D5** | Max's and Team's own numbers | Not in this file. In code once decided |

## What a maker gets

A maker with no server puts up a page that plays by itself (v1), and later the same page with a room (v2). Same address, same link, same line.

```js
// pace 'moving' or 'turns'. state: what is so of a player, each number with its smallest step. Always answers; never an error for want of a room
const room = await tiffin.room({ people: 6, pace: 'moving', state: { x: 1, y: 1, tilt: 0.01 }, near: 600 });
if (room.alone) startBots();                          // no room to be had: the page plays as v1 did
function draw() {                                     // every picture
  me.move(); room.set(me);                            // one's own from one's own hand, at once: nothing waits for the room
  for (const id of room.people) if (id !== room.me) show(id, room.of(id)); // the others, between two things that were so
}
room.on('message', (from, data) => apply(from, data));
room.on('people', () => draw(room.people));
if (room.me === room.host) keepScore();
room.send({ took: coin }, room.host);                 // something that happens. What is said within one beat goes together
button.onclick = () => room.invite();                 // the app's own share sheet
```

```ts
type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Pace = 'turns' | 'moving';                         // a turn, a card, a vote; or everybody moving at once. 'turns' if not said
type Alone = 'OFF' | 'NOT_HERE' | 'FULL' | 'SPENT' | 'OVER';

interface Tiffin {
  supports(name: 'room'): boolean;                    // false on every bridge of today, so v2 can be written now
  room(options?: { people?: number; pace?: Pace; state?: Record<string, number>; near?: number }): Promise<Room>;
}
interface Room {
  /** Why the page plays by itself; null in a room. It may change while playing, and 'alone' is heard. */
  readonly alone: Alone | null;
  /** Ids of this room alone, new each time: no name, no account. */
  readonly me: string;
  readonly people: readonly string[];
  /** Whoever has been in longest: the one page that settles what is so. Another takes over when they go. */
  readonly host: string;
  /** All that is so of me now, as often as the page draws. Only what `state` names goes, and only where it changed. */
  set(state: Record<string, number>): void;
  /** What is so of somebody else, as it is to be drawn now; null before the first of it. */
  of(id: string): Readonly<Record<string, number>> | null;
  /** Something that happens: to everyone else, or to one. False where it was not sent: more than one frame holds before the next beat, the second's bytes are spent, or no room. */
  send(data: Json, to?: string): boolean;
  on(what: 'message', hear: (from: string, data: Json) => void): () => void;
  on(what: 'people' | 'alone', hear: () => void): () => void;
  invite(): Promise<void>;                            // in a tap, as tiffin.ask() is
  leave(): void;
}
```

**Three versions of playing together**, each a version of the same page, and none of them asked of a maker:

| | The page says | One player sends | For |
|---|---|---|---|
| v1 | nothing | nothing | alone, or against bots. Every page of today |
| v2, turns | `capabilities: ['room']`, `pace: 'turns'` | 1 frame a second, 5 at once after a pause | cards, boards, quizzes, votes, drawing in turn |
| v2, moving | `capabilities: ['room']`, `pace: 'moving'` | 10 frames a second, 20 at once after a pause | everybody moving at once |

A faster one, for action games, is not promised: M3 says whether it can be.

`alone` says `OFF` (rooms are off here), `NOT_HERE` (played where no app holds the page: an AI chat, a packaged TV, tiffin's own check), `FULL`, `SPENT` (no minutes
left) or `OVER` (the room ended). None of them stops the page or its link.

The app's own side (M2):

| | Asks | Answers |
|---|---|---|
| `POST /api/rooms` | `{page, k?, pace}` signed in | `{invite, token, until, people}`, or `{alone}` |
| `POST /api/rooms/join` | `{invite, k?}` | the same |
| `GET /api/rooms/socket` | an upgrade, the token in `Sec-WebSocket-Protocol`, never in the address | `101`, or `403` |
| frames up | one a beat, in bytes: the seats it is for (a bit each), the length of what is so, what is so, and then what was said since the last beat, as JSON `[[data, to?], …]` | |
| frames down | | the same, with the sender's seat in the first byte; and as text `{t:'people', list, host}`, `{t:'over', why}` |

## How it stands together

```
 a phone                                                         Cloudflare
┌───────────────────────────────────────────────┐
│ the app (app.tiffin.club)                     │
│   web/src/rooms.ts                            │   wss, same origin   ┌──────────────────────────────┐
│   holds the token and the one connection ─────┼─────────────────────▶│ the app's Worker             │
│   paces, measures, says "alone"               │   token, once        │  origin, token, page, link   │
│        ▲ MessagePort, given to the page       │                      │  room to spare? (D1)         │
│        ▼ that proved itself (NONCE)           │                      └──────────────┬───────────────┘
│ ┌───────────────────────────────────────────┐ │                                     │ binding (script_name)
│ │ the page: an iframe with no origin        │ │                      ┌──────────────▼───────────────┐
│ │ sandbox allow-scripts allow-pointer-lock  │ │                      │ rooms/ : a Worker of its own │
│ │ connect-src: its own files, never wss:    │ │                      │  Durable Object per room     │
│ │ tiffin.room() in bridge.client.js         │ │                      │  name = page id : room id    │
│ └───────────────────────────────────────────┘ │                      │  hibernating WebSockets      │
└───────────────────────────────────────────────┘                      │  passes frames on, keeps none│
                                                                       └──────────────┬───────────────┘
   D1: rooms (who counts, until when) · spend (minutes held and given back) ◀─────────┘ closed, minutes back
```

The class lives in a Worker of its own, as `bell/` does, because the app's release goes out in steps and can bring none.

### Who holds the connection

| | A. The app, for the page | B. The page, with a one-time token |
|---|---|---|
| The page's CSP | unchanged | `connect-src` opens to a socket host, for the page's own code |
| Where the token is | in the app; the page never sees it | in code the maker wrote, and any library in it |
| Origin at the server | the app's, checked | `null`, the same as any sandboxed page anywhere |
| What a page could send out by it | frames to the room it is in, paced and measured before they leave | anything the socket takes, whenever it likes |
| Added on the way | one message between two windows. To be measured in M3 | nothing |
| Work at the object | the same | the same |
| Works with no app around it (AI chats, packaged TV) | no: `alone` is `NOT_HERE` | yes |

**A, with B's token on the app's own connection.** It keeps the one-origin sandbox, which B gives up, for one hop inside the phone. B's only gain is where no
app stands around the page, and there the page plays by itself. Sending each frame as a request through the Worker was left out: it does the same work twice, and nothing can be
pushed back down.

### Light for any page

No game server stands behind a work. The object runs nobody's code, keeps no world and has no tick: one phone, the host, settles what is so, and every phone draws. What makes
that light is the bridge's work, the same for every page, so a maker writes `set()` and `of()` and no more. The numbers are `STATE`, `PACES` and `ROOM` in `src/room/limits.ts`.

| | How | Who |
|---|---|---|
| **Changes only** | Once a beat, the numbers that differ from the last whole one everybody had. All of them go again every 50 beats and whenever somebody comes in or back. Nothing changed: one last frame, to everybody near or far, says where it stands, and then none goes | the sender's bridge |
| **Whole steps** | A number goes as its count of the step the page named, in one to five bytes. Its name never goes: names and steps are told once, on coming in | the sender's bridge |
| **Who is near** | Further off than `near`, by the state's `x`, `y` and `z`, somebody hears one beat in 4. The host is never far. Of what is so, the object reads only which seats it is for. This is for lightness and hides nothing: what a player must not see is sent to the others alone, with `send(data, to)` | the sender's bridge |
| **Ahead, and between** | One's own player is drawn from one's own hand and never comes back. What two may both claim (a coin) the page shows at once, asks the host, and takes the host's word. The others are drawn 2 beats behind, between two things that were so; with nothing newer they go on for 2 beats and stand. In turns `of()` is the last thing heard. What must not be drawn between two (a score, a jump) is said with `send()` | the page, and `of()` |
| **One budget** | At most 64 numbers a player, and 4,096 bytes a second of everything one player sends | the bridge, and the object again |

**How light.** The aim is a hundredth of the bytes of the plain way, in which each page sends all of its state as JSON at every drawn picture. By arithmetic, for eight players of three numbers each, a
phone hears so many times less (M3 measures it):

| | Frames alone | With the packets' own headers |
|---|---|---|
| Spread over a world, pausing now and then | 112 to 203 | 32 to 58 |
| Spread over a world, never stopping | 74 | 21 |
| All near, never stopping | 35 | 10 |

### Today's sandbox, and a room

| Step | Today | With `tiffin.room()` |
|---|---|---|
| The page loads | sandboxed, no origin, own files only | the same |
| It asks for something | `{tiffin:'ask', n, op, body, nonce}` to the app, an answer within 8 s | the first ask is the same, and a MessagePort comes back |
| Between players | nothing: a page reaches nobody | page → port → app → socket → object → the others' app → port → page |
| What leaves the phone | what `tiffin.action()` and `load()` are allowed | that, and paced frames to one room |
| What is kept | `page_state`, a person's own | the room's row and its minutes. Never a frame |
| A page of today | plays | plays the same: it asks for nothing new |

## v1 to v2 and back

- `page_versions.capabilities` is said by the maker with a version (`publish_page`, `update_page` in M2) and belongs to that version. NULL plays by itself: every version of today.
- `update_page` keeps the page's id, so the shared link (`link_gen`) and the line (`remixed_from`, `remixed_version`) do not move. `rooms-schema.test.ts` puts a page up, takes a spin-off of v1, changes it to v2 and opens the first link again.
- `record()` (`versions.ts`) does not carry `capabilities` yet. M2 has it read as `model` is, from the last version of the same html: new data alone keeps the room, bringing v1 back ends it, and bringing v2 back has it again.
- Everyone in a room plays the version it was opened with (`rooms.version`), so an update in the middle of a game changes nobody's rules.
- The room is the original's: whoever plays the Lounge copy and whoever has the link meet in one. A spin-off has another id and so its own rooms, and carries the capability over as it does its
  open source.
- A page that asks for a room without having said so gets `alone: 'OFF'`, and its maker's agent is told at upload.

## What a room is held to

`ROOM` in `src/room/limits.ts` is the most any room may be. A membership gives less, never more.

| | |
|---|---|
| Players in a room | 8 |
| A room is over | the moment nobody is in it; after 5 minutes in which no player touched their screen or keys; after 60 minutes (30 for a Free maker's) whatever happens |
| Frames from one player | by pace, above; 4,096 bytes each, and 4,096 a second together |
| Free makers, all together | 10,000 room-minutes a month (UTC), let out in equal days; what a day leaves is there the next |
| One Free maker | 60 room-minutes a day, one room at a time |
| A member | their own minutes (D5) for each month paid for, from the day it began, whatever anybody else has used |

**Two purses.** What everyone who is Free may use is one number, however many they are. A member's minutes are their own: they are not taken from the shared ones, and the shared ones running out stops no member's room. So the most that
can ever be open is the shared month and the sum of the members' own, both known before the month begins.

**The circuit breaker** holds a room's whole life before it opens and gives back the minutes not begun when it closes, to the day and the purse they came from. Run against the migration for 31 days across the end of a month, with 1,000 Free makers asking every half hour and 28 members
opening all they may: the shared purse never passed what was let out, and no member was refused with minutes left.

```sql
-- One D1 batch, so both or neither. :free_so_far is freeSoFar(now). A member's :day_own is their whole month, and :own_from to :own_to the days of
-- the month they paid for; a Free maker's are the UTC month's.
INSERT INTO rooms (id, page_id, version, person_id, people, pace, purse, opened_at, until)
SELECT :id, :page, :version, :who, :people, :pace, :purse, :now, :now + :mins * 60000
WHERE (SELECT COUNT(*) FROM rooms WHERE person_id = :who AND closed_at IS NULL AND until > :now) < :open_own
  AND (SELECT COALESCE(SUM(n), 0) FROM spend WHERE key = 'room:' || :who AND day = :day) + :mins <= :day_own
  AND (SELECT COALESCE(SUM(n), 0) FROM spend WHERE key = 'room:' || :who AND day BETWEEN :own_from AND :own_to) + :mins <= :month_own
  AND (:purse = 'own' OR (SELECT COALESCE(SUM(n), 0) FROM spend WHERE key = 'room:free' AND day BETWEEN :month || '-01' AND :month || '-31') + :mins <= :free_so_far);
INSERT INTO spend (key, day, n)
SELECT k.key, :day, :mins FROM (SELECT 'room:' || :who AS key UNION ALL SELECT 'room:free' WHERE :purse = 'free') k WHERE EXISTS (SELECT 1 FROM rooms WHERE id = :id)
ON CONFLICT(key, day) DO UPDATE SET n = n + excluded.n;
```

- **Off by default.** Rooms open only where a var `ROOMS` says `on`, which is nowhere, and a count that cannot be read opens none. It does not depend on `MEMBERSHIPS`: that one off means nobody is held, and a room is always held.
- **Nothing stands by.** Opening a room wakes its object, which writes down that it is open and sets its alarm; an object with nothing written in it refuses every connection. A room is there from the first player in to the last one out (`empty_ms`). As the last one leaves, `closed_at` is written, the minutes not begun go back, and the object empties its storage and its alarm: between games there
  is a closed row and nothing else. One nobody came into within `token_ms` is over too. Coming back to one's seat holds while somebody else is still in; after that the page hears `OVER`, plays by itself and may ask for a new room. A phone lost without a word
  is gone once its connection is found closed, at the latest after the 5 minutes. Should the object end before it could say so, the row is over at `until` by itself and its minutes stay counted.
- **The object ends itself.** It closes its own connections at `until`, and when nobody plays. A game that sends its state by itself is not somebody playing: the bridge knows a person's own press (`isTrusted`, `gestureAt`), and the app
  tells the object of one at most once a minute.
- **Asleep between frames.** `ctx.acceptWebSocket`, no timer, no request going out, nothing written per frame; keep-alive by the automatic answer. One alarm, for nobody coming in, for nobody playing and for `until`.
- **Pace.** The bridge puts everything a page says within one beat into one frame, so a page may call `send()` on every drawn picture. The object counts again, and closes a connection that keeps going over. A phone that falls behind is dropped and
  comes back to what is so now, not to what it missed.
- **Soft for people.** With no minutes left the page plays by itself. No link stops and nothing is taken down.

## Security

| | How | When |
|---|---|---|
| A page's CSP and sandbox are not touched | no `wss:` in `connect-src`, no `allow-same-origin`; a test reads the header | M2 |
| A room cannot be guessed | 128 random bits, never told to the page | M2 |
| A token cannot be made | HMAC-SHA256 under a key of its own from `VAULT_SECRET` (HKDF info `room-token`, apart from `page-link`), compared by `same()` | M2 |
| A token opens one thing, once | names page, link number, room, version, seat and end (60 s); the object keeps a used one until it ends, a room with a `closed_at` is refused before its object is woken, and an emptied object refuses whoever comes, so a token used before the end opens nothing after it | M2 |
| A room is one page's | object name `page id : room id`, and the token's page must be the room's | M2 |
| Only who may see the page comes in | `canSee` at opening and at joining; Stop link and New link close its rooms | M2 |
| Only the app connects | `Origin` must be the app's own, before the object is woken | M2 |
| The page that asks is the page that plays | the bridge's NONCE, and a port handed to that document alone | M2 |
| What comes in is checked twice | size, pace, seats, JSON: in the app and in the object. The sender's seat is written by the object, never read from the frame. Numbers the room did not name are dropped by whoever hears them | M2 |
| Nobody is flooded | per player, per room, per person, all Free makers together; `RATE_LIMITED` on opening and joining | M2 |
| A visitor cannot use up a maker's minutes | the minutes are the maker's (D3), so whoever opens rooms has a day's count of their own as well | M2 |
| Another player's words are only data | the guide tells makers to draw them as text; the sandbox holds a page that does not | M2 |
| Nothing of a player leaks to the maker | ids of one room; no name, account or address. No camera, microphone or place in a page with a room (D3), since a maker who plays along would receive it | M2 |
| Nothing said is kept | no frame in D1, R2 or a log. The row names whose minutes, not who played | **M1**, a test |
| It goes with the account and with the page | `forget.ts`, `erasePage`, `forgetPages`, `keeps.ts` | **M1**, a test |
| It can be shut at once | `ROOMS` off opens none and closes what is open | M2 |

## 100 MB for Pro, Max and Team

Decided: one work stays at 30 MB for Free and may be 100 MB for Pro, Max and Team. Over a limit nothing is deleted and no link stops: the check waits, and its place in the Lounge.

| | Free | Pro | Max | Team |
|---|---|---|---|---|
| One work, before | 30 MB | 30 MB | 30 MB | 30 MB |
| **One work, after** | 30 MB | **100 MB** | **100 MB** | **100 MB** |
| All works, today | 1 GB | 10 GB | Pro's | Pro's |
| Checks a month, today | 100 | 300 | Pro's | Pro's |
| Rooms: open at once, players, minutes a month | D5 | D5 | D5 | D5 |

`limits.work` is only told today (`GET /api/membership`); no door reads it. Changing that number alone would promise what every door refuses. What stands between 30 and 100:

1. **The way in.** `bundle.ts` holds a whole page in memory, a spin-off (`remix.ts`) holds it again as base64, and an isolate has 128 MB. Over 30 MB a page has to go file by file to R2, as the app's own `PUT` of one file already does (`bundle.ts`). `carried` leaves
   out what is past 30 MB. One file stays at 16 MiB.
2. **The check.** The box takes 48 MB (`cside/box/body.mjs`, `src/make/box.ts`). Until it takes more, a heavier work is up by its link and waits outside the Lounge.
3. **The phone.** The Lounge already does not load a neighbour over 5 MB ahead (`HEAVY`, `web/src/inplace.ts`). Missing: a work over 30 MB on screen waits for a tap on a phone, with its size on it, and a test that holds both.

## The pull requests

One task each, in this order.

| | Title | What | State |
|---|---|---|---|
| 1 | `feat(room): a room has its schema and its limits, and nothing opens one yet` | 0136; `src/room/limits.ts`; a room goes with its page and its person; `CONTEXT.md` Room; `docs/ERD.md`; this file | **M1** |
| 2 | `feat(membership): one work may be 100 MB for Pro, Max and Team, once the limits hold` | `PAGE_ALL_PAID_MAX`; `work` in Pro, Max and Team; `workOf(env, tier)`, 30 MB for all while `MEMBERSHIPS` is off, and `/api/membership` tells that one; the test that held 30 MB for every tier; the Membership entry | next, on a branch of its own. `kept`, `checks` and rooms by tier follow with D5 |
| 3 | `feat(app): a heavy work waits for a tap on a phone, and says its size` | number 3 above | after D4 |
| 4 | `feat(room): two phones in one room, on staging` | **M2**: `rooms/`, the three addresses, the token, the breaker, `tiffin.room()`, `capabilities` in the connector | after D1 to D3 |
| 5 | `test(room): what a room takes, on two phones` | **M3** | after 4 |
| 6 | `feat(connector): a work over 30 MB comes in file by file` | numbers 1 and 2 above | after 3 |

**M2 begins with one measure**, before the rest is built: how long one object is awake while eight players send, at each pace, and with four rooms in one object. Where it sleeps between frames, a room is an object of its own, as drawn above. Where it stays awake,
several rooms of one region share an object, each room's sockets under a tag of its own; the object runs no maker's code either way.

**M2 is done when** two simulated phones on staging play one page together; a third with no invite gets nothing; a used, late, or other page's token gets `403`; the 9th player hears `FULL`; a room where only the pages go on sending closes; one whose last player left is closed, its minutes back and its object empty, and its token gets `403`; Stop link closes it; and the
same page plays by itself with `ROOMS` off, in an AI chat and in tiffin's own check. To settle in it: whether `'self'` lets the app open its own `wss:` in WebKit (`src/shell.ts`), and how the object
notices a phone that reads too slowly.

**M3 measures**, on two real phones, one on wifi and one on mobile data, for 60 minutes at each pace, and once more at 20 frames a second with `PACES.moving` raised on staging for that run:

| | How | Held to |
|---|---|---|
| From one page to the other | half of a round trip, p50 and p95 | p95 at most 120 ms in one region |
| The app's part of it | page to app and back, no network | p95 at most 5 ms |
| How light it is | bytes of the frames a phone hears in a minute of play, headers apart, against the plain way above | a hundredth with players spread over a world who pause now and then, a thirtieth with all of them near |
| How long the object is awake | its active time and requests by room-hour, at each pace | `FREE_ROOMS` is set again from it |
| Coming back after a lost connection | aeroplane mode, 5 s, with somebody else still in | in the same seat within 3 s |

Over any of these, rooms stay off and the design is read again, B included.
