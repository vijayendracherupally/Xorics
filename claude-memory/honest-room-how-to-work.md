---
name: honest-room-how-to-work
description: "How to actually get work done on Honest Room — what this machine can and cannot do, and what wastes time"
metadata: 
  node_type: memory
  type: reference
  originSessionId: b4bf641a-883a-4bf3-ad18-f6266faf55eb
  modified: 2026-09-10T15:16:46.520Z
---

Hard-won on 7–8 September 2026. The project `CLAUDE.md` carries the full detail;
this is the short version and the things that cost the most time.

**Read `CLAUDE.md` before touching anything.** It has the commands, the design
system, the speech setup, the traps. `web/AGENTS.md` additionally requires
reading `node_modules/next/dist/docs/` before writing Next code — this Next 16
differs from training data.

## What this environment cannot do

- **The Bash tool has no outbound internet — EXCEPT Supabase, which works.**
  A standalone node script calling a *model* API hangs until killed; the same
  call from a route handler works. Diagnose third-party APIs by adding a
  temporary probe to a route and calling it from the browser. **But Supabase
  Realtime and PostgREST reach fine from Bash**, confirmed 8 September by
  running `check-lobby.ts` and then `check-door.ts` end to end. That is a much
  bigger deal than it sounds — see the verification section below.
- **Node's type stripping refuses TypeScript that `tsc` accepts.** Constructor
  parameter properties (`constructor(private x: T) {}`) fail with
  `ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`, and relative imports need an explicit
  `.ts` extension or `ERR_MODULE_NOT_FOUND`. Both bit on 8 September. Any
  `src/lib` file you want a `check-*.ts` to import must be written longhand,
  with `.ts` on its own relative imports. It is worth the small ugliness: it is
  the difference between testing the class that ships and testing a copy of it.
- **The in-app browser blocks the microphone.** Any live-audio path is
  unverifiable there. Verify the plumbing and the denied path, then say plainly
  that live audio is untested rather than implying otherwise.
- **Its console buffer survives reloads,** and editing files with the page open
  produces phantom React hook-order errors from Fast Refresh. Hard-reload and
  check the UI still responds before believing a console error.
- **Heredoc + Python `.replace()` silently mangles backslash escapes.** Bit
  again on 8 September. Anything containing an escape goes through the Edit tool
  or a script written with the Write tool — never a `<<'EOF'` heredoc.
- **Line endings are mixed across this project and its memory files**, because
  several scripts have spliced them. A multi-line anchor written with `\n` will
  silently fail to match a CRLF file and the assert is the only thing that saves
  you. Read as bytes, normalise to LF, write back with `newline='\n'`.
- **Screenshots come back black or stale** when Claude's window is behind
  another one, and the tool times out rather than saying so. Do not conclude the
  page is broken: check with `get_page_text` or a DOM query first. A blank
  screenshot has never once meant a blank page here.
- **More than one Claude session can be working in this folder.** On
  8 September another one was driving the running app (it made an account in his
  Supabase project) while this one edited files. Nothing collided, but check
  before assuming a file is as you left it:
  `find src server -name "*.ts*" -newermt "-2 hours"`.

## The loop that works

Write → `npx tsc --noEmit` → `npx eslint src server` → the relevant
`node server/check-*.ts` → then actually open it in the browser and drive it.
The browser pass is not optional: it found the missing word-weighting on the
typed route, the mobile ordering, and the swallowed API error, none of which
typecheck or lint could see.

React 19 lint rules are **errors**: no `setState` in an effect body, no writing
a ref during render, no `Date.now()` during render. Derive, use
`useSyncExternalStore` for environment facts, or `useState(() => Date.now())`
for a clock read once at mount. Never reach for a disable comment.

**And a rule the linter enforces that is worth understanding rather than
working around: no side effect inside a `setState` updater.** React runs
updaters twice in development to catch impure ones. A `fetch` in there fired two
requests per turn of the assessment and double-counted everything on screen.

## Verifying things that seem unverifiable

Three techniques, all used for real on 8 September, all of which turned "cannot
be checked here" into "checked".

- **Behind auth**: stub `useUser` to return a fake user, verify, revert
  immediately. **Put the stub at the END of the function**, not the top — an
  early return skips the hooks below it and React throws a hook-order error
  that looks exactly like a real crash.
- **A screen that only appears after a timer**: shorten the constant
  temporarily. Make sure a check suite pins that constant (`check-room.ts` pins
  `ROOM_MS`), so the suite fails loudly if you forget to put it back.
- **Anything peer to peer**: two browser tabs are enough and you do not need two
  accounts. The partner exchange, the room, the notes channel and the
  both-must-press handshake at the half hour were all verified that way, over
  real Supabase Realtime.
- **Anything in the LOBBY, which two tabs cannot do** — two tabs share one
  Supabase session, so they are one presence key and one person. The answer
  found on 8 September, and it is the best tool in this file: **drive the
  shipping class from node, with one `createClient` per fake person, on a random
  channel topic.** `server/check-door.ts` does this for the whole consent
  protocol — nine people, five scenarios, real network. Give the class an
  overridable topic so a test can never put a phantom in front of a real person
  waiting in `lobby`.
  **This found two bugs nothing else would have**, both of which strand a real
  user in an empty room, and neither of which a browser can show you: a message
  handler written for one path silently dropping the other path's message, and a
  "have I seen them in the waiting list" guard that refuses the one browser
  which cannot work the answer out alone. Race conditions between two browsers
  are the entire failure surface of this product and they are invisible to
  typecheck, lint, pure tests and clicking.
  **Give every scenario its own topic.** Presence takes 2–3s to release somebody
  who left, so scenario N+1 auto-matches instantly with the ghost of scenario N
  if the sentences repeat. Cost a full run to see.
  **And mind the ladder while writing assertions**: with a crowd of 2 the widest
  rung is 6 seconds, so a scenario needing more than that must stand a third
  body in the room to get the crowd-of-3 ladder (12s / 30s).

What still cannot be checked here is anything needing a microphone, and anything
needing two *different* accounts.

## Measure the screens, do not look at them

Found on 9 September, after the door screen: **every desktop artboard is
1440×900, and screens built from them overflow it.** Looking at a screenshot
does not show you this — the page just scrolls and the screenshot is of the top.
Measure instead: set the viewport to 1440×900 and compare
`document.documentElement.scrollHeight` against `innerHeight`, then check where
the action bar's `getBoundingClientRect().bottom` actually is.

**Measure the state the screen is used in, not the state it loads in.**
`/debrief` is exactly 900px empty and 1035px the moment somebody answers, so the
empty measurement is clean and the real one is broken. Drive the textarea with
the native setter plus an `input` event — React ignores a plain `.value =`:

```js
const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
set.call(ta, text); ta.dispatchEvent(new Event('input', { bubbles: true }));
```

**Check 390×844 as well, for a different bug: sideways scroll.** Use
`documentElement.scrollWidth > clientWidth`. Two screens scrolled horizontally on
9 September, both from a footer whose two buttons had no `md:flex-row`. Note a
deliberate negative-margin bleed reports as an internal overflow and is fine —
check whether it exceeds the *page*, not its parent.

**Verifying CSS state costs two false alarms if you read it wrong.** A
`getComputedStyle` read during a transition returns the interpolated value, so a
hover rule looks broken when it is working — read it several times, a few hundred
ms apart, and watch it settle. `:hover` cannot be triggered by dispatching a
mouse event either; use the browser tool's `hover` action with a ref, and make
sure the ref came from the SAME `find` call rather than an earlier batch.

**And run `npx tsc --noEmit` after every edit, not at the end.** A JSX comment
put above a component's root element is a parse error, and the way it showed up
was an unrelated screen measuring blank — the dev server was serving an error
page and the measurement dutifully reported 900px and no buttons.

## Design canvas

Artboards are `design/v2/*.dc.html`, published via the `design` skill's
`seed-canvas.mjs`. Never hand-edit the generated `black-and-paper.html`. Run
`/design` first in a new session to re-extract the skill and find its base
directory. Republish to the **same file path** with `contract: "0.1.31"` to keep
the URL in [[honest-room-artifacts]].

## What he actually wants from a turn

Something he can run. He does not judge this product from artefacts — *"you try
it out loud before saying your word."* Given a choice between another screen and
making an existing one real, make it real. See [[vijayendra-founder]].

## Faking a camera and a microphone, so the media path IS testable here

The in-app browser blocks `getUserMedia` and it always reports `denied`, which
for a long time meant "the live-audio path cannot be verified from this
machine". That is only half true, and the half that is false hid a real bug for
weeks (screen share was broken for anybody with a working microphone; see
[[honest-room-build-state]]).

**Both devices can be faked with no permission prompt at all:**

- microphone: `new AudioContext()` -> `createOscillator()` -> `createGain()`
  (turn it down) -> `createMediaStreamDestination()`. `.stream` carries a real
  `audio` track in `readyState: 'live'`.
- screen or camera: a `<canvas>` with a `setInterval` draw loop and
  `canvas.captureStream(10)`. A real `video` track, and drawing a frame counter
  into it makes it obvious on the far side.

Assign them over `navigator.mediaDevices.getUserMedia` / `getDisplayMedia`.

**The catch: a full `navigate` wipes the patch.** So patch on a page that can
reach the target by CLIENT-SIDE navigation and go from there - for a room, patch
on `/` and use JOIN BY ROOM CODE. Two tabs in one room is enough for the whole
peer-to-peer path, and both tabs can be driven at once.

This is how a WebRTC change should be checked from now on. What still cannot be
verified is a real device, real permissions, and two different networks.

## 10 September — watching the lobby from outside the browser

The lobby now lives in the root layout (`components/Waiting.tsx`), and "does
somebody stay in the lobby while they move between tabs" is a question about a
browser AND a network at once. The answer that worked, and the one to reuse:

- **Point the provider at a PRIVATE topic for the length of the check**, never
  `lobby` - a stub person in the real lobby is a phantom in front of a real
  person. `Lobby`'s constructor takes a topic as its third argument. Stub
  `useUser` (at the END of the function) and stub `mine` in Waiting.tsx to a fake
  open doubt, mark every stub `TEMPORARY`, and grep for the marker after
  reverting.
- **An observer in node**: `createClient` per person, subscribe to the private
  topic with `presence: { key: 'observer', enabled: true }`, log `join` /
  `leave` / `sync` with timestamps. Run it in the background, redirect to a file,
  then drive the browser with CLIENT-SIDE clicks on the rail
  (`nav.rail a[href="/lobby"]`) - a full `navigate` remounts the provider and is
  not what a person does. Proven that way: no leave through five tab moves, a
  leave on entering a room, back after.
- **A knocker in node**: track a fake peer, wait ~4s for presence to converge,
  then broadcast `enter` `{from, to}`. **Put the pair's refusal key in the
  knocker's `avoid`** (`refusalKey` from `joining.ts`) or the matcher pairs the
  two instantly and skips the door - a stub doubt that is minutes old is already
  at "anyone will do". Log broadcasts addressed to it to see the `no` arrive.
- A `.mjs` in the scratchpad cannot resolve `@supabase/supabase-js`; use
  `createRequire('D:/1New_Attempt/Claude1/web/package.json')`, and
  `await import('file:///D:/.../src/lib/joining.ts')` for a pure lib (type
  stripping handles it). Run with `node --env-file=.env.local` from `web/`.

## 10 September evening — faking the speech SERVICE, and his dev server

- **His own `npm run dev` may already hold ports 3000-3002.** `preview_start`
  by name then crashes (EADDRINUSE on signaling/relay, "another next dev is
  running"), and navigation "fails". Do not kill it; `preview_start({url:
  'http://localhost:3000'})`. Edits hot-reload into his session, so keep any
  temporary stub (useUser, a private lobby topic) to a minute or two.
- **The whole speech path can be driven with no microphone**: on `/speak`,
  replace `window.WebSocket` with a function that returns a fake for URLs
  containing `:3002` or `deepgram` (pass everything else - Supabase - to the
  real one), fake `getUserMedia` with an oscillator stream, press the mic, then
  call the fake's `onmessage` with Deepgram-shaped JSON
  (`{type:'Results', is_final, channel:{alternatives:[{transcript}]}}`). Patch
  IN PLACE on /speak - the socket is only created on the mic press, so no
  navigation is needed. The mic start takes ~3-4s; check `aria-pressed` before
  toggling or you pause it.
- **Editing a layout-level file (Waiting, Shell, globals.css, Joining) does a
  FULL reload** and wipes every patch. Never edit while a reproduction is set
  up; do the repro alone, then edit.
- **Real clicks need**: `resize_window` to a real size first (the hidden pane
  has a 0x0 viewport - rects come back nonsense), and a `screenshot` inside the
  SAME batch as the click. Convert CSS px to the screenshot frame (1280 wide ->
  800 frame = x0.625).
- **Screenshots time out when his window is in front**; measure with JS instead.
- **A node script holding a Supabase client never exits** - `removeAllChannels()`,
  `realtime.disconnect()`, then `process.exit(0)`, writing output to a FILE (a
  pipe plus exit trips the Windows libuv assertion).
- **Check which model answered before believing a bad reading**:
  `/api/read?check=1` from the page. On 10 Sep Gemini was 429 (free tier, 20/day)
  and the word list was answering.

## 10 September — timing and measuring, and the traps in both

- **Measure every route at once with hidden iframes**: one script that loads each
  path in an off-screen `<iframe>` at `innerWidth x innerHeight`, waits, and
  reads `scrollHeight`, sideways overflow, every button's height and computed
  font size, and characters per font size. That is how "nine button heights" and
  "every route exactly 900" were measured rather than eyeballed.
- **Timing navigation: front the tab (`tabs_select`) and detect arrival with a
  MutationObserver** (the rail's `aria-current` link matching the target, plus
  the main having text). A background tab's `setInterval` is throttled to 1s, so
  a polling timer reports ~1000ms for everything and looks like a slow app.
  `honest-room-prod` in `.claude/launch.json` serves a production build on 3005
  for real numbers; the dev server's are inflated by on-the-fly compiling.
- **The pane is usually hidden**, so `document.hidden` is true: CSS entrance
  animations freeze on frame one (a heading at opacity 0 is not a bug), and long
  in-page timer chains stretch unpredictably. **`javascript_tool` gives up at
  45s but the page script keeps running** - it went on to call `history.back()`
  after I had already taken over, so the browser went back twice. Keep each
  script short and split long sequences across calls.
- **`process.exit()` in a check script can crash node on Windows** with a libuv
  `UV_HANDLE_CLOSING` assertion when stdout is a pipe, and the results never
  print. Set `process.exitCode` instead. `check-waiting.ts` does.
- **`check-door.ts` can flake on presence timing** (once, 10 September: a knock
  never landed, three checks failed; the rerun passed all 34). Rerun before
  believing it, and before believing a change caused it.
- **The Next dev badge is off** (`devIndicators: false`) because it sat on the
  You tab, the Home tab and the dock's left slot.
- **Unlayered component CSS beats Tailwind utilities.** `.btn`, `.page-head`,
  `.action-bar`, `.dock` are unlayered on purpose, so a utility cannot change
  their alignment, padding or colour - add a modifier class. Never inline a
  colour on a `.btn`.
