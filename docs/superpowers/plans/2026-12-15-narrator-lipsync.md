# Narrator Lip Sync Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Animate the narrator with a raster sprite atlas and audio-aligned mouth cues.
**Architecture:** Offline Rhubarb cue extraction from existing narrator clips and transcripts. A small browser controller selects atlas cells from audio.currentTime; common narrator figures share the component.
**Tech Stack:** Browser JavaScript/CSS, PNG, JSON, local ffmpeg and Rhubarb.
**Spec:** docs/superpowers/specs/2026-12-15-narrator-lipsync.md

## Global Constraints
- No video generation.
- Preserve unrelated working-tree changes.
- Save generated assets in the project.
- Narrator remains static if cues or images cannot load; audio remains usable.

## Review Focus
- Paused, stopped, ended and aborted audio must show rest.
- Seeking and replay must select cues from actual playback time.
- Other speakers must not animate the narrator.
- Responsive layouts must keep the mouth aligned.
- Missing cue data must not break playback.

## Tasks
- [x] Generate and inspect nine raster mouth poses; save prompt and sprite metadata.
- [x] Extract speech cues for narrator clips with transcripts; save reproducible build script.
- [x] Test cue boundaries and nonplaying states before implementing cue selection.
- [x] Integrate atlas rendering with existing Media and common narrator figures.
- [x] Add a preview and verify playback, pause, seek, responsive alignment and existing tests.

## Verification
- 68 unit tests passed, including all 67 audio fingerprints and cue bounds.
- Dedicated lip-sync browser suite passed: phonetic pose progression, audio clock, seek, pause, stop, abort, completion, other speakers, responsive positioning, missing assets.
- Existing 7.1 lesson browser scenarios: 2 passed.
- Independent read-only code review: no concrete defects; requested lifecycle coverage was added and passed.
- Desktop/mobile preview and lesson screenshots inspected.
- FFmpeg export verified: H.264/AAC, 1080 × 1350, 30 fps, 10.20 seconds.
