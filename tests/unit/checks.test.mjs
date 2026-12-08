// Text checks: every model line and every worked example in the specification.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalize, has, startsWithAny, stripFillers, relationsTo, checkRelation, joiningWords, QUESTION_OPENERS } from '../../js/core/checks.js';
import { S71, nameAndMore } from '../../js/content/s71.js';
import { S72 } from '../../js/content/s72.js';
import { S73 } from '../../js/content/s73.js';
import { S75, checkB, checkC } from '../../js/content/s75.js';
import { S76 } from '../../js/content/s76.js';
import { S77, sendEnabled, liveChecklist } from '../../js/content/s77.js';

const marks = (lines) => lines.map((l) => (l.ok ? '✓' : '✗')).join('');
const allPass = (check, texts, label) => {
  for (const t of texts) assert.equal(marks(check(t)).includes('✗'), false, `${label}: model should pass every check: "${t}" -> ${JSON.stringify(check(t))}`);
};

test('normalize: case, punctuation, whitespace, numbers, times, hyphens', () => {
  assert.equal(normalize('  Room   12! '), 'room twelve');
  assert.equal(normalize('Room twelve'), 'room twelve');
  assert.equal(normalize('10:30'), 'ten thirty');
  assert.equal(normalize('ten-thirty'), 'ten thirty');
  assert.equal(normalize('Ten thirty.'), 'ten thirty');
  assert.equal(normalize('1030'), 'ten thirty');
  assert.equal(normalize('Type-C'), normalize('type c'));
  assert.equal(normalize('5pm'), normalize('5 P.M.'));
  assert.equal(normalize('bus 21'), 'bus twenty one');
  assert.equal(normalize('twenty-one'), 'twenty one');
  assert.equal(normalize("I didn't know"), 'i did not know');
  assert.equal(normalize('just passed the temple'), 'just past the temple');
});

test('whole-word matching, not substrings', () => {
  assert.equal(has(normalize('I like sand and bands'), 'and'), true);
  assert.deepEqual(joiningWords('The band played on the sand.'), []);
  assert.equal(has(normalize('He is slower'), 'slow'), false);
  assert.equal(has(normalize('a pencil'), 'pen'), false);
  assert.equal(sendEnabled('I have a husband'), false);
  assert.equal(sendEnabled('Notebook AND pen'), true);
});

test('leading politeness fillers are stripped before question-start checks', () => {
  assert.equal(stripFillers(normalize('Sorry, excuse me, please could you help')), 'could you help');
  assert.equal(startsWithAny('Excuse me, can you say it slowly, please?', QUESTION_OPENERS), true);
  assert.equal(startsWithAny('Sorry, what time? Could you please repeat that?', QUESTION_OPENERS), true);
  assert.equal(startsWithAny('Please speak slowly.', QUESTION_OPENERS), false);
});

test('place words attach to the right object and contradictions are flagged', () => {
  const n = normalize('It is on the shelf behind the counter, just in front of the red box.');
  assert.deepEqual(relationsTo(n, ['counter']).map((r) => r.rel), ['behind']);
  assert.deepEqual(relationsTo(n, ['red box', 'box']).map((r) => r.said), ['just in front of']);
  assert.equal(checkRelation(normalize('next to the Reception, just past Accounts'), ['reception'], ['past']).status, 'wrong');
  assert.equal(checkRelation(normalize('past the Reception'), ['accounts'], ['next to']).status, 'missing');
});

// ---------- 7.1 ----------
test('7.1 models pass every check at their stop', () => {
  for (const stop of S71.stops) allPass(stop.check, stop.modelTexts, stop.id);
  const run = S71.run2.turns;
  allPass(run[0].check, ['Excuse me, how do I get to Room 12?', 'Sorry, where is Room 12?'], 'turn1');
  allPass(run[1].check, ['Sorry, could you please speak a bit slowly?'], 'turn2');
  allPass(run[2].check, ['Just past the Reception, next to Accounts. Thank you!'], 'turn3');
  allPass(run[3].check, ['I am Ananya. This is my first day too!', 'My name is Ravi and I am from Pune.'], 'turn4');
});

test('7.1 worked examples give the specified feedback', () => {
  const [s1, s2, s3] = S71.stops;
  let r = s1.check('Where is Room 12?');
  assert.equal(marks(r), '✗✓✓');
  assert.equal(r[0].text, 'This could be better: start with ‘Excuse me’, because she is a stranger, and ‘Excuse me’ politely asks for her attention.');
  assert.equal(s1.check('Excuse me, Room 12?')[1].text, 'This could be better: ask ‘Where is …?’ or ‘How do I get to …?’, because she needs to know that you want the way.');
  assert.equal(s1.check('Excuse me, where is the room?')[2].text, 'This could be better: say ‘Room 12’, because she needs to know where you want to go.');

  r = s2.check('Please speak slowly.');
  assert.equal(marks(r), '✓✓✗');
  assert.equal(r[1].text, 'You said ‘please’.');
  assert.match(r[2].text, /^This could be better: ask it as a question, ‘Could you please …\?’/);
  assert.equal(s2.check('Could you say it again?')[0].ok, false);
  assert.equal(s2.check('Could you speak slowly?')[1].text, 'This could be better: add ‘Sorry’ or ‘please’, because it sounds polite to a stranger.');

  r = s3.check('Past the Reception. Thank you.');
  assert.equal(marks(r), '✓✗✓');
  assert.match(r[1].text, /also say ‘next to Accounts’/);
  r = s3.check('Just past the Reception, in front of Accounts. Thank you.');
  assert.equal(r[1].text, 'Meera said ‘next to Accounts’. Use her place word, because it tells you where the room is.');
  assert.equal(s3.check('Past the Reception, next to Accounts.')[2].text, 'This could be better: say ‘Thank you’, because she helped you.');
  // relations on the wrong objects
  assert.equal(marks(s3.check('Next to the Reception, just past Accounts. Thank you.')), '✗✗✓');
});

test('7.1 turn 4: name and one more thing', () => {
  const t4 = S71.run2.turns[3].check;
  const r = t4('I am Ravi.');
  assert.equal(marks(r), '✓✗');
  assert.equal(r[0].text, 'You said your name.');
  assert.match(r[1].text, /add one more thing, like ‘This is my first day too’/);
  assert.deepEqual(nameAndMore('I am new here.'), { hasName: false, more: true });
  assert.deepEqual(nameAndMore("I'm Ravi. This is my first day too."), { hasName: true, more: true });
});

// ---------- 7.2 ----------
test('7.2 models pass; example "Slowly, please." fails only the question check', () => {
  for (const [k, sc] of Object.entries(S72.scenes)) allPass(sc.check, sc.modelTexts, 'scene ' + k);
  const r = S72.scenes.A.check('Slowly, please.');
  assert.equal(marks(r), '✓✓✗');
  assert.match(r[2].text, /‘Slowly’ alone sounds like an order\.$/);
  assert.equal(S72.scenes.A.check('Sorry, could you speak slowly?')[1].text, 'You said ‘Sorry’.');
  assert.equal(marks(S72.scenes.C.check('Sorry, could you repeat that?')), '✗✗✓');
  // Scene D accepts any one of the three ways
  for (const t of ['Sorry, could you speak slowly?', 'Excuse me, could you repeat that?', 'Sorry, which platform?']) {
    assert.equal(marks(S72.scenes.D.check(t)), '✓✓✓', t);
  }
});

test('7.2 answer cards: correct option and per-option hints exist', () => {
  for (const sc of Object.values(S72.scenes)) {
    const a = sc.answer;
    assert.ok(a.options.includes(a.correct));
    for (const o of a.options.filter((x) => x !== a.correct)) assert.ok(a.hint[o], `hint for ${o}`);
  }
  assert.equal(S72.scenes.B.answer.hint[12], 'Not 12. The numbers are swapped. Listen again.');
  assert.equal(S72.scenes.D.answer.hint[4], 'Four-forty is the time. Which platform?');
});

test('7.2 lapse restarts that scene only', () => {
  assert.deepEqual(S72.lapseTarget(2), { screen: 1 });
  assert.deepEqual(S72.lapseTarget(4, 'C'), { screen: 4, sub: 'C' });
  assert.deepEqual(S72.lapseTarget(3), { screen: 3 });
});

// ---------- 7.3 ----------
test('7.3 models pass every gap', () => {
  for (const [k, call] of Object.entries(S73.calls)) call.gaps.forEach((g, i) => allPass(g.check, g.modelTexts, `call ${k} gap ${i + 1}`));
});

test('7.3 worked examples', () => {
  const { A, B, C } = S73.calls;
  let r = A.gaps[0].check('Sorry, what time?');
  assert.equal(marks(r), '✓✗✓');
  assert.equal(r[1].text, 'This could be better: add ‘Could you please repeat that?’, because it tells her clearly to say the time again.');
  r = A.gaps[1].check('Ten-thirty. Thank you.');
  assert.equal(marks(r), '✗✓✓');
  assert.match(r[0].text, /say the day too, ‘Thursday’/);
  assert.equal(A.gaps[1].check('Thursday at 10:30, thank you')[1].ok, true);
  assert.equal(A.gaps[1].check('Thursday at half past ten. Thanks.')[1].ok, true);
  assert.equal(A.gaps[1].check('Thursday at ten thirteen. Thank you.')[1].text, 'She said ‘ten-thirty’, half past ten. Say the time she said, because the time must be exact.');

  assert.match(B.gaps[0].check('Sorry, speak slowly please.')[2].text, /sounds like an order to your supervisor\.$/);
  r = B.gaps[1].check('The boxes in front of the counter, the bags in front of the door.');
  assert.equal(r[0].text, 'You said ‘in front of the counter’. He said ‘behind the counter’. This could be better: use his place word, because the place word tells you exactly where to put them.');
  assert.equal(r[1].ok, true);
  r = B.gaps[1].check('The boxes behind the counter.');
  assert.equal(r[1].text, 'This could be better: say where the bags go too, because he gave you two jobs.');
  assert.equal(marks(B.gaps[1].check('Boxes in front of the door and bags behind the counter')), '✗✗');

  r = C.gaps[0].check('Sorry, could you please repeat that?');
  assert.equal(marks(r), '✗✓');
  assert.match(r[0].text, /ask only for the part you missed, ‘Past what\?’/);
  r = C.gaps[1].check('Just past the temple, next to the bank. Thank you.');
  assert.equal(r[1].text, 'She said ‘across from the bank’. You said ‘next to the bank’. Use her place word, because it shows exactly where the shop is.');
  assert.match(C.gaps[1].check('Just past the temple. Thank you.')[1].text, /say both parts, the temple and the bank/);
});

// ---------- 7.5 ----------
test('7.5 models pass; map relations and contradictions', () => {
  allPass(checkB, S75.partB.modelTexts, 'part B');
  allPass(checkC, S75.partC.modelTexts, 'part C');
  let r = checkB('I want a charger.');
  assert.equal(marks(r), '✗✗✗');
  assert.equal(r[1].text, 'Add where it is: ‘It is behind the counter.’ A place word helps her find it.');
  r = checkB('The phone charger in front of the counter. Is that clear?');
  assert.equal(r[1].text, 'The charger is not in front of the counter. Look at the picture: it is behind the counter, in front of the red box.');
  assert.equal(marks(checkB('Type-C charger behind the counter and behind the red box. Is that clear?')), '✓✗✓');
  r = checkC('Gandhi Hospital, behind the bus stand.');
  assert.equal(r[1].text, 'The hospital is not behind the bus stand. Look at the map: it is near the bus stand, across from the petrol pump.');
  assert.equal(r[2].text, 'End with a check: ‘Is that clear?’');
  assert.equal(marks(checkC('Gandhi Hospital, opposite the petrol pump. Is that clear?')), '✓✓✓');
});

test('7.5 Part A cards differ only in the place word; (b) is right', () => {
  const a = S75.partA;
  assert.equal(a.options.find((o) => o.key === a.correct).place, 'just past');
  assert.equal(a.options[0].text, 'The vegetable market. My house is across from the temple. Blue gate. Is that clear?');
  assert.equal(new Set(a.options.map((o) => o.text.replace(o.place, ''))).size, 1);
  assert.equal(a.hint('behind'), 'Look at the map. Your house is not behind the temple. Which place word shows where it is?');
});

// ---------- 7.6 ----------
test('7.6 Task 2: models pass, wrong joining word and missing idea are explained', () => {
  for (const c of S76.task2.cards) allPass(c.check, c.modelTexts, c.id);
  const [c1, c2, c3] = S76.task2.cards;
  assert.equal(c1.check('I went to Room number 2, but it was the wrong room.')[0].text, 'You used ‘but’. It fits, because the second idea is different.');
  assert.equal(c1.check('I went to Room number 2, and it was the wrong room.')[0].text, '‘and’ does not fit here. Is the second idea one more thing, a different idea, or a reason?');
  assert.equal(c1.check('I went to Room number 2. It was the wrong room.')[0].text, 'Join the two ideas with ‘and’, ‘but’ or ‘because’.');
  assert.equal(c2.check('I asked Meera because I was lost.')[1].text, 'One idea is missing. Say both: ‘I asked a girl named Meera the way’ and ‘I did not know where Room 12 was’.');
  assert.equal(c2.check("I asked Meera because I couldn't find Room 12")[1].ok, true);
  assert.equal(c3.check('Meera is new and I am also new')[0].text, 'You used ‘and’. It fits, because it adds one more thing.');
});

// ---------- 7.7 ----------
test('7.7 models pass all checks; Send gating and live checklist', () => {
  for (const r of S77.replies) {
    assert.equal(sendEnabled(r.model), true);
    assert.equal(marks(r.check(r.model)).includes('✗'), false, r.model);
    for (const idea of r.ideas) assert.equal(sendEnabled(idea), false, `idea card alone must not enable Send: ${idea}`);
  }
  assert.deepEqual(liveChecklist('i want to come but'), { joining: true, capital: false, stop: false });
  assert.deepEqual(liveChecklist('I want to come.'), { joining: false, capital: true, stop: true });
});

test('7.7 small differences accepted; each ✗ has its reason', () => {
  const [r1, r2, r3] = S77.replies;
  assert.equal(marks(r1.check('I want to come but   I am busy until 5pm.')), '✓✓✓');
  assert.equal(marks(r1.check('Can I come but I am busy until 5 P.M?')), '✓✓✓'); // a question mark is a valid ending
  let r = r1.check('i want to come and I am busy until 5 P.M');
  assert.deepEqual(r.map((l) => l.text), [
    '‘and’ does not fit here. Is the second idea one more thing, a different idea, or a reason?',
    'Both ideas are in your sentence.',
    'Start with a capital letter.',
    'End with a full stop.',
  ]);
  assert.equal(r2.check('Yes, please buy a notebook and a pencil.')[1].text, 'One idea is missing. Look at the idea cards again.');
  assert.equal(r3.check('I need them because I am a new student.')[0].text, 'You used ‘because’. It fits, because it gives the reason.');
});
