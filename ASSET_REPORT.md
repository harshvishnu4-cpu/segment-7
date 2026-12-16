# Asset report — Segment 7

What was supplied, how each file was identified, what is missing, and what stands in for it.
Machine-readable version: [assets/manifest.json](assets/manifest.json). Visual version:
[assets/contact-sheet.html](assets/contact-sheet.html) (open it through the local server).

## Summary

| | Count |
|---|---|
| Pictures supplied in the Drive folder | 27 PNG, all downloaded to `assets/source/` with their original names |
| Pictures supplied separately | 1: the narrator (`assets/source/narrator.png`), given by the project owner on 7 December 2026 |
| Audio or video supplied | None for this segment. The narrator's talking video and drawn sheet are Segment 6's own files (below) |
| Pictures the app uses (`assets/img/`) | 45, all resized or cropped from the 28 supplied files |
| Audio clips (`assets/audio/`) | 110: 108 spoken lines and 2 sound effects, all development text-to-speech or synthesised |
| Required assets that are missing | 12 (listed below), each with a marked fallback |

Every picture was opened and looked at before it was given an ID. Nothing was assigned from a
file name. No artwork was generated or redrawn: the app uses the supplied pictures, crops of
them, and plain labelled placeholders where a picture is missing.

## Supplied pictures and their identities

| File | Shows | Used in | Manifest ID |
|---|---|---|---|
| `image.png` | Bus conductor with a ticket machine, bus window behind | 7.2 Scene B | `scene.bus-conductor` |
| `image (1).png` | Bank clerk behind a counter marked 4, holding a slip | 7.2 Scene C | `scene.bank-clerk` |
| `image (2).png` | Chemist behind a glass counter with a medicine strip | 7.2 Scene A | `scene.chemist` |
| `image (4).png` | Elderly neighbour in a green sari at her gate | 7.3 Call C | `scene.neighbour` |
| `image (5).png` | Clinic receptionist with a headset | 7.3 Call A | `scene.clinic-receptionist` |
| `image (6).png` | Shop supervisor in a teal shirt with a clipboard | 7.3 Call B | `scene.shop-supervisor` |
| `image (7).png` | People in a queue in a bank | 7.4: the "queue" word card uses the small copy of this picture on the vocabulary sheet; the full picture is the 7.4 menu thumbnail | `scene.bank-queue` |
| `image (8).png` | Speech bubble with a tortoise | 7.2 teaching card | `bubble.slowly` |
| `image (9).png` | Speech bubble with a magnifying glass | 7.2 teaching card | `bubble.one-detail` |
| `image (10).png` | Speech bubble with a circular arrow | 7.2 teaching card | `bubble.again` |
| `image (11).png` | A complete chat screen with Sana | 7.7 layout reference only; Sana's avatar is cropped from it for 7.6 and 7.7 | `ref.sana-chat`, `sana.avatar` |
| `image (12).png` | and (+), but (two-way arrow), because (Why?) | 7.6 teaching pop-up | `teach.joining-words` |
| `image (13).png` | Ananya and Meera reach Room 12; a queue at the desk | 7.7 end card | `scene.room12-end` |
| `image (14).png` | Ananya steps out of Room 2 | 7.1 storyboard; shown whole and large in the 7.4 teaching pop-up, with the clue words marked on it. A small crop of its empty left part is kept as a spare and is not shown | `story.ananya-leaves-room2`, `corridor.passage` |
| `image (15).png` | Near-duplicate of `image (14).png` | Not shown (kept as a spare) | `story.ananya-leaves-room2-alt` |
| `image (16).png` | Meera, with a notebook, walks towards Ananya | 7.1 storyboard | `story.meera-walks-up` |
| `image (17).png` | Ananya waves to Meera | 7.1 storyboard | `story.ananya-waves` |
| `image (18).png` | The two walk together; Meera wears a name tag | 7.1 storyboard | `story.walk-together` |
| `image (19).png` | Vocabulary sheet with ten small pictures | Cropped into the ten 7.4 word cards; two crops reused as 7.1 teaching icons | `ref.vocabulary-sheet`, `word.*` |
| `image (20).png` | Rephrase checklist card with five icons | Icons cropped for the 7.5 checklist, which is rebuilt as live text | `teach.checklist-card`, `icon.check-*` |
| `image (21).png` | Delivery person, stern | Not shown (the script asks for happy and confused only) | `face.delivery-stern` |
| `image (22).png` | Delivery person, confused | 7.5 Part A | `face.delivery-confused` |
| `image (26).png` | Delivery person, happy | 7.5 Part A | `face.delivery-happy` |
| `image (23).png` | Woman in a pink shirt, happy | 7.5 Part B (assumed, see below) | `face.woman-happy` |
| `image (24).png` | Woman in a pink shirt, confused | 7.5 Part B (assumed, see below) | `face.woman-confused` |
| `image (25).png` | Woman in a pink shirt, stern | Not shown | `face.woman-stern` |
| `narrator.png` (supplied separately) | The narrator: a young woman in a sage green blazer, both palms open, on a pale lilac ground | Shown from 7 to 15 December 2026; not shown since the narrator became Segment 6's (below) | `narrator.figure` |
| `Railway enquiry window with train times.png` | Enquiry window; the board shows 10:15, 11:40 and 12:25 and no platform number | 7.2 Scene D | `scene.railway-enquiry` |

The railway picture was checked for the specific risk named in the specification: it does not
give away the platform answer.

Complete-screen pictures (`image (11)`, `image (19)`, `image (20)`) are treated as references.
Their interactive parts are rebuilt in HTML rather than shown as a flat screenshot.

## Ambiguous assets

These need a decision from whoever owns the artwork.

1. **Woman in a pink shirt (`image (23)`, `(24)`, `(25)`).** Nothing names her. She is used as
   the 7.5 Part B shopkeeper because the script calls the shopkeeper "she" and no other
   character lacks a face set. If she is someone else, change `faces` in `js/content/s75.js`.
2. **Chemist (`image (2)`).** The picture shows a man; the 7.2 script said "she". Since the
   review of 10 December 2026 the copy says "he" and the chemist has a male voice.
3. **Corridor stills (`image (14)` to `(18)`).** A door marked 12 was visible beside Room 2,
   although the story is about finding Room 12. Since the review of 10 December 2026 the digits
   on that plate are painted over with the plate's colour in the derived stills
   (`tools/build-images.sh`, `blank12`); the plate is blank. The originals are unchanged.
4. **Bank clerk (`image (1)`).** The counter number 4 is visible and is also the answer to the
   Scene C question. The specification describes the counter as marked 4, so it is shown as is.
5. **Vocabulary pictures for "behind" and "in front of".** The specification describes boxes
   behind a shop counter and bags in front of a door. The supplied sheet shows a ball and a box.
   Used as supplied.
6. **`image (14)` and `image (15)`** are almost identical. Only `(14)` is shown.

## Missing assets and their fallbacks

Each fallback is visibly labelled in the app. None should be read as final artwork or audio.

| Missing | Stage | Fallback in this build |
|---|---|---|
| The animated video, about 60 seconds | 7.1 | Storyboard of the five supplied stills with dialogue audio, subtitles and the same stop points, tagged "Development storyboard (video not supplied)". Cue times are in the manifest under `video.s71-storyboard` and come from the text-to-speech clips, not from a real video |
| Still: Meera speaks fast and points vaguely | 7.1 | The "Meera walks up" still is held during her fast line |
| Still: Meera points clearly down the corridor | 7.1 | The same still is held during her slow line |
| Delivery person on the phone in the market | 7.5 | His face circle on the call screen |
| Part A map (market, temple, house with blue gate) | 7.5 | Labelled diagram, tagged "Development placeholder" |
| Shopkeeper holding up a laptop charger | 7.5 | The woman's confused face (ambiguous asset) with a note |
| Part B shop-counter picture (shelf, red box, Type-C charger) | 7.5 | Labelled diagram, tagged "Development placeholder" |
| Auto-rickshaw with the driver | 7.5 | Neutral person glyph with a "?" bubble and the note "The auto-rickshaw picture was not supplied" |
| Part C street map (hospital, bus stand, petrol pump) | 7.5 | Labelled diagram, tagged "Development placeholder" |
| Icon: tick in a speech bubble | 7.1, 7.3 | Interface glyph |
| Icons: question mark, ear | 7.3 | Interface glyphs |
| All recorded audio: narration, dialogue, fast and slow versions, model lines, ring, horn | All | Text-to-speech and synthesised tones (details below) |

The source lists the delivery person picture, the shopkeeper picture and the auto-rickshaw
picture as "already made", but they are not in the Drive folder.

The three placeholder diagrams carry information the learner needs to answer (which place is
next to which), so they are drawn accurately from the script. They are still placeholders.

## Audio fallback

All 108 spoken lines were rendered once with the macOS system voices and saved as MP3, so the
app plays the same local files on every device and needs no speech engine at runtime.

| Voice | Locale | Used for |
|---|---|---|
| Tara | English (India), female | Narrator, Ananya, Sana, bank clerk, shopkeeper (pitch varied per character) |
| Lekha | Hindi (India), female, reading English | Meera, chemist, receptionist, neighbour |
| Rishi | English (India), male | Bus conductor, shop supervisor, auto driver |
| Aman | English (India), male | Railway enquiry clerk, delivery person |

- "Fast" lines are the same voice at about 1.5× speed; "slow" lines are slowed with added pauses.
- The 7.3 Call C scooter horn, the phone ring and the connect tone are synthesised with `ffmpeg`.
- Each clip's text, speaker, duration and the label "development text-to-speech" are in the
  manifest.
- If a clip fails to load, the app falls back to the browser's local voices or moves on after a
  short wait; the learner is never blocked.
- Nobody has reviewed these clips by ear. Pronunciation of names and of "Kahan?" in particular
  should be checked, and all of it should be replaced by recorded audio.

## Reference links

The Claude artifact links given per stage in the specification could not be opened (not found
or access denied). Layouts follow the written descriptions and the supplied pictures.

## Fonts

Outfit, the one typeface named in `DESIGN.md` (the Segment 6 guide given on 10 December 2026),
is stored in `assets/fonts/` as a variable WOFF2 file under the SIL Open Font License. Switzer,
the title face of the earlier design reference, is no longer used and its file was removed. The
number cards use the system monospace face.

Swiftee, the course mascot on the stages screen, is two still pictures (`assets/img/swiftee-base.png`
and `swiftee-fly.png`), scaled down from the project owner's Swiftee set on this computer
(`~/swiftee_gestures (7)/original_base.png` and `excited.png`). The animated Swiftee files named
in `DESIGN.md` were not found.

## The narrator from Segment 6

On 16 December 2026 the project owner chose Segment 6's narrator for Segment 7, so that she looks
and moves the same in every segment. Her files were copied unchanged from the owner's Segment 6
site (segment-6.vercel.app), where Segment 5 uses them too:

| File | What it is | Used | ID |
|---|---|---|---|
| `assets/vid/narrator-v3.webm` | 8 s video of her talking with her hands, transparent background, 772 × 672 | Opening and end scenes in Chrome, Edge and Firefox | `narrator.video` |
| `assets/img/narrator-rest.png` | The video's first frame (made with ffmpeg) | Shown until the video can play | `narrator.rest` |
| `assets/img/narrator-sheet.webp` | 16 drawn frames of her (rest, blink, mouth shapes, wave, point, open palm, nod) | The same scenes in Safari | `narrator.sheet` |

## Design reference

`DESIGN.md` describes artwork that is not among the supplied files: the layered, lip-synced
narrator drawing and her lilac room, the blurred call backdrops, the wide market, shop and auto-rickshaw
scenes and the annoyed faces. None of it was recreated. The build applies the design's layout,
type, colour and components to the supplied pictures and to the placeholders listed above.
