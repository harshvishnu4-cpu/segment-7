// How a spoken reply was said: the "clear" and "polite" lines, and the WAV writer.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clarityLine, mannerLine, deliveryLines } from '../../js/core/delivery.js';
import { encodeWav } from '../../js/core/wav.js';

const w = (word, accuracy, error = 'None') => ({ word, accuracy, error });

test('clear: every word above the line is "clear", and no number is shown', () => {
  const l = clarityLine([w('sorry', 91), w('please', 94), w('slowly', 72)]);
  assert.deepEqual(l, { ok: true, kind: 'clear', text: 'You said it clearly.' });
});

test('clear: unclear words are named once each, at most three', () => {
  assert.equal(clarityLine([w('speak', 88), w('slowly', 48, 'Mispronunciation')]).text, 'Not clear: ‘slowly’. Say it again, slowly.');
  const many = clarityLine([w('Past', 20), w('the', 30), w('past', 10), w('reception', 40), w('accounts', 50)]);
  assert.equal(many.ok, false);
  assert.equal(many.text, 'Not clear: ‘past’, ‘the’, ‘reception’. Say them again, slowly.');
  assert.ok(!/\d/.test(many.text), 'no score in the line');
});

test('clear: no line when the service gave no word values', () => {
  assert.equal(clarityLine([]), null);
  assert.equal(clarityLine(undefined), null);
  assert.equal(clarityLine([{ word: 'hello', accuracy: null, error: null }]), null);
});

test('polite: rude words are named, polite words are praised, a plain statement gets no line', () => {
  assert.deepEqual(mannerLine('Shut up and tell me the room number.'), { ok: false, kind: 'polite', text: '‘Shut up’ is not polite. Say it kindly.' });
  assert.equal(mannerLine('Tell me, you idiot!').ok, false);
  assert.equal(mannerLine('Where is the **** room?').text, 'That word is not polite. Say it kindly.');
  assert.deepEqual(mannerLine('Excuse me, could you tell me the way to Room 12?'), { ok: true, kind: 'polite', text: 'Your words were polite.' });
  assert.equal(mannerLine('Thanks!').ok, true);
  assert.equal(mannerLine('I went to Room number 2, but it was the wrong room.'), null);
});

test('polite: whole words only, and a rude word beats a polite one', () => {
  assert.equal(mannerLine('Hello, I am at the hotel.'), null, '"hell" inside hello/hotel is not rude');
  assert.equal(mannerLine("I don't care, please hurry.").ok, false);
});

test('both lines together, in a fixed order', () => {
  const lines = deliveryLines({ text: 'Sorry, could you please speak a bit slowly?', words: [w('sorry', 91), w('slowly', 48, 'Mispronunciation')] });
  assert.deepEqual(lines.map((l) => l.ok), [false, true]);
  assert.deepEqual(deliveryLines({ text: 'It is near the bus stand.', words: [] }), []);
});

test('polite line is not repeated when the turn already checks polite words; a rude word is always shown', () => {
  const own = [{ ok: true, text: 'You said ‘Sorry’.' }, { ok: true, text: 'You asked it as a question.' }];
  const said = (text) => deliveryLines({ text, words: [w('a', 95)] }, own).map((l) => l.text);
  assert.deepEqual(said('Sorry, could you please speak slowly?'), ['You said it clearly.']);
  assert.deepEqual(said('Shut up and speak slowly.'), ['You said it clearly.', '‘Shut up’ is not polite. Say it kindly.']);
  assert.deepEqual(deliveryLines({ text: 'Thank you, I am fine.', words: [w('a', 95)] }, [{ ok: true, text: 'You used ‘and’.' }]).map((l) => l.text), ['You said it clearly.', 'Your words were polite.']);
});

test('WAV writer: a valid 16 kHz mono 16-bit header and clipped samples', () => {
  const buf = encodeWav(new Float32Array([0, 1, -1, 2, -2, 0.5]), 16000);
  const v = new DataView(buf);
  const tag = (at) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  assert.equal(buf.byteLength, 44 + 12);
  assert.deepEqual([tag(0), tag(8), tag(12), tag(36)], ['RIFF', 'WAVE', 'fmt ', 'data']);
  assert.deepEqual([v.getUint32(4, true), v.getUint16(20, true), v.getUint16(22, true), v.getUint32(24, true), v.getUint32(28, true), v.getUint16(34, true), v.getUint32(40, true)], [48, 1, 1, 16000, 32000, 16, 12]);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((i) => v.getInt16(44 + i * 2, true)), [0, 32767, -32768, 32767, -32768, 16384]);
});
