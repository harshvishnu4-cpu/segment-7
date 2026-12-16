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
The layout and visual format come from `LAYOUT-FORMATS.md` (the Segment 6 layout spec), with
the earlier design guide (`DESIGN.md`) filling gaps: see [Layout and format](#layout-and-format).

## Run it

Node 18 or newer is the only requirement.

```bash
cd "segment 7 "        # the folder name ends with a space, so keep the quotes
node tools/serve.mjs         # or: npm start
```

Open <http://localhost:8080>. Use the server rather than opening `index.html` as a file: the
microphone only works on `localhost` or HTTPS, and browsers block module loading from `file:`.
To use another port: `PORT=9000 node tools/serve.mjs`.

The first page is the stages screen: the seven stages in a list on the left, and a large card
about the chosen stage on the right. Choose a stage to see its card, then press Start (or
Resume, or Practise again). Under the list are the ten word cards and a small "Reset saved progress on
this device" link.

The "Speaking on this device" card (microphone and recognition status, the privacy sentence and
the "Development build" notice) was removed from this page at the project owner's request. How
the learner will answer is still said at each speaking turn, next to the mic or the typing box,
and each stand-in (the 7.1 storyboard, the placeholder diagrams) is still labelled where it is
shown. Where a browser can install on-device recognition, an "Install on-device recognition"
link appears beside the reset link; otherwise there is nothing else there.

## Tests

```bash
npm test                          # 65 unit tests (text checks, state machines, the speech check, the server and the hosted functions, the stages screen's copy, the review's points)

PORT=8717 node tools/serve.mjs &       # the browser tests expect the app on port 8717
npm install                       # once: installs playwright-core (drives your installed Chrome)
npm run test:e2e                  # 25 browser scenarios; screenshots go to tests/e2e/screenshots
                                  # (Chrome runs with --mute-audio: clips play, the speakers stay silent)
```

Set `SEG7_URL` to test against another address. Set `ONLY=7.4` to run only the scenarios whose name contains "7.4".

### Results of the last run (14 December 2026, macOS, Node 24, Google Chrome headless)

| Suite | Result |
|---|---|
| Unit: `tests/unit/*.test.mjs` | 65 passed, 0 failed |
| Browser: `tests/e2e/run.mjs` | 25 passed, 0 failed |

The browser scenarios cover: the stages screen (seven open stages; Swiftee on the chosen dot,
the green line, the card's description; choosing another stage moves them); the header (one
row inside the stage panel in the order of `LAYOUT-FORMATS.md`, the Hint pill hidden until a
wrong try, no controls left in the stage frame, Listen plays the last line again, the timer
ring fills once the opening is over); the opening scene of every stage (the narrator
and the picture both shown whole, her words under it, Start only when she has finished, the
timer still until then; her mouth following the clip's timing by the audio clock, resting when
paused; when she has finished, the picture growing to the full width and Start coming up); the
narrator again at the end of 7.1, 7.3 and 7.6 with her link line, on the panel's edge; the
question card on the left and the feedback in the toast at the top; 7.1 (three coached turns, teaching card, four uncoached
turns with deferred checks, one retry; first and second silence); 7.2 (fast audio plays once,
Skip still unlocks the slow audio, hint rule); 7.3 (six gaps, teaching card after Call A,
optional call replay); 7.4 (five questions, highlighting, pop-up, ten flip cards); 7.5
(branching call with conditional faces, checklist, map relations); 7.6 (find four joining
words, tag each occurrence on its own, three spoken answers; on the answer screens the
instruction is in the question card and the mic is under the two ideas in the visual card); 7.7 (Send only with a joining
word, four replies checked, edit and resend, no Compare screen); timer expiry in 7.2 and 7.7;
pause with real audio playing; a clip that fails to load; navigation, resume and reset; the
microphone with a fake device; a blocked microphone; the speech check against a stand-in
service (the recording is posted as WAV, the words come back, the "clear" and "polite" lines,
and the typed fallback when the service does not answer); a 390×844 phone viewport for every
stage, with the stage frame inside the panel; and a check that every request goes to the local server and that the only one that is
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
- The look was checked by eye on screenshots of every screen at 1280 × 720 and of several at
  390 × 844. It was not measured pixel by pixel against `LAYOUT-FORMATS.md`, and it was not checked at
  960 × 540, 1440 × 900 or with the platform's course outline open (about 1060 px wide).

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
| `?fast=1` | Skips audio playback, waits, entrances and the launch cover; Start on the opening scene can be pressed at once |
| `?limit=20` | Sets the stage countdown to 20 seconds |
| `?speech=typed` | Forces the typed rehearsal |
| `?speech=record` | Forces record, then type |
| `?speech=local` | Does not use the speech check even when the server has a key |

### Testing menu: go to any page

A round button with three lines (a hamburger) sits in the bottom left corner of the page, where
the layout guide puts its jump control; the list opens above it. It is for testing only and is not part
of the learner's module.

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
js/app.js                      stages screen, routing, stage shell: header (dots, pause, listen, timer), frame, lapse
js/ui/cover.js                 the launch cover between the stages screen and a stage
dev-menu/                      testing menu (hamburger, bottom left); delete the folder and its line in index.html to remove it
js/vendor/gsap.min.js          GSAP, stored locally; drives the fades of the opening scene and the cards
js/config.js                   stage list, countdowns, mic timings (tunable, no curriculum copy)
js/core/                       clock, media, speech, text checks, state machines, storage, assets
js/ui/                         speaking panel, choice cards, call screen, storyboard, shared parts
js/content/                    curriculum data per stage: copy, accepted answers, feedback
js/content/clips.js            every spoken line, with speaker and style
js/content/path.js             the stages screen: each stage's description, activity word, count and picture
js/stages/                     the screen flow of each stage
assets/source/                 the 27 Drive pictures and the narrator picture, untouched
assets/img/                    pictures derived from them (resized, cropped)
assets/audio/                  development text-to-speech clips
assets/manifest.json           semantic ID → local file, for every picture and clip
assets/contact-sheet.html      every supplied picture with its file name and identity
tools/                         scripts that rebuild images, audio, manifest and contact sheet
tests/                         unit tests and browser scenarios
```

The specification (`CLAUDE.md`) is the source of all learner-facing text. `LAYOUT-FORMATS.md`
(given on 14 December 2026) is the source of the layout and format, and `DESIGN.md` (given on
10 December 2026) fills its gaps. None of them is stored in this folder.

## Layout and format

Taken from `LAYOUT-FORMATS.md`. On 14 December 2026 the project owner gave `LAYOUT-FORMATS.md`
("Segment 6 · Layout Formats (exact spec)"), the exact screen geometry of Segment 6 at
1280 × 720. Where it and the earlier `DESIGN.md` (given on 10 December 2026) disagree, the owner
chose `LAYOUT-FORMATS.md` everywhere, also where the second review had asked for `DESIGN.md`'s
bottom feedback bar and the narrator's opening scene. `DESIGN.md` only fills gaps. The
specification still decides what is on screen: the words, the order of the screens, the answers
and the feedback.

- **Shell.** A navy page frame (`#0E1A40`) around one light panel (`#F3F4F6`, inset 10 px, 28 px
  corners). The header is inside the panel. Under it, the content area: 1160 × 586 at 1280 × 720,
  and the same shape at every other size. The page never scrolls.
- **Header.** On the left: back (38 px), the progress dots (10 px; the current screen is a navy
  bar, done screens are green; seen screens can be tapped), the stage's own small picture, and
  the stage title with a small "Practice" tag after it (7.2 to 7.7). On the right: the **Hint**
  pill with Swiftee, which shows only after a wrong try and gives the hint again; pause; listen
  (plays the last line of the screen again); and the **timer**, a half ring that fills as the
  time is used, with the time left under it, amber for the last 30 seconds and red at 0. The
  timer starts when the learner presses Start on the opening scene.
- **Two cards (G1)** on every task screen: the **question card** on the left (445 px wide at
  1280, white, 28 px corners, a thin ring) holds the instruction or question, the answers, the
  typing box and the result of a check; the **visual card** on the right (691 px, white, 22 px
  corners, a soft shadow) holds what the learner looks at: the picture or video, the call
  screen, the map, the sentence or the chat. The mic stands on the visual card (see "The
  microphone"). When there is nothing to put in the question card, the visual card has the whole
  width.
- **One teaching card (G4)** for learning screens: one white card over the whole content area,
  with its content centred. Teaching cards, the 7.5 checklist and the end-of-stage lines use it.
- **Answers to pick (Type 2).** Rows 54 px tall with a letter chip (A, B, C). Right: green with a
  tick. Wrong: red with a cross.
- **Feedback toast.** After an answer the feedback shows at the top centre, over the header,
  in a white card with Swiftee and a small badge: a tick on green for right, a bulb on amber for
  "not quite", a bulb on blue for "here it is", a speaker on grey for information. Its width
  follows the space between the dots and the Hint pill (280 to 760 px). While it shows, the dots
  and the title fade out. "Try again", "Next" and "Continue" sit inside it on the screens where
  the feedback is in the toast.
- **Buttons.** Primary buttons are navy with a 4 px darker lip under them.
- **Stages screen (F1).** On the left: "Segment 7" (13 px, grey), the segment title (34 px), "Your
  7 stages" and the stages on a grey line: number, a 20 px dot (green with a pale green halo when
  done), name (18 px) and the kind of activity with the time ("Up next" in green). The chosen
  stage's name sits on a white card and Swiftee sits on its dot, with a green line from "Your 7
  stages" to it. On the right, one large white card (48 × 56 px padding): the stage name
  (53.76 px), a short description (26 px), two boxes (110 × 85 px), the navy Start button
  (68 px tall, white play disc) and the stage picture on a tilted tile inside a dashed ring and
  a solid ring in the stage's colour.
- **Opening scene (F2)** at the start of every stage (see below).
- **Testing menu.** A white round button with a navy icon at the bottom left of the page (see
  "Testing menu").
- **Taller than wide.** The question card comes first, the visual card under it.

These are the places where the build differs from `LAYOUT-FORMATS.md` (or from `DESIGN.md`
where `LAYOUT-FORMATS.md` says nothing):

| Guide | This build | Why |
|---|---|---|
| Pictures fill their box (`cover`) | Every picture is shown whole, on a blurred copy of itself where the shapes differ | The project owner asked that no picture be cropped |
| The opening picture with Ananya placed on it, and a "Look at the room list" button | The stage's own picture, and "Start" | Segment 7's pictures already show the people; the button's words are Segment 6's |
| In G1 the question card has a picture under the question | The question card holds the question and answers; the picture is in the visual card | Segment 7's tasks are about the picture, call, map or chat, which need the larger card; and the mic stands on the picture at the owner's request |
| No "Practice" tag | A small Practice tag after the title on 7.2 to 7.7 | The specification requires the tag |
| No narrator figure; her words under the opening picture | As in Segment 6: the narrator, lip-synced and blinking, stands big on the left of the opening scene with the stage picture small beside her and her words under it; when she has finished the picture grows to the guide's full width and Start comes up. At the end of each stage she is there again, with her link line in a card beside her and Continue. Inside a stage, her voice, with the highlight | The project owner asked for her back on 14 December 2026 ("the narrator plays the vital role") and for Segment 6's narrator placement and animation on 15 December. Her words are shown in the opening (as the guide shows them) and with her link line; her other long lines stay audio only, as the specification says |
| "Next question" in the toast; 3 tries on some question types | The specification's own buttons ("Next", "Continue", "Try again") and its own rule: a hint after the first wrong answer, then the answer | Learner-facing words and try rules come from the specification |
| Stage colours given for Segment 6 | Seven colours chosen for Segment 7's stages (`colour` in `js/content/path.js`) | None were given for this segment |
| Learning screens in one teaching card | The 7.4 word cards are a grid of cards on the panel, not inside one white card | The cards are white themselves; a white card around them would hide their edges |
| Progress saved only through the platform (`SAA.saveState`); no browser storage | Progress in this browser's local storage, with the reset link | The specification asks for local storage and a local reset; `saa-bridge.js` is not on this computer |
| Platform packaging (`saa-bridge.js`, `activity_event`, module ZIP) | Not done | Not part of this request; listed under "Unresolved issues" |
| No server calls | The optional speech check | Added earlier at the project owner's request; off without a key |
| Narrator as a transparent, lip-synced video; Kokoro `hf_alpha` voice (`DESIGN.md`) | Her picture with a lip-synced mouth sprite and blinks (as Segment 6's drawn narrator does); the development text-to-speech clips | No video of this narrator pose or Kokoro voice was supplied |
| Animated Swiftee files, several moods (`DESIGN.md`) | Two still Swiftee pictures from the project owner's set: standing (stages screen, Hint pill, toast) and wings up while it flies | The animated files are not on this computer |
| A 3D icon for each stage | Each stage's own artwork where it has some (the raised hand from 7.1, the "Again" bubble from 7.2, the corridor word card for 7.4, the joining-words picture for 7.6), shown whole. 7.3, 7.5 and 7.7 get the app's phone, speech-bubble and send icons | No stage icons were supplied for Segment 7 |
| A short description on the stage card | Sentences taken word for word from the stage's opening narrator line (a unit test checks this) | The specification has no separate description |
| An activity word under each stage and a count on the card | Watch, Listen, Speak, Read, Speak, Learn, Write; and 7 turns to speak, 4 scenes, 6 gaps to fill, 5 sentences, 3 parts, 3 answers to say, 4 replies to write | Not in the specification (`js/content/path.js`); the counts were checked against the stage content |
| Pause pop-up: "Resume" / "Back to the roadmap" | "Paused", "Resume", "Back" | The specification fixes these words |
| At 0 the stage (or round) restarts | Each stage's own lapse rule, as before | The specification gives these rules |

The launch cover and all entrances are skipped with `?fast=1` and when the device asks for
reduced motion. Glowing words keep a steady tint when motion is reduced, so a hint that says
"look at the glowing words" still points at something.

### The narrator

The narrator picture (`assets/source/narrator.png`) was supplied by the project owner on
7 December 2026. It is shown whole, never cropped. `tools/cut-narrator.mjs` makes its flat
lilac background transparent, so she stands on the screen itself. `LAYOUT-FORMATS.md` has no
narrator figure; the project owner asked for her back on 14 December 2026, and on 15 December
asked for her placement and animation to follow Segment 6 (segment-6.vercel.app).

**How she moves** (`js/ui/narrator.js`):

- **Lip sync.** Her mouth comes from the owner's sprite sheet of nine mouth shapes
  (`assets/source/narrator-rig/`, see `assets/lipsync/README.md`), drawn over her picture with the
  mouth painted out. Which shape shows is read from each clip's sound-by-sound timing
  (`assets/lipsync/narrator.json`, made with Rhubarb Lip Sync from the recordings and their text)
  at the audio's own clock. So pausing rests her mouth, and seeking or replaying stays in step.
  A narrator line with no timing data (the device voice, or a clip added later without rebuilding
  the cues) gets a soft talking pattern instead. While another speaker talks she stays still.
- **Blinks** every 3 to 5 seconds, half closed, closed and half closed again in 0.2 s, preferably
  when her lips are together, now and then twice. The closed eyes are made from her own eyes
  (`tools/build-narrator-motion.mjs`): the eye area is filled with her skin and her own line work
  is pressed flat into a lid line. Segment 6's closed-eye drawing was tried first and did not fit
  this picture.
- **Breathing** (a very slow rise and fall), and her head lifts a little on open sounds.
- She **steps in** when her scene opens. With `?fast=1` or reduced motion there is no breathing,
  no head movement and no fades; with `?fast=1` there are no blinks either, so test pictures are
  steady.
- The mouth shapes are kept at her picture's own scale (`assets/img/narrator-mouths-1x.png`),
  because the large sheet shrunk ten times in the browser looked jagged.

**Where she stands** (as in Segment 6):

- **Opening scene** (the first screen of each stage): she stands big on the left, on the bottom
  edge of the panel (the gap under the content area is measured, so the cut edge of her picture is
  never seen). The stage picture sits small on the right in a white frame, with her opening line
  under it, one sentence at a time. Each sentence starts at the pause in her voice nearest to where
  it should start. When she has finished she steps away, the picture grows to the full width
  (LAYOUT-FORMATS F2, 28 px corners, shown whole) and Start comes up under it; the stage timer
  starts on Start. Pause freezes her and the timer. In 7.2 and 7.3 the opening is a screen of its
  own, and the next screen fades in over it; in the other stages it lies over the first task and
  fades away. Opening a stage at a later screen skips it.
- **End of a stage** (7.1, 7.2, 7.3, 7.5 and 7.6): she stands on the left again, with her link
  line to the next stage in a white card beside her, and Continue once she has said it. Segment 6
  has no such scene (it shows a "Stage done" pop-up); it stays because the owner asked for her
  back for this reason. 7.7 ends on its own end card, as before.
- **Inside a stage** (teaching cards, the 7.1 run): only her voice, and the card she is talking
  about gets a soft blue ring. As on the current Segment 6, the rest of the screen is no longer
  dimmed or blurred.
- **On a phone** the picture and her words (or her link line) come first; she stands at the
  bottom left on the panel's edge, and Start comes up beside her. She does not step away there.

The fades are done with CSS and GSAP 3.15, stored locally in `js/vendor/gsap.min.js`.

### Picture changes

A picture never cuts to another picture and the frame never flashes dark between two screens.

- **Between two story pictures (7.1):** the new picture dissolves in over the old one in about
  half a second. It is drawn only once it has finished loading.
- **Between two screens:** a still copy of the screen that is ending stays underneath while the
  next screen fades in, and is then removed. Where both screens show the same picture, as in the
  7.1 stops and the 7.2 ask and answer steps, the picture does not appear to change at all.

Both are skipped with `?fast=1` and when the device asks for reduced motion.

### The 7.4 teaching pop-up

The specification asks for arrows from the clue words to "a small picture of a long passage".
At the project owner's request the picture is large instead, because a small one explains
nothing. It is the whole corridor still from 7.1, in one teaching card across the content area.
The clue words are marked in the sentence, "walk down" is an arrow that moves along the floor,
and only "corridor" is written on the picture. The title, the sentence and the three steps are
unchanged.

### The microphone

Where the learner speaks to a person in a picture (the 7.1 stops, the 7.2 "ask" steps and the
7.3 calls), the mic stands in the centre of that picture, on a dimmed layer, for as long as it is
the learner's turn. The instruction stays in the question card, with the recording note and
"Skip" or "Type instead" at its foot. When the mic opens by itself there is a short "Get ready"
beat first. While it listens it turns red, the ring fills, the line under it counts the seconds
down ("Listening · 4", then "A little more time · 3"), and a "Done" button beside it ends the
turn early. When the learner types instead, the mic leaves the picture and the typing box is in
the question card.

The mic is never in the question card. In 7.5 Parts B and C and in the 7.6 answers, the visual
card holds a map, a diagram or the conversation, which the learner has to read while speaking.
There the mic is centred under them, on the same card, and does not cover them.

### The 7.6 answer screens

- **Question card:** the instruction, with only "Help Ananya answer." as a heading; 'and', 'but'
  and 'because' are the coloured chips from the teaching pop-up. Then the typing box or the
  feedback after the answer.
- **Visual card:** a short conversation. Sana's question is a chat message beside her face;
  under it, Ananya's reply is one bubble that still holds the two ideas, with a dashed "?"
  between them where the joining word goes (no joining word is given). Under the conversation,
  the mic.

The name label "Ananya" on the reply bubble is not in the specification; it marks whose reply it
is. The words of the instruction, Sana's question, the ideas, the checks, the feedback lines and
the timings are unchanged.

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

## Build review of 10 December 2026

The project owner sent a screen review (`Segment7_Screen_Review.pdf`). Every point in it was
applied, except where noted under "Not done" below. The words in quotes are the review's own.

- **Feedback lines** are one short line per check everywhere, in the review's style ("Start
  with ‘Excuse me’ as she is a stranger."). The longest is now about 70 characters; before, some
  ran to about 190. A unit test keeps every line short and free of "This could be better …,
  because …". Where the review gave the words, they are used as written.
- **Numbers one to nine are words** after the stages screen: "three steps", "Three ways to
  ask", "four joining words", "It is five." Room, bus, counter and platform numbers ("Room 12",
  "bus 21"), "5 P.M." and the number cards in 7.2 stay as digits, as do the turn badges in the
  7.1 results and the 7.4 counter ("Cards opened: 3 of 10").
- **Stages screen:** one line under the title, "Ananya asks the way to Room 12."; times read
  "About 7 minutes", "About 8 minutes", "About 10 minutes".
- **7.1:** the "12" door plate is blank in all five stills; the three instructions are the
  review's; Stop 1 and Stop 3 feedback are the review's lines, and the checks stay in their order
  (the polite start, the way, the place); the teaching card is titled "Asking a stranger: three
  steps" and ends with "Then say your name." without the example; on "Now you are Ananya" the
  narrator says "Watch. The video stops when it is your turn." (a new clip, `s71.n.watch`) and
  only the heading is on screen.
- **7.2:** Scene A says "he" and "him", the chemist has a male voice, and the narrator's card
  line says "and he did". The Scene A question line is "Ask it as a question: ‘Could you please
  …?’ It sounds kind."
- **7.3:** the Call A subtitle shows "…" for the time ("on Thursday at … with Doctor Rao"); the
  Call A and Call C feedback lines are the review's.
- **7.4:** one line above each sentence ("Find the clue words. What does ‘corridor’ mean?") and
  nothing under it; options labelled A, B and C; the right answer is B, C, A, C, B in the five
  sentences; the wrong options are the review's longer ones; the teaching pop-up writes only
  "corridor" on the picture; the word cards say only "Tap a card to turn it over."
- **7.5:** Part A shows the reply once with a gap ("My house is ___ the temple.") and three
  small cards: across from, just past, behind (A, B, C). The chosen word fills the gap. The card
  at the top is gone, the delivery person keeps a normal face until the learner answers, and the
  instruction leaves once the learner has answered. Parts B and C have no card at the top, use
  the review's instructions, and check the reply as a short checklist: a box for each part
  (the key word, where it is, the check), ticked when said and empty when not, with one short
  tip under the list for the first empty part. The auto driver's subtitle says only "Where?".
- **7.6:** the teaching card has no picture above the rows; each row starts with its sign (+,
  ↔, Why?). "Here are two good ways to say it. Your sentence can be different." is gone from the
  answers. "Find the four joining words…".
- **7.7:** the instruction is shown with Reply 1 only. A reply ending in "5 P.M." passes the
  full-stop check (unit test added; "5 P.M" without the last full stop is still marked).
- **"Practise"** as a verb in five narrator lines ("Let us practise more on joining two ideas…").
  Only the spelling changed; the sound of these clips is the same.

**Not done, or needs a decision:**

- **Meera pointing at Stop 3.** No still of Meera pointing down the corridor was supplied (see
  `assets/manifest.json`, "missing"), so Stop 3 still holds the Stop 2 picture.
- **The Call A audio still says "ten-thirty" clearly.** Only the subtitle hides it, as the
  review asked. If the time should also be hard to hear, like the scooter horn in Call C, that
  is a small audio change; say if it is wanted.
- **The 7.5 tip** is shown for the first empty part only, to keep the text short. The review's
  wording ("For a line that stays empty, one short tip") could also mean one tip per empty line.
- **Where the review gave two wordings** for the Stop 1 line ("Start with ‘Excuse me’. She is a
  stranger." in the general point, "Start with ‘Excuse me’ as she is a stranger." for Stop 1),
  the Stop 1 wording is used.
- **The "corridor" word card** (cut from the supplied vocabulary sheet) was not edited.
- Lines that are not check feedback (the narrator's lines, the "Well done" lines, the results
  intro in 7.1) were not shortened, because the review did not ask for it.

## Second review of 14 December 2026

`Segment7_Second_Review.pdf`. The content points were applied:

- **Stages screen:** the card shows the same time as the list (“About 7 minutes”), not the
  9-minute countdown, so the screen no longer shows two different times.
- **7.2:** the answer cards are in words: “three / five / seven” in Scene A. By the same rule
  (numbers one to nine in words), Scene C is “four / fourteen / forty” and Scene D is “three /
  four / thirteen”. Scene B keeps “12 / 21 / 31”, which are above nine.
- **7.3 Call C, gap 1:** ‘just past’ in single quotes, like the other instructions.
- **7.4 Sentence 5:** “The library is opposite the canteen.” (small “l”), on screen and in the
  clip text.
- **7.5 checklist card:** line 5 is “Check: ‘Is that clear?’”.
- **7.6 Answer 1:** “I went to Room 2.”; the two good answers say “Room 2” too, and their
  audio was rebuilt. “Room number 2” is still accepted when the learner says it.

Not done yet:

- **7.1 Stop 3** still holds the Stop 2 picture: the still of Meera pointing down the corridor
  has not been supplied.
- **Progress through the platform bridge** and no browser storage: `saa-bridge.js` is not on
  this computer, so progress stays in the browser with the reset link.
- **The final pictures:** the 7.1 video, the 7.5 Part B shelf, the 7.5 Part C auto-rickshaw and
  map.

The review's Template section was then done with `LAYOUT-FORMATS.md`, which the project owner
chose over `DESIGN.md` everywhere (see [Layout and format](#layout-and-format)): an opening
scene in every stage with her words under the picture and the timer starting after it; the
Hint pill with Swiftee after a wrong try; the question card on the left and the visual card on
the right on every task screen, 7.4, 7.6 and 7.7 included; and the stage picture on the stages
screen on a tile inside the guide's rings. Where the review asked for `DESIGN.md`'s bottom
feedback bar, the feedback is in the guide's toast at the top instead.

## Source inconsistencies, and what the build does

None of these was resolved silently. In each case the build follows the written specification
and leaves the mismatch visible.

1. **The chemist is called "she" but drawn as a man.** Resolved by the review of 10 December
   2026: Scene A now says "He spoke too fast. Ask him to speak slowly.", the checks and the
   narrator's card line say "him" and "he", and the chemist speaks with a male voice.
2. **A door marked 12 is visible in the 7.1 corridor stills,** next to Room 2, while the story
   has Ananya asking where Room 12 is. Resolved by the review: the digits on that door plate are
   painted over with the plate's own colour in the five stills (`tools/build-images.sh`), so
   the plate is blank. The originals in `assets/source/` are unchanged.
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
9. **7.5 auto driver says "Kahan? Where?"** One Hindi word in an English script. The voice
   still says it; since the review the subtitle shows only "Where?".
10. **Stage time labels and countdowns differ by design** (for example "about 7 minutes" and a
    9-minute countdown in 7.1). Since the review the stages screen says "About 7 minutes"
    instead of the specification's "7 ± 2 min", which Level 1 learners would not understand.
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
    pop-up"). Since the review only "corridor" is written on the picture; the clue words are
    marked in the sentence, and an arrow along the floor still shows "walk down".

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
- The narrator's body is one still picture: only her mouth and eyes move, and she breathes. She
  has none of the hand gestures of Segment 6's talking video, which is drawn in a different pose
  (hands together). Gestures would need more drawings of this pose.
- The lip sync was checked frame by frame against the timing data, not by people watching and
  listening. The mouth shapes are stylised; Rhubarb's automatic timing can be off for a single
  sound.
- The layout guides are written for Segment 6. Its platform section (the `saa-bridge.js`
  messaging, `activity_event` completion, packaging as a module ZIP, no browser storage) was
  not applied; the module still keeps progress in the browser and has its own stages screen.
  Whether the platform accepts an activity with its own header and stages screen is the
  guide's own open question.
- Swiftee's two pictures are still images; the animated Swiftee files the guide names were not
  found on this computer.
- 7.7 shows its instruction with Reply 1 only (review of 10 December 2026), so on Replies 2 to 4
  the question card holds only the two ideas.
- GSAP is used under its "Standard no charge" licence (see `js/vendor/README.txt`).
- The 7.5 maps, the shop-counter picture and the auto-rickshaw are marked placeholders.
- The woman in a pink shirt (three faces) is not identified anywhere. She is used as the 7.5
  Part B shopkeeper; this is an assumption.
- The Claude artifact reference links in the specification could not be opened (not found or
  access denied), so layouts follow the written descriptions and the supplied artwork.
- On-device speech recognition is untested on real hardware (see above).
- Text-to-speech audio can only be rebuilt on macOS.
# segment-7
