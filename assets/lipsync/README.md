# Narrator sprite lip sync

The lesson opening and closing narrator now uses a transparent static body plus nine mouth sprites. Phonetic timing is extracted from the existing narration and transcript, rather than randomized or driven only by volume. The browser samples `audio.currentTime`, so seeking, pause and replay remain aligned. If a rig asset cannot load, the original still remains visible. A narrator line without phonetic timing (the local speech-synthesis fallback, or a clip added without rebuilding the cues) gets a soft talking pattern instead. She also blinks, breathes and lifts her head a little on open sounds; placement and motion follow Segment 6 (see the project README, "The narrator").

## View

Start the project with `npm start`, then open `/narrator-preview.html`. Select a narration clip and use the audio controls. The A–H/Rest buttons inspect individual sprites. `index.html` uses the same component in narrator opening/closing scenes.

## Files

- `../img/narrator-mouths.png`: 1728 × 1152 transparent PNG atlas; 3 × 3 cells, each 576 × 384.
- `../img/narrator-mouths-1x.png`: the same atlas at her picture's own scale (cells 192 × 128); this is the one the page uses.
- `../img/narrator-blink.png`: her eyes half closed and closed (two rows), made from her own eyes; placed by `blink` in `sprites.json`.
- `../img/narrator-rig-base.png`: 1122 × 1402 transparent body with a clean mouth area.
- `sprites.json`: placement and cell metadata.
- `narrator.json`: audio-aligned cues, original audio SHA-256 fingerprints, and durations.
- `../source/narrator-rig/`: original generated raster art and complete prompts. Built-in image generation was used for still assets only.
- `../../output/narrator/s71.n.intro.mp4`: FFmpeg-composited example using the existing narration audio, 1080 × 1350, 30 fps.

Mouth order: A closed M/B/P, B narrow consonants/EE, C EH, D AH, E O, F OO, G F/V, H L, X rest. These are stylized visemes; automatic speech recognition can still need manual timing adjustment for individual sounds.

## Rebuild

Requires Node and FFmpeg. Cue extraction additionally requires [Rhubarb Lip Sync 1.14.0](https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0). The downloaded macOS binary is Intel; this project's cues were produced with an Apple Silicon source build. The utility is a build-time dependency, never loaded in the browser.

```sh
node tools/cut-narrator.mjs assets/img/narrator.png assets/source/narrator-rig/cutout.png
npm run build:narrator
npm run build:narrator-motion   # 1× mouth atlas and the blink
RHUBARB=/path/to/rhubarb npm run build:lipsync
npm run export:narrator
```

After replacing narration audio, regenerate the cues; their stored audio fingerprint is tested. To export a different line, use `node tools/export-narrator-preview.mjs s72.n.intro`. All artwork is composited from saved sprites; there is no video generation API.

## Verify

```sh
npm test
# Start the static server on port 8717 for browser tests:
PORT=8717 npm start
npm run test:lipsync
```

The browser checks speech pose changes, alignment to the audio clock, pause, seek, other speakers, actual Media.stop, abort, natural completion, desktop/mobile placement, and missing-asset fallback.
