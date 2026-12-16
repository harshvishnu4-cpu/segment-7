# Narrator lip sync

Since 16 December 2026 the narrator is Segment 6's narrator, from the same files as Segment 6 and
Segment 5 (see the project README, "The narrator"). This folder holds the timing that keeps her
mouth with her voice.

- `narrator.json`: for every narrator clip, its sound-by-sound mouth timing (made with Rhubarb Lip
  Sync from the recording and its text), the recording's SHA-256 fingerprint and its length.

How the timing is used (`js/ui/narrator.js`), always at the audio's own clock, so pausing,
seeking and replaying stay in step:

- **The talking video** (Chrome, Edge, Firefox; `../vid/narrator-v3.webm`): it plays while the
  timing says her voice sounds (any shape but rest, X), a little faster on open sounds; in a
  pause it runs on to a frame with her mouth closed and holds; when she stops it goes back to her
  rest. Which video frames show her mouth closed is written in `VIDEO_CLOSED` (one digit per
  frame at 24 fps, measured from the video by Segment 6).
- **The drawn narrator** (Safari, or `?narrator=sheet`; `../img/narrator-sheet.webp`, 4 × 4 frames
  of 373 × 560): the timing's shape picks the frame. A closed M/B/P → lips together, B → smile with
  teeth, C → E/I, D → wide A, E → uh, F → O/U, G → F/V, H → L/TH, X → rest. Frames 1 and 2 are the
  blink, 12 to 15 the wave, point, open palm and nod.
- A narrator line with no timing (the device voice) plays the talking (video) or a soft talking
  pattern (drawn).

## View

Start the project with `npm start`, then open `/narrator-preview.html` (add `?narrator=sheet` for
the drawn narrator). Pick a narration clip and use the audio controls.

## Rebuild the timing

Requires Node and FFmpeg, and [Rhubarb Lip Sync 1.14.0](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0)
(a build-time tool, never loaded in the browser). After replacing narration audio:

```sh
RHUBARB=/path/to/rhubarb npm run build:lipsync
```

The stored audio fingerprints are tested, so a changed recording without new timing fails `npm test`.

## The earlier narrator (14–15 December 2026)

Her picture with a mouth sprite sheet (`../source/narrator-rig/`, `../img/narrator-rig-base.png`,
`../img/narrator-mouths*.png`, `../img/narrator-blink.png`, `sprites.json`) is kept but no longer
shown. `npm run build:narrator`, `npm run build:narrator-motion` and `npm run export:narrator`
still rebuild it.

## Verify

```sh
npm test
PORT=8717 npm start      # the browser checks need the app on port 8717
npm run test:lipsync
```

The browser check plays narrator lines on the preview page and in a lesson: the drawn narrator's
frame follows the timing (several shapes, pause, seeking, another speaker), the video plays while
her voice sounds and holds with her mouth closed in a pause and when she stops, the video still
talks when the timing file is missing, and the narrator rests on stop, pause and abort.
