// Points from the build review of 10 December 2026 that can be checked without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { S71 } from '../../js/content/s71.js';
import { S72 } from '../../js/content/s72.js';
import { S73 } from '../../js/content/s73.js';
import { S74 } from '../../js/content/s74.js';
import { S75 } from '../../js/content/s75.js';
import { S76 } from '../../js/content/s76.js';
import { S77, liveChecklist } from '../../js/content/s77.js';
import { CLIPS, subtitleFor } from '../../js/content/clips.js';
import { STAGES } from '../../js/config.js';

test('7.7: a reply that ends in “5 P.M.” passes the full-stop check', () => {
  const r = S77.replies[0];
  for (const text of ['I want to come, but I am busy until 5 P.M.', 'I want to come but I am busy until 5 p.m.']) {
    assert.equal(liveChecklist(text).stop, true, text);
    const lines = r.check(text);
    assert.ok(lines.every((l) => l.ok), `${text}: ${JSON.stringify(lines)}`);
  }
  assert.equal(liveChecklist('I want to come, but I am busy until 5 P.M').stop, false, 'without the last full stop it is still marked');
});

test('7.4: the right answer is not always in the same place, and the options are close in length', () => {
  const places = S74.sentences.map((s) => s.correct);
  assert.ok(new Set(places).size > 1, places.join());
  for (const s of S74.sentences) {
    const lengths = s.options.map((o) => o.text.length);
    const right = s.options.find((o) => o.key === s.correct).text.length;
    assert.ok(right <= Math.max(...lengths.filter((_, k) => s.options[k].key !== s.correct)) * 1.25, `${s.id}: ${lengths}`);
    assert.match(s.prompt, /^Find the clue words\. What does ‘.+’ mean\?$/);
    assert.match(s.reveal, new RegExp(`^It is ${s.correct.toUpperCase()}:`));
  }
});

test('every feedback line is one short line', () => {
  const checks = [...S71.stops.map((s) => s.check), ...S71.run2.turns.map((t) => t.check), ...Object.values(S72.scenes).map((s) => s.check),
    ...Object.values(S73.calls).flatMap((c) => c.gaps.map((g) => g.check)), S75.partB.check, S75.partC.check,
    ...S76.task2.cards.map((c) => c.check), ...S77.replies.map((r) => r.check)];
  const inputs = ['', 'hello', 'near the counter behind the box', 'past the bank next to the temple, near reception and next to accounts',
    'monday at nine', 'i went and room two', 'boxes in front of the counter bags behind the door', 'sorry could you please speak slowly'];
  for (const c of checks) for (const i of inputs) for (const l of c(i)) {
    const t = l.tip ?? l.text;
    assert.ok(t.length <= 75, `too long (${t.length}): ${t}`);
    assert.doesNotMatch(t, /This could be better|, because /, t);
  }
});

test('wording asked for in the review', () => {
  assert.equal(S71.stops[0].instruction, 'Ask her the way to Room 12. Be polite.');
  assert.equal(S71.stops[1].instruction, 'Meera spoke too fast. Ask her to speak slowly. Be polite.');
  assert.equal(S71.stops[2].instruction, 'Say the place back to Meera. Then say thank you.');
  assert.equal(S71.stops[0].check('where is room twelve')[0].text, 'Start with ‘Excuse me’ as she is a stranger.');
  assert.equal(S71.stops[2].check('just past the reception thank you')[1].text, 'Also say ‘next to Accounts’. Then Meera can check it.');
  assert.equal(S71.card.title, 'Asking a stranger: three steps');
  assert.equal(S71.card.then.quote, undefined);
  assert.equal(S72.card.title, 'Three ways to ask');
  assert.equal(S72.scenes.A.instruction, 'He spoke too fast. Ask him to speak slowly. Be polite.');
  assert.equal(S72.scenes.A.check('slowly please')[2].text, 'Ask it as a question: ‘Could you please …?’ It sounds kind.');
  assert.equal(S73.calls.A.gaps[0].check('sorry what time')[1].text, 'Add ‘Could you please repeat that?’');
  assert.equal(S73.calls.C.gaps[1].check('just past the temple, near the bank. thank you')[1].text, 'She said ‘across from the bank’. Use her words.');
  assert.ok(!subtitleFor('s73.a.1').includes('ten-thirty') && subtitleFor('s73.a.1').includes('…'), 'the time is not in the subtitle');
  assert.equal(subtitleFor('s75.c.auto1'), 'Where?');
  assert.equal(S74.cards.instruction, 'Tap a card to turn it over.');
  assert.equal(S75.partB.instruction, 'Say which charger you want and where it is. Then ask, ‘Is that clear?’');
  assert.equal(S75.partC.instruction, 'Tell the driver where Gandhi Hospital is. Then ask, ‘Is that clear?’');
  assert.equal(S75.partA.situation, undefined);
  assert.equal(S75.partA.faces.lost, undefined, 'no stern face before the learner answers');
  assert.equal(S76.task2.beforeModel, undefined);
  assert.match(S76.task1.instruction, /four joining words/);
  for (const [id, c] of Object.entries(CLIPS)) assert.doesNotMatch(c.text, /\bpractice (more|joining|asking|some)\b|let us practice/i, id);
  for (const s of STAGES) assert.match(s.time, /^About \d+ minutes$/);
});

test('second review (14 December 2026): wording', () => {
  assert.deepEqual(S72.scenes.A.answer.options, ['three', 'five', 'seven']);
  for (const sc of Object.values(S72.scenes)) for (const o of sc.answer.options) assert.ok(!/^[1-9]$/.test(o), `${o}: one to nine in words`);
  assert.equal(S73.calls.C.gaps[0].instruction, 'You missed the place after ‘just past’. Ask for only that part. Be polite.');
  assert.ok(S74.sentences[4].text.startsWith('The library is opposite the canteen.'));
  assert.equal(S75.card.lines[4].text, 'Check: ‘Is that clear?’');
  assert.equal(S76.task2.cards[0].ideas[0], 'I went to Room 2.');
  assert.ok(S76.task2.cards[0].modelTexts.every((t) => !t.includes('number')));
  assert.equal(S76.task2.cards[0].check('I went to Room 2, but it was the wrong room.').every((l) => l.ok), true);
  for (const [id, c] of Object.entries(CLIPS)) assert.ok(!/"/.test(c.text) && !/Room number/.test(c.text), id);
});

test('7.5 Parts B and C: a checklist with labels, and a tip for each empty line', () => {
  const lines = S75.partB.check('I want a phone charger. Is that clear?');
  assert.deepEqual(lines.map((l) => l.ok), [true, false, true]);
  assert.deepEqual(lines.map((l) => l.label), ['The key word: ‘phone charger’', 'Where it is: ‘behind’ or ‘in front of’', 'The check: ‘Is that clear?’']);
  assert.equal(lines[1].tip, 'Add where it is: ‘It is in front of the red box.’');
  const c = S75.partC.check('Gandhi Hospital, near the bus stand. Is that clear?');
  assert.ok(c.every((l) => l.ok));
});
