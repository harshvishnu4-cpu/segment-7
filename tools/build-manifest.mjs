#!/usr/bin/env node
// Builds assets/manifest.json: semantic ID -> verified local file, media type, stage, purpose.
// Image assignments below were made by looking at every downloaded picture (see ASSET_REPORT.md),
// not from the file names.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CLIPS } from '../js/content/clips.js';
import { S71 } from '../js/content/s71.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const D = {
  'image.png': '1SHBVKWGXep2ke-034ZhXy2RrlKAJozwv', 'image (1).png': '1l7kPzMw8lWrsRdxMxFo_DSxC_tiEgX2M',
  'image (2).png': '1e3BQWVX1YqEQ5SJC2bMzzH4ovsS4tyPs', 'image (4).png': '1oKmKja-oVApMkSDZmQqjo-tG6g5V-Bc_',
  'image (5).png': '17r5tLU1clkw-RnTk4NT77fHaPWu531gJ', 'image (6).png': '1DDMOF23g5roQWOGfxbTj2pLY46G_K832',
  'image (7).png': '100TFW9oJdG1WLvsUuDLzc8qWxJXG94Yo', 'image (8).png': '1CE8-3KJkMGHIv6MzuzJKZMI2puO2nExd',
  'image (9).png': '1AtRG8df24h69d0lwQ0C6GZ40Tm2KqM0N', 'image (10).png': '1kgwW-_K6URX1-ONJS4Dv6159c_WrobdW',
  'image (11).png': '1Ft4NMH3iOFw7swdrGuG5C7veCyXLsHik', 'image (12).png': '1Zh44A1TLTgY4IxR2V3TlSWi0DetbcY-g',
  'image (13).png': '1BHzsisassD2TZfDag20CnATzkjdJnUEj', 'image (14).png': '1gIZ3XTEM2AIuQcubpSfBA36BSa3vwD_1',
  'image (15).png': '1d0qbvAVm3pQr_dD8l53z-1BqGyuK7fAl', 'image (16).png': '1CGnWwtquGjwbAeYvztTKbQIcYKsbjy9a',
  'image (17).png': '1a8Q_u_5_ak0uwisd0GeICdUfTMjcWXFe', 'image (18).png': '1PkzYb0d6E941xU4AFOktWbxui4GN2uVJ',
  'image (19).png': '1pNCvCyTyd3sG96X65Pn5By4fx_AndmPC', 'image (20).png': '1GQfGyaiyz-7C9_YpbRQVUQuQH3V4KyZ6',
  'image (21).png': '1jWKQHGgbly0gPkchSma8SjaOLdG4Dj6O', 'image (22).png': '1A5rOTBPHZTgSzVbDcddgBOtKbGgLrtFs',
  'image (23).png': '1T38ZOf3jQ12G0p-btCbYsgf_nJYqLSeB', 'image (24).png': '1_daYTSHc2Jku1crQM8XfNxy44MVJafLp',
  'image (25).png': '1FBHqnHLrkCiJbMSB3yScSVUTnpxA4rX-', 'image (26).png': '1kcGeRH-WyXD0MhhEkVLdrKi7VXPE1foF',
  'Railway enquiry window with train times.png': '1WJySsT8Mb1LiOa6L5IJO8_1UG1zuXj3l',
};
// id: [file in assets/img, source PNG, stage(s), purpose, derivation, note]
const IMAGES = {
  'scene.chemist': ['scene-chemist.jpg', 'image (2).png', '7.2', 'Scene A: chemist behind a glass counter holding a medicine strip', 'full image', 'The chemist is drawn as a man; the script says "she". See ASSET_REPORT.md.'],
  'scene.bus-conductor': ['scene-bus-conductor.jpg', 'image.png', '7.2', 'Scene B: bus conductor with a ticket machine, bus window behind', 'full image'],
  'scene.bank-clerk': ['scene-bank-clerk.jpg', 'image (1).png', '7.2', 'Scene C: bank clerk behind a counter marked 4, with a paper slip', 'full image', 'The counter number 4 (the answer) is visible, as the specification describes.'],
  'scene.railway-enquiry': ['scene-railway-enquiry.jpg', 'Railway enquiry window with train times.png', '7.2', 'Scene D: railway enquiry window with a train-times board', 'full image', 'Verified: the board shows times only (10:15, 11:40, 12:25), no platform number and not 4:40.'],
  'scene.clinic-receptionist': ['scene-clinic-receptionist.jpg', 'image (5).png', '7.3', 'Call A: clinic receptionist with headset', 'full image, shown in a circle'],
  'scene.shop-supervisor': ['scene-shop-supervisor.jpg', 'image (6).png', '7.3', 'Call B: shop supervisor in a teal uniform shirt with a clipboard', 'full image, shown in a circle'],
  'scene.neighbour': ['scene-neighbour.jpg', 'image (4).png', '7.3', 'Call C: elderly neighbour at a gate', 'full image, shown in a circle'],
  'scene.bank-queue': ['scene-bank-queue.jpg', 'image (7).png', '7.4', 'Bank queue picture (stage thumbnail; the small version on the "queue" card comes from the vocabulary sheet)', 'full image'],
  'scene.room12-end': ['scene-room12-end.jpg', 'image (13).png', '7.7', 'End card: Ananya and Meera at the Room 12 door, a queue inside and a desk with forms', 'full image'],
  'story.ananya-leaves-room2': ['story-ananya-leaves-room2-a.jpg', 'image (14).png', '7.1, 7.4', 'Video still: Ananya steps out of Room 2 into the corridor. Also the large picture in the 7.4 teaching pop-up', 'full image; the digits on the door plate marked “12” beside Room 2 painted over with the plate’s colour (tools/build-images.sh, review of 10 December 2026)', 'The door plate marked 12 beside Room 2 conflicted with the story; its digits were painted over (review of 10 December 2026).'],
  'story.ananya-leaves-room2-alt': ['story-ananya-leaves-room2-b.jpg', 'image (15).png', '7.1', 'Near-duplicate of the still above (not used at runtime)', 'full image; the digits on the door plate marked “12” beside Room 2 painted over with the plate’s colour (tools/build-images.sh, review of 10 December 2026)'],
  'story.meera-walks-up': ['story-meera-walks-up.jpg', 'image (16).png', '7.1', 'Video still: Meera walks towards Ananya (two-shot)', 'full image; the digits on the door plate marked “12” beside Room 2 painted over with the plate’s colour (tools/build-images.sh, review of 10 December 2026)'],
  'story.ananya-waves': ['story-ananya-waves.jpg', 'image (17).png', '7.1', 'Video still: Ananya gives a small wave, folder in hand', 'full image; the digits on the door plate marked “12” beside Room 2 painted over with the plate’s colour (tools/build-images.sh, review of 10 December 2026)'],
  'story.walk-together': ['story-walk-together.jpg', 'image (18).png', '7.1', 'Final shot: both girls walking together, name tag "Meera"', 'full image; the digits on the door plate marked “12” beside Room 2 painted over with the plate’s colour (tools/build-images.sh, review of 10 December 2026)'],
  'narrator.figure': ['narrator.png', 'narrator.png', 'all', 'The course narrator: a young woman in a sage green blazer, both palms open', 'full image; the flat lilac background made transparent (tools/cut-narrator.mjs), nothing cropped or redrawn', 'Supplied by the project owner in the conversation on 7 December 2026, not from the Drive folder. Shown whole whenever she speaks.'],
  'bubble.slowly': ['bubble-slowly.png', 'image (8).png', '7.2', 'Teaching card bubble: tortoise = slowly', 'resized'],
  'bubble.again': ['bubble-again.png', 'image (10).png', '7.2', 'Teaching card bubble: circular arrow = again', 'resized'],
  'bubble.one-detail': ['bubble-one-detail.png', 'image (9).png', '7.2', 'Teaching card bubble: magnifier = one detail', 'resized'],
  'teach.joining-words': ['joining-words.png', 'image (12).png', '7.6', 'Teaching pop-up: and (+), but (two-way arrow), because (Why?)', 'resized'],
  'teach.checklist-card': ['checklist-card.png', 'image (20).png', '7.5', 'Complete checklist card (layout reference; the screen is built from live text and the cropped icons)', 'resized'],
  'ref.sana-chat': ['ref-sana-chat.png', 'image (11).png', '7.7', 'Complete chat-screen reference (layout reference only; not flattened into the UI)', 'resized'],
  'ref.vocabulary-sheet': ['ref-vocabulary-sheet.png', 'image (19).png', '7.4', 'Complete vocabulary sheet (source of the ten card pictures)', 'resized'],
  'sana.avatar': ['sana-avatar.png', 'image (11).png', '7.6, 7.7', 'Sana profile picture', 'cropped from the chat-screen reference'],
  'corridor.passage': ['corridor-passage.jpg', 'image (14).png', 'not shown', 'Spare: the small corridor crop the 7.4 teaching pop-up used before it showed the whole still', 'cropped from the corridor still (left part, without Ananya)'],
  'face.delivery-happy': ['face-delivery-happy.png', 'image (26).png', '7.5', 'Delivery person, happy face', 'resized'],
  'face.delivery-confused': ['face-delivery-confused.png', 'image (22).png', '7.5', 'Delivery person, confused face', 'resized'],
  'face.delivery-stern': ['face-delivery-stern.png', 'image (21).png', '7.5', 'Delivery person, serious face (used when he cannot find the house)', 'resized', 'A third expression not listed in the specification.'],
  'face.woman-happy': ['face-woman-happy.png', 'image (23).png', '7.5', 'Woman in a pink shirt, happy (used as the shopkeeper after the learner speaks)', 'resized', 'AMBIGUOUS: identity not stated anywhere. Assumed to be the Part B shopkeeper.'],
  'face.woman-confused': ['face-woman-confused.png', 'image (24).png', '7.5', 'Woman in a pink shirt, confused (used as the shopkeeper asking "This one?")', 'resized', 'AMBIGUOUS: see above.'],
  'face.woman-stern': ['face-woman-stern.png', 'image (25).png', '7.5', 'Woman in a pink shirt, stern (not used at runtime)', 'resized', 'AMBIGUOUS: see above.'],
};
const WORDS = { 'excuse-me': 'a raised hand', repeat: 'a circular arrow', slowly: 'a tortoise', corridor: 'a long passage with doors', queue: 'the bank-queue picture, small', landmark: 'a temple with a map pin', 'just-past': 'an arrow going a little past a temple', behind: 'a ball behind a box', 'in-front-of': 'a ball in front of a box', 'across-from': 'two shops facing each other across a road' };
for (const [w, what] of Object.entries(WORDS)) IMAGES['word.' + w] = [`word-${w}.png`, 'image (19).png', w === 'excuse-me' || w === 'slowly' ? '7.4, 7.1' : '7.4', `Word card "${w.replace(/-/g, ' ')}": ${what}`, 'cropped from the vocabulary sheet'];
const ICONS = { speech: 'speech bubble (short, simple words)', key: 'key (say the key word clearly)', pin: 'map pin (add a place or detail)', point: 'pointing finger (show or point)', question: 'question mark (check)' };
for (const [k, what] of Object.entries(ICONS)) IMAGES['icon.check-' + k] = [`icon-check-${k}.png`, 'image (20).png', '7.5', `Checklist icon: ${what}`, 'cropped from the checklist card'];

const MISSING = {
  'video.s71': { stage: '7.1', label: '7.1 animated video (about 60 s)', fallback: 'Sequenced storyboard of the five supplied stills with dialogue audio and subtitles (see video.s71-storyboard).' },
  'story.meera-points-vaguely': { stage: '7.1', label: 'Still: Meera speaks fast and points vaguely', fallback: 'The two-shot "Meera walks up" still is held during her fast line.' },
  'story.meera-points-clearly': { stage: '7.1', label: 'Still: Meera points clearly down the corridor', fallback: 'The two-shot "Meera walks up" still is held during her slow line.' },
  'scene.delivery-person': { stage: '7.5', label: 'Delivery person on the phone in the market', fallback: 'His face circle on the call screen.' },
  'map.delivery': { stage: '7.5', label: 'Part A map: vegetable market, temple, your house (blue gate)', fallback: 'Labelled diagram drawn in HTML/CSS, marked "Development placeholder".' },
  'scene.shopkeeper-laptop-charger': { stage: '7.5', label: 'Shopkeeper holding up a laptop charger', fallback: 'The woman\'s confused face (ambiguous asset) with a note.' },
  'picture.shop-counter': { stage: '7.5', label: 'Part B mobile-shop counter: shelf, red box, phone charger (Type-C)', fallback: 'Labelled diagram drawn in HTML/CSS, marked "Development placeholder".' },
  'scene.auto-rickshaw': { stage: '7.5', label: 'Auto-rickshaw with the driver inside', fallback: 'Neutral person glyph with a "?" bubble and a note.' },
  'map.auto': { stage: '7.5', label: 'Part C street map: Gandhi Hospital, bus stand, petrol pump', fallback: 'Labelled diagram drawn in HTML/CSS, marked "Development placeholder".' },
  'icon.tick-bubble': { stage: '7.1, 7.3', label: 'Icon: tick in a speech bubble', fallback: 'Inline interface glyph.' },
  'icon.question-ear': { stage: '7.3', label: 'Icons: question mark, ear', fallback: 'Inline interface glyphs.' },
  'audio.recorded': { stage: 'all', label: 'Recorded narration, character dialogue, fast/slow versions, model lines, sound effects', fallback: 'Local text-to-speech (macOS voices Tara, Lekha, Rishi, Aman) and synthesised tones in assets/audio.' },
};

const dims = (file) => {
  try { return String(execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file])).match(/\d+/g).slice(-2).map(Number); } catch { return null; }
};

const images = {};
for (const [id, [file, source, stage, purpose, derivation, note]] of Object.entries(IMAGES)) {
  const path = `assets/img/${file}`;
  if (!existsSync(join(ROOT, path))) throw new Error('missing derived image ' + path);
  const wh = dims(join(ROOT, path));
  images[id] = { path, type: 'image', stage, purpose, source: `assets/source/${source}`, driveId: D[source], derivation, verified: 'visual inspection', ...(wh ? { width: wh[0], height: wh[1] } : {}), ...(note ? { note } : {}) };
}

// Swiftee, the course mascot on the stages screen: two pictures from the project owner's Swiftee set on
// this computer (not from the Drive folder), scaled down. Added on 10 December 2026.
for (const [id, file, from, purpose] of [
  ['swiftee.base', 'swiftee-base.png', 'original_base.png', 'Swiftee, the course mascot, standing: sits on the chosen stage on the stages screen'],
  ['swiftee.fly', 'swiftee-fly.png', 'excited.png', 'Swiftee with wings up: used while it flies to a newly chosen stage'],
]) {
  const wh = dims(join(ROOT, 'assets/img', file));
  images[id] = { path: `assets/img/${file}`, type: 'image', stage: 'menu', purpose, source: `~/swiftee_gestures (7)/${from} (the project owner's Swiftee set, on this computer)`, derivation: 'whole picture scaled down to 260 px high; nothing cropped or redrawn', verified: 'visual inspection', ...(wh ? { width: wh[0], height: wh[1] } : {}) };
}

const audioIndex = JSON.parse(readFileSync(join(ROOT, 'assets/audio/index.json'), 'utf8'));
const stageOf = (id) => (id.match(/^s7(\d)/) ? '7.' + id[2] : 'all');
const audio = {};
for (const [id, meta] of Object.entries(audioIndex)) {
  const clip = CLIPS[id];
  audio[id] = {
    path: `assets/audio/${meta.file}`, type: 'audio', stage: stageOf(id), duration: meta.duration,
    speaker: clip?.who || 'sfx', style: clip?.style || 'normal', text: clip?.text || null,
    purpose: clip ? (clip.who === 'narrator' ? (id.includes('.m') || id.includes('.alt') ? 'model line' : 'narration') : 'dialogue') : 'sound effect',
    fallback: clip ? `development text-to-speech (macOS voice ${meta.voice})` : 'development synthesised tone',
  };
}

// Storyboard cue times (seconds) for the 7.1 development fallback, from the clip durations.
let t = 0;
const cues = S71.storyboard.map((seg) => {
  const dur = seg.clip ? audio[seg.clip].duration + 0.25 : seg.hold + 0.25;
  const cue = { id: seg.id, start: Math.round(t * 100) / 100, end: Math.round((t + dur) * 100) / 100, image: seg.image, ...(seg.clip ? { clip: seg.clip } : {}), ...(seg.ananya !== undefined ? { stop: `Ananya line ${seg.ananya + 1}` } : {}) };
  t += dur;
  return cue;
});

const manifest = {
  version: 1,
  note: 'Semantic IDs map to verified local files. Originals are untouched in assets/source. No file is loaded from Google Drive at runtime.',
  driveFolder: '1sdfXXPBzEM6XCsfefktCuU269TVyXpCj',
  images, audio,
  video: {
    'video.s71-storyboard': { type: 'storyboard', stage: '7.1', developmentFallback: true, purpose: 'Stands in for the missing animated video. Not equivalent to the required video.', duration: Math.round(t * 100) / 100, cues },
  },
  missing: MISSING,
};
writeFileSync(join(ROOT, 'assets/manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`manifest: ${Object.keys(images).length} images, ${Object.keys(audio).length} audio, ${Object.keys(MISSING).length} missing -> assets/manifest.json`);
