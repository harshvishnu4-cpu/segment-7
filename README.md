# Segment 7 — Asking a Stranger for Help

An interactive HTML learning module covering stages 7.1 to 7.7. It runs entirely from this
folder: plain HTML, CSS and JavaScript modules and no build step. By default there is no
backend and no network access at runtime. The one option that changes this is the speech check
(see "The speech check"): with a speech-service key on the local server, a learner's
recording is sent to Azure Speech to be written down and checked.

**Status: development build.** All seven stages work end to end, but the audio is
text-to-speech, the 7.1 video is a storyboard of the supplied stills, and several 7.5 pictures
are marked placeholders. See [ASSET_REPORT.md](ASSET_REPORT.md) for what is still needed before
this can be called production-ready.

The words, the screen order and the feedback rules come from the specification (`CLAUDE.md`).
The layout and visual format come from the design reference (`DESIGN.md`): see
[Layout and format](#layout-and-format).

## Run it

Node 18 or newer is the only requirement.

```bash
cd "segment 7 "        # the folder name ends with a space, so keep the quotes
node tools/serve.mjs         # or: npm start
```

Open <http://localhost:8080>. Use the server rather than opening `index.html` as a file: the
microphone only works on `localhost` or HTTPS, and browsers block module loading from `file:`.
To use another port: `PORT=9000 node tools/serve.mjs`.

The first page is the learning path: seven round stops, one per stage. Choose a stop to see its
card, then press Start (or Resume, or Practise again). The same page has the ten word cards
and, under the stage card, a small "Reset saved progress on this device" link.

The "Speaking on this device" card (microphone and recognition status, the privacy sentence and
the "Development build" notice) was removed from this page at the project owner's request. How
the learner will answer is still said at each speaking turn, next to the mic or the typing box,
and each stand-in (the 7.1 storyboard, the placeholder diagrams) is still labelled where it is
shown. Where a browser can install on-device recognition, an "Install on-device recognition"
link appears beside the reset link; otherwise there is nothing else there.

## Tests

```bash
npm test                          # 44 unit tests (text checks, state machines, the speech check, the server and the hosted functions)

PORT=8717 node tools/serve.mjs &       # the browser tests expect the app on port 8717
npm install                       # once: installs playwright-core (drives your installed Chrome)
npm run test:e2e                  # 24 browser scenarios; screenshots go to tests/e2e/screenshots
                                  # (Chrome runs with --mute-audio: clips play, the speakers stay silent)
```

Set `SEG7_URL` to test against another address.

### Results of the last run (8 December 2026, macOS, Node 24, Google Chrome headless)

| Suite | Result |
|---|---|
| Unit: `tests/unit/*.test.mjs` | 44 passed, 0 failed |
| Browser: `tests/e2e/run.mjs` | 24 passed, 0 failed |

The browser scenarios cover: the learning path (seven open stops, one card); 7.1 (three coached turns, teaching card, four uncoached
turns with deferred checks, one retry; first and second silence); 7.2 (fast audio plays once,
Skip still unlocks the slow audio, hint rule); 7.3 (six gaps, teaching card after Call A,
optional call replay); 7.4 (five questions, highlighting, pop-up, ten flip cards); 7.5
(branching call with conditional faces, checklist, map relations); 7.6 (find four joining
words, tag each occurrence on its own, three spoken answers; the answer screen as one centred
column, with the side panel only for typing and feedback); 7.7 (Send only with a joining
word, four replies checked, edit and resend, no Compare screen); timer expiry in 7.2 and 7.7;
pause with real audio playing; a clip that fails to load; navigation, resume and reset; the
microphone with a fake device; a blocked microphone; the speech check against a stand-in
service (the recording is posted as WAV, the words come back, the "clear" and "polite" lines,
and the typed fallback when the service does not answer); a 390×844 phone viewport for every
stage; and a check that every request goes to the local server and that the only one that is
not a GET is the recording posted in the speech-check scenario.

The automated tests never call the real speech service, whatever key the server has: the
browser tests answer `/api/speech-status` themselves, and the unit tests start the server against a
stand-in service on the same machine. The real service was tried separately, by hand, on
8 December 2026, with computer-generated voices as the microphone: a polite request, a rude
sentence and silence each came back as expected in 7.1 and 7.2.

### What the tests do not prove

- **The speech check was not tried with a real person's voice,** only with computer-generated
  voices. How fairly it judges learners' accents, children's voices or a noisy room is not
  known. The line below which a word is called "not clear" (`CLARITY_MIN` in
  `js/core/delivery.js`, 60 out of 100) is a starting value, not a tested one.

- **On-device speech recognition was not exercised.** Headless Chrome on the test machine does
  not offer it, so only the detection code and the two fallbacks (record then type, and typed
  rehearsal) ran. The recognition path needs a manual check on a device that supports it.
- **Nobody has listened to the audio end to end.** The tests confirm that clips load, play,
  pause and resume. Pronunciation, pacing and the fast/slow contrast need a human ear.
- Most browser scenarios run with `?fast=1` and typed replies, so they check logic and layout,
  not real-time pacing. Pause and missing-media scenarios run with real audio.
- Only Chrome was driven. Safari and Firefox were not tested. The layout relies on container
  query units (Chrome 105, Safari 16, Firefox 110 or newer).
- The look was checked by eye on screenshots at 1440 × 810, 1440 × 900, 390 × 844 and
  844 × 390. It was not measured pixel by pixel against the positions listed in `DESIGN.md`.

## How speaking works, and privacy

Without the speech check, nothing recorded, transcribed or typed leaves the device. With it,
the recording of each spoken reply is sent to Azure Speech through this app's server, and
nothing else is (see "The speech check"). There is no telemetry and no score in either case.

The app checks the speech check, the microphone and on-device recognition and picks one mode:

| Mode | When | What the learner does |
|---|---|---|
| Speech check | The local server has a speech-service key, and the microphone works | Speaks; the words come back from the service and are checked |
| Speech | The browser reports a local recogniser (`SpeechRecognition.available({ processLocally: true })`) | Speaks; the device writes the words |
| Record, then type | Microphone works, no local recogniser | Speaks (recorded for "Hear yourself"), then types what was said |
| Typed rehearsal | No microphone, or permission refused | Types the reply; labelled as a typed rehearsal, not as speech recognition |

The ordinary cloud-backed Web Speech recogniser is never used, because it can send audio to a
server. Recordings are held in memory only: they are never written to disk and are gone when
the stage or the page is closed.
Microphone tracks stop when a turn ends, on pause and on navigation. Progress and the 7.7
replies are kept in `localStorage`; "Reset saved progress on this device" on the menu clears
them. 7.5 always offers a "Type instead" option, as the specification requires.

### The speech check

This is optional and is off unless a key is given. It was added at the project owner's request
and it reverses the specification's rule that no recording leaves the device (see item 16
under "Source inconsistencies").

**Turning it on.** Copy `.env.example` to `.env`, put an Azure Speech key and its region in
it, and start the server with `node tools/serve.mjs`. The first line the server prints says whether
the check is on. Remove the key, or open the page with `?speech=local` or `?speech=record`,
to work without it. On plain static hosting, with neither `tools/serve.mjs` nor the hosted
functions below, the app finds no speech check and works as before.

**On Vercel.** The local server must not be a file called `server.*` in the project root.
Vercel treats such a file as the whole application and sends every request to it, and the
site then shows only "Loading…" because its scripts, styles and assets are never served. That
is why the server is `tools/serve.mjs`, and why [vercel.json](vercel.json) sets the framework
to none (a plain static site with functions).

Vercel serves the files of this folder but does not run `tools/serve.mjs`, and the
`.env` file is not in the repository (it must not be: it holds the key). So the speech check
has its own two small functions there, [api/speech-status.js](api/speech-status.js) and
[api/speech-check.js](api/speech-check.js), which use the same code as the local server
([lib/speech-check.mjs](lib/speech-check.mjs)). To switch it on:

1. In the Vercel project, open Settings → Environment Variables and add `AZURE_SPEECH_KEY`
   (the key), `AZURE_SPEECH_REGION` (`centralindia`) and, if wanted, `AZURE_SPEECH_LANG`
   (`en-IN` is the default). Mark the key as sensitive.
2. Redeploy. Environment variables only take effect on a new deployment.
3. Open `https://<your-site>/api/speech-status`. It should answer `{"cloud":true}`.

Without those variables the site still works; the learner types what was said. The hosted
functions were tested here by calling them directly against a stand-in service. They were not
run on Vercel itself from this machine, so step 3 is the check that they work there.

**What happens to a recording.**

1. The learner speaks. The browser records it and turns it into a WAV file (16 kHz, mono).
2. The browser posts it to `/api/speech-check` on this app's own server.
3. The server sends it to Azure Speech (Central India region, language `en-IN`) twice, side
   by side: once for the words, once for how clearly each word was said.
4. The words come back and are shown as "You said: …". The turn's usual checks run on them, so
   the learner no longer types what was said.

The learner is told next to the mic: "Your voice is sent to a speech service (Microsoft
Azure) so that your words can be checked." Typed replies are never sent. This app does not
write recordings or results to disk and does not log them. What Microsoft keeps is governed
by the Azure account's terms, which this project has not reviewed.

**What it adds to the feedback.** Up to two lines under the turn's own checks:

- *Clear.* ✓ "You said it clearly." or ✗ "Not clear: ‘slowly’. Say it again, slowly." (at
  most three words are named). No number is shown.
- *Polite.* ✗ "‘Shut up’ is not polite. Say it kindly." when a rude word or phrase is used, on
  any turn. ✓ "Your words were polite." when polite words are used and the turn's own checks
  do not already say so.

These two lines do not change what a stage does next: the specification's checks alone still
decide the summary line and the reason shown after a retry. A "well done" line is not shown
beside a ✗.

**What it does not do.** It reads words, not the tone of voice: a polite sentence said in an
angry voice passes. The list of rude words is short and lives in `js/core/delivery.js`.

**If the service does not answer** (no network, wrong key, over 25 seconds), the learner is
told so and types what was said, as in "Record, then type". Silence is handled as before.

**The key.** It is read by `tools/serve.mjs` from `.env` (or from the environment) and is used
only in requests to Azure. It is never sent to the browser, never printed, and the server
does not serve files whose names start with a dot. `.env` is listed in `.gitignore`. The
status route answers only `{"cloud":true}` or `{"cloud":false}`.

**Who can call the check.** There are no accounts, so the check route cannot be locked to
known learners. What it refuses:

- anything that is not a POST from this app's own pages (a request from another website, or
  one without the browser's same-origin mark, gets 403);
- anything that is not the app's own sound format (WAV, 16 kHz, mono, 16-bit) or is longer
  than about 21 seconds;
- more than 30 checks a minute from one address, or 240 a minute in all
  (`SPEECH_MAX_PER_MINUTE`, `SPEECH_MAX_PER_MINUTE_ALL`). These counts are kept in memory, per
  server instance, so they slow a misuser down; they are not a firm cap.

Someone who deliberately copies the browser's headers can still call it within those limits.
The firm protections are outside this code: a spending limit or the free tier on the Azure
resource, and Vercel's deployment protection while the module is being tested.

## Development switches

Add these to the URL, for example `http://localhost:8080/?fast=1&speech=typed#/stage/7.4`.

| Switch | Effect |
|---|---|
| `?fast=1` | Skips audio playback, waits, entrances, the launch cover and the narrator's zoom |
| `?limit=20` | Sets the stage countdown to 20 seconds |
| `?speech=typed` | Forces the typed rehearsal |
| `?speech=record` | Forces record, then type |
| `?speech=local` | Does not use the speech check even when the server has a key |

### Testing menu: go to any page

A round button with three lines (a hamburger) sits in the top left corner of the top bar, to
the left of "Back". It is for testing only and is not part of the learner's module.

- **Click it** to open the list of pages: the learning path, then every screen of every stage
  by name. The page you are on is highlighted, and so is its stage.
- **Choose a page** to go straight there, whether or not the stage has been opened or
  finished. The menu closes.
- **It also closes** when you click anywhere outside it, press Esc, or click the button again.
- **Alt + ←** and **Alt + →** move one page at a time and carry on into the stage before or
  after.
- **Fast** and **Type instead of mic**, at the bottom of the list, reload the page with
  `?fast=1` or `?speech=typed`.

A jump also moves the saved place in that stage.

**All of its code is in the [dev-menu/](dev-menu/) folder.** To remove it, delete that folder
and the one line in `index.html` that loads `dev-menu/dev-menu.js` (it has a comment above
it). Nothing else depends on it. It replaces the earlier "Dev" button in the bottom right
corner, which needed `?dev=1`; that switch no longer exists.

## Layout of the project

```
index.html, css/styles.css     page and all styles (shell, design tokens, every component)
tools/serve.mjs                small static server (127.0.0.1 only), and the optional speech check
lib/speech-check.mjs           the speech check itself, shared by tools/serve.mjs and the hosted functions
api/                           the same two routes for Vercel (speech-status, speech-check)
.env.example                   where the speech-service key goes (copy to .env)
js/app.js                      learning path, routing, stage shell: top bar, frame, dots, timer, pause, lapse
js/ui/cover.js                 the launch cover between the learning path and a stage
dev-menu/                      testing menu (hamburger, top left); delete the folder and its line in index.html to remove it
js/vendor/gsap.min.js          GSAP, stored locally; drives the narrator's context screen and its zoom
js/config.js                   stage list, countdowns, mic timings (tunable, no curriculum copy)
js/core/                       clock, media, speech, text checks, state machines, storage, assets
js/ui/                         speaking panel, choice cards, call screen, storyboard, shared parts
js/content/                    curriculum data per stage: copy, accepted answers, feedback
js/content/clips.js            every spoken line, with speaker and style
js/stages/                     the screen flow of each stage
assets/source/                 the 27 Drive pictures and the narrator picture, untouched
assets/img/                    pictures derived from them (resized, cropped)
assets/audio/                  development text-to-speech clips
assets/manifest.json           semantic ID → local file, for every picture and clip
assets/contact-sheet.html      every supplied picture with its file name and identity
tools/                         scripts that rebuild images, audio, manifest and contact sheet
tests/                         unit tests and browser scenarios
```

The specification (`CLAUDE.md`) is the source of all learner-facing text. The design reference
(`DESIGN.md`) is the source of the layout and format. Neither is stored in this folder.

## Layout and format

Taken from `DESIGN.md`:

- **Shell.** A black page, a black top bar (72 high; 52 on short screens), one light panel with
  28 corners and one 16:9 stage frame with 22 corners. The page never scrolls.
- **Scaling.** Inside the frame every size is a share of the frame's width with a pixel minimum
  (one unit is 1% of the width; nothing that can be tapped is under 44). When the window is
  taller than it is wide, the frame fills the panel, the picture goes on top and the controls
  go underneath.
- **Type and colour.** Switzer for titles and questions, Outfit for everything else. Black for
  action, green for done or right, amber for "not quite", red only for the recording light.
  Stages 7.1 to 7.3 sit on pictures with soft shadows; 7.4 to 7.7 sit on cream with a tan lip.
- **Parts.** Pill buttons on a solid lip that only darken when pressed, cards on a sheet, option
  rows, feedback strips, the microphone with its green then amber ring, the subtitle bar, the
  round call portrait, the phone-shaped chat, the learning path and the launch cover.

Where `DESIGN.md` and `CLAUDE.md` disagree, the specification decides what is on screen and the
design decides how it looks. These are the places where the build therefore differs from
`DESIGN.md`:

| `DESIGN.md` | This build | Why |
|---|---|---|
| Stages open one after another; later stops are locked with a star | Every stop is open; the design's "open" look is used | The specification asks for a menu of all seven stages, and for no stars or badges |
| A "Finish" stop with a cup, and confetti after a stage | Neither | No points, stars or badges |
| Status pill shows the screen's name; no countdown on screen | Status pill shows "Practice" and the countdown | The specification requires a visible timer and a Practice tag |
| Progress is shown per stage in different ways | One dots pill at the top centre of the frame, on every screen | Progress dots at the top only |
| Pause card: "Paused" and "Continue" | "Paused", "Resume" and "Back", opened by a round button in the frame | The specification fixes these three words |
| Full-frame picture with the microphone over it | The picture keeps the left 56% and the task panel the right 44% (the design's split screen) | Checks, replay and models must appear on the same screen as the picture |
| Option tags "Correct", "Not quite", "Answer" | A tick or a cross on the card, with the specification's feedback line under it | Learner-facing words come from the specification only |
| Stage 7 ends with a Compare screen | No Compare screen | The specification forbids it |
| The narrator cropped into a round picture or a tall panel, lip-synced | The supplied narrator picture, shown whole and still, on her own context screen | The project owner's reference picture and request that no picture be cropped; the layered lip-sync artwork is not supplied |
| Full-frame scene pictures, cropped to fill | Each scene picture is shown whole on a blurred, darkened copy of itself | The same request: no picture is cropped |
| Numbers in Roboto Mono | The system monospace face | The font file is not supplied |
| Stage copy, scenes and flows of the design's own build | Unchanged from the specification | Out of scope for "layout and format" |

The launch cover and all entrances are skipped with `?fast=1` and when the device asks for
reduced motion.

### The narrator's context screen

The narrator picture (`assets/source/narrator.png`) was supplied by the project owner on
7 December 2026. It is shown whole, never cropped, whenever she speaks. She is not shown in a
card: `tools/cut-narrator.mjs` makes the picture's flat lilac background transparent (the figure
and the orange spark lines keep every pixel), so she stands on the screen itself. The screen
follows the reference picture the project owner gave ("Information or instruction?"):

1. **She sets the context.** She stands on the left of her own lilac screen. On the right are the
   stage title on a banner and a picture box. The box holds the real screen that comes next,
   drawn small: the first story picture in 7.1, the chemist in 7.2, the call screen in 7.5 and
   7.6, the task itself in 7.4 and 7.7.
2. **The camera zooms into the box.** When she has finished, the view moves into the picture box
   until it fills the frame. She and the banner slide out of view.
3. **The story or the task carries on** from exactly that picture. Nothing is redrawn at the
   hand-over, because the box held the real screen all along.

The screen in the box cannot be used until she has finished, and Pause freezes her, the sound
and the zoom. On card screens (teaching, intro and end cards) she stands beside the card
instead, because she is talking the learner through it; the picture behind is blurred while she
speaks.

The motion is done with GSAP 3.15, stored locally in `js/vendor/gsap.min.js` (nothing is loaded
from the internet). It is skipped with `?fast=1` and when the device asks for reduced motion.
The reference picture's decorations (books, globe, room) were not recreated, and no caption is
shown under the banner, because the narrator's long lines are audio only.

### Picture changes

A picture never cuts to another picture and the frame never flashes dark between two screens.

- **Between two story pictures (7.1):** the new picture dissolves in over the old one in about
  half a second. It is drawn only once it has finished loading.
- **Between two screens:** a still copy of the screen that is ending stays underneath while the
  next screen fades in, and is then removed. Where both screens show the same picture, as in the
  7.1 stops and the 7.2 ask and answer steps, the picture does not appear to change at all.
- **7.1 stops:** the task panel slides away and the picture takes the whole frame again before
  the screen ends, so the next screen opens on exactly the picture the last one ended on.

All three are skipped with `?fast=1` and when the device asks for reduced motion.

### The 7.4 teaching pop-up

The specification asks for arrows from the clue words to "a small picture of a long passage".
At the project owner's request the picture is large instead, because a small one explains
nothing. It is the whole corridor still from 7.1. Each clue has its own colour, and the same
words in the same colour mark the thing in the picture: "walk down" is an arrow that moves along
the floor, "door" sits on the two doors, and "corridor" names the place. They appear one clue at
a time while the narrator speaks. The narrator is drawn smaller on this screen to give the
picture the room. The title, the sentence and the three steps are unchanged.

### The microphone

Where the learner speaks to a person in a picture (the 7.1 stops, the 7.2 "ask" steps and the
7.3 calls), the mic stands in the centre of that picture, on a dimmed layer, for as long as it is
the learner's turn. The task panel beside it keeps the instruction. When it opens by itself there
is a short "Get ready" beat first. While it listens it turns red, the ring fills, the line under
it counts the seconds down ("Listening · 4", then "A little more time · 3"), and a "Done" button
beside it ends the turn early (tapping the mic still does the same). When the learner types
instead, the mic leaves the picture and the typing box is in the panel.

The mic is never in the side panel. In 7.5 Parts B and C and in the 7.6 answers, the left side
is a map, a diagram or the two idea cards, which the learner has to read while speaking. There
the mic is centred under them, on the same side, and does not cover them.

### The 7.6 answer screens

The three answer screens were heavy to read: a black bar, a large bold instruction, a second
block of grey text and a mostly empty white panel beside them. They are now one centred column
on the frame's own colour, read from top to bottom:

1. the instruction, with only its first sentence ("Help Ananya answer.") as a heading; the rest
   is in ordinary weight, and 'and', 'but' and 'because' are the coloured chips from the
   teaching pop-up;
2. a short conversation: Sana's question as a chat message on the left beside her face, and
   under it, on the right, Ananya's reply as one bubble that still holds the two ideas as two
   pieces, with a dashed "?" between them where the joining word goes (decoration only: no
   joining word is given). The reply starts where Sana's bubble starts, so both share one edge;
3. the mic, in the centre, with its prompt as plain text (not a black pill), "Type instead" as
   a small link and the recording note as small print under it.

The name label "Ananya" on the reply bubble is not in the specification; it marks whose reply
it is. The green dot that showed on the mic's ring before anyone spoke is gone (it was the
empty progress ring drawn with round ends).

There is no side panel while the learner speaks. It slides in only when there is something to
put in it: the typing box, or the feedback after the answer. The words of the instruction,
Sana's question, the ideas, the checks, the feedback lines and the timings are unchanged.

### Phone calls

- **Ringing (7.5 Part A and 7.6, where the script has the phone ring):** a phone handset is
  shown with an incoming-call screen: the caller's name and picture, a red and a green button.
  While the ring sound plays the handset buzzes, rings pulse around it and the green button
  bobs. The call is answered by itself: the green button is pressed, the label changes to
  "Connecting", and the call screen opens out of the phone. The buttons are decoration; the
  learner never has to work the phone.
- **The call screen (7.3 and 7.5 Part A)** fills the whole picture pane. A caller with a scene
  picture (the three 7.3 callers) is shown whole on a blurred copy of the picture, with the
  name and call time on a small plate. A caller with a round face (the delivery person) is
  shown large on a dark call screen. A new face dissolves in over the old one.
- The 7.3 calls do not ring, because the script starts them already connected.
- In 7.5 Part A the learner answers by choosing a card, as the specification says, so no mic
  is shown there.

Scene pictures (the 7.1 stills, the 7.2 scenes, the 7.7 end picture) are shown whole as well.
Sana's profile picture, the 7.5 Part B faces and the delivery person's face are still round.

## Engineering defaults

These are choices the specification leaves open. Each is a single setting.

| Area | Default | Where |
|---|---|---|
| Countdown, 7.4 / 7.5 / 7.6 | 9 / 8 / 9 minutes (source gives approximate durations only) | `js/config.js` |
| Countdown, 7.1 / 7.2 / 7.3 / 7.7 | 9 / 11 / 11 / 10 minutes (from the source) | `js/config.js` |
| Timer after a lapse | 7.2: 2.5 min for the restarted scene. 7.3: 3 min for the restarted call. Others: 3 min | `js/content/s72.js`, `s73.js`, `config.js` |
| Lapse scope, 7.4 / 7.5 / 7.6 | Restarts the current screen, part or task (source gives no rule) | `js/stages/` |
| 7.7 after the timer ends | Sent replies are kept; the learner can keep writing with a fresh 10 minutes or go to the end card. Subject to review | `js/stages/s77.js` |
| 7.4 card counter | Counts distinct cards opened at least once | `js/content/s74.js` |
| Mic window | 5 s ring plus 3 s grace; 15 s in 7.5 and 7.6 | `js/config.js` |
| Recognition language | `en-IN`, then `en-US` | `js/config.js` |

## Source inconsistencies, and what the build does

None of these was resolved silently. In each case the build follows the written specification
and leaves the mismatch visible.

1. **The chemist is called "she" but drawn as a man.** 7.2 copy says "She spoke too fast. Ask
   her to speak slowly." The supplied picture shows a man with a moustache. The copy is
   unchanged and the picture is used as supplied. The text-to-speech voice is female, to match
   the script.
2. **A door marked 12 is visible in the 7.1 corridor stills,** next to Room 2, while the story
   has Ananya asking where Room 12 is. The stills are used as supplied.
3. **The bank counter picture shows the number 4,** which is also the answer to the 7.2 Scene C
   question. The specification itself describes "a counter marked '4'", so the picture is shown
   unchanged.
4. **7.4 card counter:** the source says both "Cards opened: 0 of 10" and "how many cards are
   open". The build counts cards opened at least once (configurable).
5. **7.7 sentence ending:** the checklist label says "full stop", while the stage description
   accepts a full stop or a question mark. Both are accepted; the label is unchanged.
6. **7.5 "already made" pictures are not in the Drive folder.** The source lists the delivery
   person picture, the shopkeeper picture and the auto-rickshaw picture as already made. The
   folder has only face circles of the delivery person and of an unnamed woman.
7. **7.5 delivery person expressions:** the source asks for two (happy, confused). The folder
   has three, including a stern one. Only the two requested are used.
8. **7.4 "behind" and "in front of" pictures:** the source describes boxes behind a shop
   counter and bags in front of a door. The supplied pictures show a ball and a box, and are
   used as supplied.
9. **7.5 auto driver says "Kahan? Where?"** One Hindi word in an English script. It is kept as
   written, and the text-to-speech voice reads it.
10. **Stage time labels and countdowns differ by design** (for example "7 ± 2 min" and a
    9-minute countdown in 7.1). Both come from the source and both are kept.
11. **No empty speech bubble at the 7.1 stops.** The specification describes the frozen video
    with "Ananya's speech bubble empty". The project owner asked for the bubble to be removed, so
    the picture simply holds still while the learner speaks.
12. **The 7.3 callers are not in a circle.** The specification describes the caller's face in a
    circle. At the project owner's request the picture covers the call screen instead, shown
    whole. The delivery person's supplied picture is itself a round cut-out, so it stays round.
13. **The mic is on the picture side, in the centre, never in the task panel,** in every
    speaking turn, at the project owner's request. The words, timings and checks of each speaking turn are unchanged.
14. **The 7.4 teaching pop-up has a large picture, not a small one,** and marks the clue words
    on the picture instead of drawing arrows from the sentence to it (see "The 7.4 teaching
    pop-up"). The "door" label covers the number plate of the door marked 12, which the supplied
    picture shows on the right although the sentence says "on the left".

15. **The 7.6 answer screens are one column, not picture and panel side by side,** until the
    learner types or gets feedback (see "The 7.6 answer screens"). Sana's question is shown as
    a chat message, not as a subtitle bar, and the "Speaking" tag appears with the panel, so it
    is not on screen while the mic is. Done at the project owner's request, to lower the
    reading load. The instruction is still shown on the left when the panel is open.

16. **With the speech check on, recordings leave the device.** The specification says that no
    recording or transcript may be sent anywhere and that cloud speech recognition must not be
    used. At the project owner's request, and with a key the owner supplied, a spoken reply is
    now sent to Azure Speech when a key is configured (see "The speech check"). Without a key
    the build still follows the specification. Two feedback lines ("clear" and "polite") were
    added for the same reason; they are not in the specification's check lists.

Where the specification gives a ✓ line for a check but no ✗ line, the ✗ wording was derived from
the instruction for that turn, using the same vocabulary. These lines live next to the checks in
`js/content/` and should be reviewed by the curriculum author.

## Unresolved issues

- The speech check sends learners' voices to a third party. Before it is used with real
  learners, someone responsible for them should decide whether that is acceptable, what the
  learners (or their parents) are told, and what the Azure account keeps.
- The speech-service key was shared in a chat message while this was built. It should be
  replaced with a new one in the Azure portal before any wider use.

- All audio is development text-to-speech (macOS voices Tara, Lekha, Rishi, Aman). The "fast"
  versions are the same voice sped up, and the scooter horn in 7.3 Call C is synthesised.
- The 7.1 video is a storyboard of five stills. There are no stills of Meera pointing, so the
  two-shot still is held during her lines.
- The narrator is one still picture. She does not move her mouth with the words.
- The 7.2 intro changed shape to suit the picture box: the chemist picture has the whole frame,
  with the title and Start on a low card.
- GSAP is used under its "Standard no charge" licence (see `js/vendor/README.txt`).
- The 7.5 maps, the shop-counter picture and the auto-rickshaw are marked placeholders.
- The woman in a pink shirt (three faces) is not identified anywhere. She is used as the 7.5
  Part B shopkeeper; this is an assumption.
- The Claude artifact reference links in the specification could not be opened (not found or
  access denied), so layouts follow the written descriptions and the supplied artwork.
- On-device speech recognition is untested on real hardware (see above).
- Text-to-speech audio can only be rebuilt on macOS.
# segment-7
