// Builds assets/contact-sheet.html: every supplied picture with its file name and the
// identity that was assigned after looking at it. Run: node tools/build-contact-sheet.mjs
import { writeFileSync, existsSync } from 'node:fs';

export const SOURCE = [
  ['image.png', '7.2 Scene B', 'Bus conductor with a ticket machine, bus window behind', 'scene.bus-conductor'],
  ['image (1).png', '7.2 Scene C', 'Bank clerk behind a counter marked 4, holding a paper slip', 'scene.bank-clerk'],
  ['image (2).png', '7.2 Scene A', 'Chemist behind a glass counter holding a medicine strip (drawn as a man)', 'scene.chemist'],
  ['image (4).png', '7.3 Call C', 'Elderly neighbour in a green sari at her gate', 'scene.neighbour'],
  ['image (5).png', '7.3 Call A', 'Clinic receptionist with a headset at the City Clinic desk', 'scene.clinic-receptionist'],
  ['image (6).png', '7.3 Call B', 'Shop supervisor in a teal shirt with a clipboard', 'scene.shop-supervisor'],
  ['image (7).png', '7.4 (queue word card, menu thumbnail)', 'People standing in a queue in a bank', 'scene.bank-queue'],
  ['image (8).png', '7.2 teaching card', 'Speech bubble with a tortoise: "slowly"', 'bubble.slowly'],
  ['image (9).png', '7.2 teaching card', 'Speech bubble with a magnifying glass: "one detail"', 'bubble.one-detail'],
  ['image (10).png', '7.2 teaching card', 'Speech bubble with a circular arrow: "again"', 'bubble.again'],
  ['image (11).png', '7.7 (layout reference)', 'Complete chat screen with Sana; used as a layout reference, Sana\'s avatar is cropped from it', 'ref.sana-chat, sana.avatar'],
  ['image (12).png', '7.6 teaching pop-up', 'and (+), but (two-way arrow), because (Why?)', 'teach.joining-words'],
  ['image (13).png', '7.7 end card', 'Ananya and Meera arrive at Room 12; a queue at the desk', 'scene.room12-end'],
  ['image (14).png', '7.1 storyboard', 'Ananya steps out of Room 2 into the corridor', 'story.ananya-leaves-room2, corridor.passage'],
  ['image (15).png', '7.1 storyboard (spare)', 'Near-duplicate of image (14)', 'story.ananya-leaves-room2-alt'],
  ['image (16).png', '7.1 storyboard', 'Meera, with a notebook, walks towards Ananya', 'story.meera-walks-up'],
  ['image (17).png', '7.1 storyboard', 'Ananya waves to Meera', 'story.ananya-waves'],
  ['image (18).png', '7.1 storyboard', 'Ananya and Meera walk together; Meera wears a name tag', 'story.walk-together'],
  ['image (19).png', '7.4 word cards', 'Vocabulary sheet with ten small pictures', 'ref.vocabulary-sheet, word.*'],
  ['image (20).png', '7.5 checklist', 'Rephrase checklist card with five icons', 'teach.checklist-card, icon.check-*'],
  ['image (21).png', '7.5 Part A', 'Delivery person, stern face (not requested by the script; unused)', 'face.delivery-stern'],
  ['image (22).png', '7.5 Part A', 'Delivery person, confused face', 'face.delivery-confused'],
  ['image (23).png', '7.5 Part B (assumed)', 'Woman in a pink shirt, happy face. Identity not stated anywhere', 'face.woman-happy'],
  ['image (24).png', '7.5 Part B (assumed)', 'Woman in a pink shirt, confused face. Identity not stated anywhere', 'face.woman-confused'],
  ['image (25).png', '7.5 Part B (assumed)', 'Woman in a pink shirt, stern face (unused)', 'face.woman-stern'],
  ['image (26).png', '7.5 Part A', 'Delivery person, happy face', 'face.delivery-happy'],
  ['narrator.png', 'All stages', 'The narrator: a young woman in a sage green blazer, both palms open. Supplied separately on 7 December 2026, not from the Drive folder', 'narrator.figure'],
  ['Railway enquiry window with train times.png', '7.2 Scene D', 'Railway enquiry window; the board shows train times only, no platform number', 'scene.railway-enquiry'],
];

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const missing = SOURCE.filter(([f]) => !existsSync(new URL(`../assets/source/${f}`, import.meta.url)));
if (missing.length) { console.error('Missing source files:', missing.map((m) => m[0])); process.exit(1); }

const cells = SOURCE.map(([file, stage, what, ids]) => `
  <figure>
    <img src="source/${encodeURI(file)}" alt="${esc(what)}" loading="lazy">
    <figcaption><b>${esc(file)}</b><span>${esc(stage)}</span><span>${esc(what)}</span><code>${esc(ids)}</code></figcaption>
  </figure>`).join('');

writeFileSync(new URL('../assets/contact-sheet.html', import.meta.url), `<!doctype html>
<html lang="en"><meta charset="utf-8"><title>Segment 7 — contact sheet of supplied artwork</title>
<style>
  body { font: 15px/1.4 system-ui, sans-serif; margin: 1.5rem; color: #0c3b40; background: #f3f1e8; }
  main { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 1rem; }
  figure { margin: 0; background: #fff; border: 2px solid #0c3b40; border-radius: 12px; overflow: hidden; }
  img { width: 100%; aspect-ratio: 16 / 10; object-fit: contain; background: #dbe6d3; display: block; }
  figcaption { display: grid; gap: .15rem; padding: .6rem .7rem; }
  code { font-size: 12px; color: #1d4fa5; }
</style>
<h1>Segment 7 — supplied artwork (${SOURCE.length} files)</h1>
<p>Each picture is shown with its original file name, the stage it was matched to by looking at it, and its manifest IDs.</p>
<main>${cells}
</main></html>
`);
console.log(`contact sheet written: ${SOURCE.length} pictures`);
