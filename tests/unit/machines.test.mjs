// State transitions: hint rule, speaking turns, joining-word search, typed replies, countdown.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newHint, hintStep, newSpeak, speakStep, canRetry, newFind, findStep, newReply, replyStep,
  newCountdown, countdownRemaining, countdownTick, formatClock } from '../../js/core/machines.js';
import { Clock, Countdown } from '../../js/core/clock.js';
import { sanaTokens, S76 } from '../../js/content/s76.js';
import { S74, sentenceTokens } from '../../js/content/s74.js';
import { STAGES } from '../../js/config.js';

test('hint rule: no hint first, hint after first wrong, answer after second wrong', () => {
  let s = newHint(), o;
  ({ state: s, outcome: o } = hintStep(s, false)); assert.equal(o, 'hint'); assert.equal(s.done, false);
  ({ state: s, outcome: o } = hintStep(s, false)); assert.equal(o, 'reveal'); assert.equal(s.done, true);
  ({ outcome: o } = hintStep(s, true)); assert.equal(o, 'ignored');
  ({ state: s, outcome: o } = hintStep(newHint(), true)); assert.equal(o, 'right'); assert.equal(s.done, true);
  ({ state: s } = hintStep(newHint(), false)); ({ outcome: o } = hintStep(s, true)); assert.equal(o, 'right');
});

test('speaking turn: one Try again, then only Continue', () => {
  let s = newSpeak();
  s = speakStep(s, { type: 'open' }); assert.equal(s.phase, 'listening');
  s = speakStep(s, { type: 'heard' }); assert.equal(s.phase, 'feedback'); assert.equal(canRetry(s), true);
  s = speakStep(s, { type: 'retry' }); assert.equal(s.phase, 'ready');
  s = speakStep(speakStep(s, { type: 'open' }), { type: 'heard' });
  assert.equal(canRetry(s), false);
  assert.equal(speakStep(s, { type: 'retry' }).phase, 'feedback'); // ignored: never a second retry
  s = speakStep(s, { type: 'continue' }); assert.equal(s.phase, 'done'); assert.equal(s.outcome, 'spoken');
});

test('speaking turn: silence retry is separate from Try again; second silence plays the model', () => {
  let s = speakStep(newSpeak(), { type: 'open' });
  s = speakStep(s, { type: 'silent' });
  assert.equal(s.phase, 'ready'); assert.equal(s.silences, 1); assert.equal(s.retriesLeft, 1);
  s = speakStep(speakStep(s, { type: 'open' }), { type: 'heard' });
  assert.equal(canRetry(s), true, 'a silence must not use up Try again');
  s = speakStep(newSpeak(), { type: 'open' });
  s = speakStep(s, { type: 'silent' });
  s = speakStep(speakStep(s, { type: 'open' }), { type: 'silent' });
  assert.equal(s.phase, 'model');
  s = speakStep(s, { type: 'continue' });
  assert.equal(s.phase, 'done'); assert.equal(s.outcome, 'silent'); // never trapped
});

test('speaking turn: pause while listening is not an attempt; skip always ends', () => {
  let s = speakStep(newSpeak(), { type: 'open' });
  s = speakStep(s, { type: 'aborted' });
  assert.deepEqual([s.phase, s.attempts, s.silences], ['ready', 0, 0]);
  assert.equal(speakStep(s, { type: 'skip' }).outcome, 'skipped');
  assert.equal(speakStep(newSpeak({ retries: 0 }), { type: 'open' }).retriesLeft, 0);
});

test('7.6: four joining-word occurrences, tagged independently', () => {
  const t = sanaTokens().filter((x) => x.join);
  assert.deepEqual(t.map((x) => x.join), ['but', 'and', 'because', 'and']);
  assert.deepEqual(t.map((x) => x.tag), ['different', 'add', 'reason', 'add']);
  assert.equal(new Set(t.map((x) => x.i)).size, 4);
  assert.deepEqual(t.map((x) => x.sentence), [1, 2, 3, 4]);
  assert.equal(S76.task1.tagReveal('because'), 'It is ‘reason’. Reason: why did she take an auto? Because she did not want to be late.');
});

test('7.6 find: all found / hint then reveal', () => {
  const targets = [3, 9, 14, 20];
  let r = findStep(newFind(), [3, 9, 14, 20, 5], targets);
  assert.equal(r.outcome, 'all'); assert.deepEqual(r.extra, [5]);
  r = findStep(newFind(), [3, 9], targets);
  assert.equal(r.outcome, 'hint'); assert.deepEqual(r.missing, [14, 20]);
  r = findStep(r.state, [3, 9, 14], targets);
  assert.equal(r.outcome, 'reveal'); assert.deepEqual(r.missing, [20]); assert.equal(r.state.done, true);
});

test('7.7 reply: pass / revise once / then model', () => {
  let r = replyStep(newReply(), true); assert.equal(r.outcome, 'pass');
  r = replyStep(newReply(), false); assert.equal(r.outcome, 'revise'); assert.equal(r.state.done, false);
  let r2 = replyStep(r.state, false); assert.equal(r2.outcome, 'model'); assert.equal(r2.state.done, true);
  r2 = replyStep(r.state, true); assert.equal(r2.outcome, 'pass');
});

test('7.4: five sentences, clue words marked, ten word cards', () => {
  assert.equal(S74.sentences.length, 5);
  assert.equal(S74.cards.list.length, 10);
  const t = sentenceTokens(S74.sentences[0]);
  assert.deepEqual(t.filter((x) => x.clue).map((x) => x.text), ['Walk', 'down', 'door']);
  assert.deepEqual(t.filter((x) => x.bold).map((x) => x.text), ['corridor.']);
  assert.deepEqual(sentenceTokens(S74.sentences[3]).filter((x) => x.bold).map((x) => x.text), ['Accounts', 'Office.']);
  for (const s of S74.sentences) assert.ok(sentenceTokens(s).some((x) => x.clue), s.id);
});

test('countdown: pure description and pausable clock', () => {
  const c = newCountdown(10, 1000);
  assert.equal(countdownRemaining(c, 4000), 7000);
  assert.equal(countdownTick(c, 10999).justExpired, false);
  const t = countdownTick(c, 11000);
  assert.equal(t.justExpired, true);
  assert.equal(countdownTick(t.c, 12000).justExpired, false, 'expires once');
  assert.equal(formatClock(540000), '9:00'); assert.equal(formatClock(61000), '1:01'); assert.equal(formatClock(0), '0:00');

  let now = 0;
  const clock = new Clock(() => now);
  let expired = 0;
  const cd = new Countdown(clock, 5, { onExpire: () => expired++ });
  cd.start();
  now = 2000; cd.poll(); assert.equal(cd.remainingMs(), 3000);
  clock.pause(); now = 60000; cd.poll();
  assert.equal(cd.remainingMs(), 3000, 'pause freezes the countdown'); assert.equal(expired, 0);
  clock.resume(); now = 62999; cd.poll(); assert.equal(expired, 0);
  now = 63000; cd.poll(); assert.equal(expired, 1);
  now = 70000; cd.poll(); assert.equal(expired, 1);
  cd.restart(8); assert.equal(cd.remainingMs(), 8000, 'a usable timer restarts after a lapse');
  cd.stop();
});

test('stage limits: 9, 11, 11 explicit; 9, 8, 9 configurable defaults; 10 for 7.7', () => {
  assert.deepEqual(STAGES.map((s) => s.limitSec / 60), [9, 11, 11, 9, 8, 9, 10]);
  assert.deepEqual(STAGES.map((s) => s.screens), [5, 5, 6, 7, 4, 6, 5]);
  assert.deepEqual(STAGES.map((s) => s.practice), [false, true, true, true, true, true, true]);
});
