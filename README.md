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
row inside the stage panel in the guide's order, no controls left in the stage frame, Listen
plays the last line again, the timer ring fills); the instruction in the panel on top; 7.1 (three coached turns, teaching card, four uncoached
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
- The look was checked by eye on screenshots of every screen at 1280 × 720 and of several at
  390 × 844. It was not measured pixel by pixel against `DESIGN.md`, and it was not checked at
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
| `?fast=1` | Skips audio playback, waits, entrances, the launch cover and the narrator's zoom |
| `?limit=20` | Sets the stage countdown to 20 seconds |
| `?speech=typed` | Forces the typed rehearsal |
| `?speech=record` | Forces record, then type |
| `?speech=local` | Does not use the speech check even when the server has a key |

### Testing menu: go to any page

A round button with three lines (a hamburger) sits in the bottom left corner of the page, where
`DESIGN.md` puts its jump menu; the list opens above it. It is for testing only and is not part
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
js/vendor/gsap.min.js          GSAP, stored locally; drives the narrator's context screen and its zoom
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

The specification (`CLAUDE.md`) is the source of all learner-facing text. The design guide
(`DESIGN.md`, the Segment 6 guide given on 10 December 2026) is the source of the layout and
format. Neither is stored in this folder.

## Layout and format

Taken from `DESIGN.md`. On 10 December 2026 the project owner gave a new `DESIGN.md`, the
design guide of Segment 6 ("Finding Information"), to use for the design, layout and format of
this segment. It replaces the earlier design reference (black page and top bar, Switzer titles,
cream stages with solid "lip" shadows, the winding learning path).

- **Shell.** A navy page frame (`#0E1A40`) around one light stage panel (`#F3F4F6`, 28 px
  corners). The header is inside the panel. The page never scrolls.
- **Header.** On the left: back, the progress dots and the stage title. On the right: Practice
  (7.2 to 7.7), pause, listen and the timer. Dots are green when done, a long navy bar for the
  current screen and grey ahead; seen screens can be tapped. **Listen** plays the last line of
  the current screen again (it is greyed until a line has played). The **timer** is a half ring
  that fills as the time is used, with the time left under it, amber for the last 30 seconds.
- **Screen layout.** The instruction panel on top (white, with a blue left edge, holding only
  the instruction), the visual card on the left (picture, call, map or chat), the answer card on
  the right, and the feedback bar at the bottom on screens with answer cards. The bar's space is
  kept free while it is in use, so it never covers the task and the screen does not jump.
  Teaching, intro and end cards are one white card on the panel. No picture sits behind a
  question: each picture is inside its own card.
- **Type and colour.** Outfit throughout (Switzer is no longer used and its file was removed).
  Navy for text and primary buttons; accent blue (`#3557C5`) for selection, focus and the
  instruction's edge; green on `#DCF6E6` with a tick for right; amber on `#FDF2DF` with a bulb
  for "not quite" and "here it is"; yellow for highlights. Corners of 28, 20 and 14 px; soft
  shadows only.
- **The narrator.** At the start of each stage she has her opening scene (below). Inside the
  stages she is not on screen: only her voice, while the screen dims and blurs a little and the
  card she is talking about stays sharp with a soft blue ring.
- **Stages screen** (laid out after a reference picture of the Segment 9 stages screen that the
  project owner gave on 10 December 2026). On the left: "Segment 7", the segment title, "Your 7
  stages" and the stages on a grey line (number, dot, name, then the kind of activity and the
  time, "Up next" in green). The chosen stage's name and time sit on a white card, its number
  turns green, Swiftee sits on its dot, and a green line runs from "Your 7 stages" out to the
  left, down and in to Swiftee. Choosing another stage moves the line and Swiftee flies there.
  On the right, one large white card: the stage title in very large type, a short description,
  two boxes (what there is to do, and the same “About 7 minutes” as the list), the navy Start button with a play disc,
  and the stage picture in a dashed ring. Word cards and the local reset link are under the
  list. On a phone the card comes under the list, and choosing a stage scrolls to it.
- **Testing menu.** The hamburger is at the bottom left of the page, where the guide puts its
  jump menu (see "Testing menu").
- **Scaling.** Inside the 16:9 stage frame every size is a share of the frame's width with a
  pixel minimum (nothing that can be tapped is under 44 px). When the window is taller than it
  is wide, the parts stack: instruction, picture card, answer card, feedback bar.

`DESIGN.md` describes another segment's build, and in some places it disagrees with the
specification or with earlier requests of the project owner. The specification still decides
what is on screen and the guide how it looks. These are the places where the build differs from
the guide:

| `DESIGN.md` | This build | Why |
|---|---|---|
| No Next buttons: each screen moves on by itself | Continue and Next buttons are kept where the specification has them; on screens with a feedback bar the button sits at the bar's right end | The specification's screen flow has them, and with no spoken feedback there is nothing to time an automatic move by |
| Hint button in the header after the first wrong try, with a small Swiftee | Not added | The specification's hint rule already gives the hint in the feedback line after the first wrong try |
| The narrator speaks the feedback | Feedback is shown, not spoken | No feedback recordings exist; making them would add new audio lines |
| Feedback bar headings "That's it!", "Not quite", "Here it is" | The bar's colours and icons with the specification's own feedback lines | Learner-facing words come from the specification only |
| Narrator as a transparent, lip-synced video; Kokoro `hf_alpha` voice | The supplied still narrator picture; the development text-to-speech clips | Neither the videos nor Kokoro clips were supplied |
| Her words under the picture in the opening scene | Shown only for the lines the specification lists as subtitles | The specification keeps the narrator's long lines audio only |
| Animated Swiftee files, several moods; a celebrating Swiftee when a stage is done | Two still Swiftee pictures from the project owner's Swiftee set (standing; wings up while it flies), on the stages screen only. No stage-done pop-up | The animated files are not on this computer; a celebration screen would be an extra screen and a reward |
| A 3D icon for each stage in the dashed ring | Each stage's own artwork where it has some (the raised hand from 7.1's teaching card, the "Again" bubble from 7.2's, the corridor word card for 7.4, the joining-words picture for 7.6), shown whole. 7.3, 7.5 and 7.7 have no such picture, so they get the app's phone, speech-bubble and send icons on a tile in the style of the word cards | No stage icons were supplied for Segment 7; the checklist and chat pictures are marked "layout reference only" |
| A short description on the stage card | Sentences taken word for word from the stage's opening narrator line (a unit test checks this) | The specification has no separate description. The narrator still says the whole line, audio only, in the stage |
| An activity word under each stage ("Watch", "Learn", "Listen"…) and a count on the card ("5 gaps to fill") | Watch, Listen, Speak, Read, Speak, Learn, Write; and 7 turns to speak, 4 scenes, 6 gaps to fill, 5 sentences, 3 parts, 3 answers to say, 4 replies to write | These labels are not in the specification (`js/content/path.js`); the counts were checked against the stage content |
| No "Practice" on the stages screen | Practice is shown in each stage's header only | The specification's Practice tag stays where the learner works |
| No paragraph under the segment title | The segment's one-line introduction ("The room list told Ananya…") is no longer shown on this screen | As in the reference; each stage card now has its own description |
| No "Practice" chip | No chip in the instruction panel; a small Practice tag in the header | The specification requires the tag; the guide removes it only from the instruction panel |
| Pause pop-up: "Resume" / "Back to the roadmap" | "Paused", "Resume", "Back" | The specification fixes these words |
| At 0 the stage (or round) restarts | Each stage's own lapse rule, as before | The specification gives these rules |
| Progress saved only through the platform (`SAA.saveState`); no browser storage | Progress in this browser's local storage, with the reset link | The specification asks for local storage and a local reset; the platform bridge is not part of this project |
| No server calls | The optional speech check | Added earlier at the project owner's request; off without a key |
| A screen that is too tall scales itself down; nothing scrolls | The 16:9 frame scales with the window, and each screen is laid out to fit it. In a very short window the 7.5 map-and-mic card can scroll instead of cutting off the mic | The existing mechanism; scrolling is a fallback so that nothing is hidden |
| 120 px side margins at 1280 wide | The 16:9 frame is centred in the panel (about 80 px each side at 1280 × 720) | The frame keeps its 16:9 shape below the header |
| Platform packaging (section 11: `saa-bridge.js`, `activity_event`, module ZIP) | Not done | Not part of this request; listed under "Unresolved issues" |

The launch cover (now navy, lifting off the whole page) and all entrances are skipped with
`?fast=1` and when the device asks for reduced motion.

### The narrator: opening scene and highlight

The narrator picture (`assets/source/narrator.png`) was supplied by the project owner on
7 December 2026. It is shown whole, never cropped. `tools/cut-narrator.mjs` makes its flat
lilac background transparent, so she stands on the screen itself.

**Opening scene.** The first line on the first screen of each stage:

1. She stands big on the left, on the bottom edge of the screen, on the plain panel colour. On
   the right is the stage picture in a white frame, and under it her words where the
   specification gives them as a subtitle. The picture box holds the real first screen, drawn
   small: the first story picture in 7.1, the chemist in 7.2, the intro card in 7.3, the
   handset in 7.5 and 7.6, the task itself in 7.4 and 7.7.
2. When she has finished she slides away, her words fade and the camera zooms into the box
   until it fills the frame.
3. The stage carries on from exactly that picture. The screen in the box cannot be used until
   she has finished, and Pause freezes her, the sound and the zoom. Opening a stage at a later
   screen skips the opening scene.

**Inside a stage** (teaching cards, end lines, the 7.3 link line) she is not on screen. While
she speaks, the screen dims and blurs a little and only the card she is talking about stays
sharp, with a soft blue ring. There is no caption bar.

The motion is done with GSAP 3.15, stored locally in `js/vendor/gsap.min.js`. It is skipped
with `?fast=1` and when the device asks for reduced motion.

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
the learner's turn. The instruction stays in the panel on top of the screen. When it opens by itself there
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
in one white card, read from top to bottom:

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
- **The Template section** (an opening scene in every stage with her words under the picture,
  the timer starting after it, a Hint button with Swiftee, 7.4, 7.6 and 7.7 in the
  instruction-panel / visual-left / answers-right layout, every feedback line in the bottom
  bar, no tile behind the stage picture, no browser storage and progress through the platform
  bridge) and the final pictures (7.1 video, 7.5 Part B shelf, 7.5 Part C auto-rickshaw and map).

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
- The narrator is one still picture. She does not move her mouth with the words.
- The 7.2 intro changed shape to suit the picture box: the chemist picture has the whole frame,
  with the title and Start on a low card.
- The new `DESIGN.md` is written for Segment 6. Its platform section (the `saa-bridge.js`
  messaging, `activity_event` completion, packaging as a module ZIP, no browser storage) was
  not applied; the module still keeps progress in the browser and has its own stages screen.
  Whether the platform accepts an activity with its own header and stages screen is the
  guide's own open question.
- Swiftee's two pictures are still images; the animated Swiftee files the guide names were not
  found on this computer.
- GSAP is used under its "Standard no charge" licence (see `js/vendor/README.txt`).
- The 7.5 maps, the shop-counter picture and the auto-rickshaw are marked placeholders.
- The woman in a pink shirt (three faces) is not identified anywhere. She is used as the 7.5
  Part B shopkeeper; this is an assumption.
- The Claude artifact reference links in the specification could not be opened (not found or
  access denied), so layouts follow the written descriptions and the supplied artwork.
- On-device speech recognition is untested on real hardware (see above).
- Text-to-speech audio can only be rebuilt on macOS.
# segment-7
