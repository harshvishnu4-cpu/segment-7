// The stages screen: each stage card's description is made only of sentences from that stage's
// opening narrator line (specification copy), and every picture it names exists.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PATH } from '../../js/content/path.js';
import { CLIPS } from '../../js/content/clips.js';
import { STAGES } from '../../js/config.js';

const manifest = JSON.parse(readFileSync(new URL('../../assets/manifest.json', import.meta.url), 'utf8'));
const sentences = (t) => t.match(/[^.?!’]+(?:[.?!]’?|’)/g).map((x) => x.trim()).filter(Boolean);

test('every stage has an entry on the stages screen', () => {
  assert.deepEqual(Object.keys(PATH).sort(), STAGES.map((s) => s.id).sort());
});

for (const [id, info] of Object.entries(PATH)) {
  test(`${id}: the description is taken word for word from the stage's opening narrator line`, () => {
    const intro = CLIPS[`s${id.replace('.', '')}.n.intro`]?.text;
    assert.ok(intro, 'opening line exists');
    for (const s of sentences(info.about)) assert.ok(intro.includes(s), `"${s}" is not in the opening line`);
  });
  test(`${id}: the card picture exists`, () => {
    if (info.art.img) assert.ok(manifest.images[info.art.img]?.path, `${info.art.img} is in the manifest`);
    else assert.ok(typeof info.art.icon === 'string');
  });
}
