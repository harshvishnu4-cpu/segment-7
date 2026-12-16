# Narrator sprite lip sync

Approved direction: integrate a high-quality mouth sprite sheet into Segment 7 narration without video generation. Preserve the narrator identity and static body. Use nine speech mouth poses, matched to prerecorded audio with offline phonetic cue extraction; playback time is authoritative. Stop and pause must not leave the narrator talking. Deliver the sheet, timing data, implementation and a local preview. Existing unrelated working-tree changes must be preserved.

Approach: mouth-only raster atlas over the existing figure retains a stable body and needs less bandwidth than full-body frames. Whole-frame generative animation risks identity drift and was not chosen. Audio amplitude alone cannot distinguish speech sounds, so use phonetic cues instead. Image generation is allowed; video generation is prohibited.
