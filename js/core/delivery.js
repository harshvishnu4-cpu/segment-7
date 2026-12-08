// How a spoken reply was said, in two lines for the learner: was it clear, and was it polite.
// Pure functions, no DOM. No number is ever shown: the speech service's values only decide
// which words are named as "not clear".
//  - clear:  from the speech service (one value per word). Only when the speech check is on.
//  - polite: from the words themselves. This reads words, not the tone of voice.
import { normalize, firstOf } from './checks.js';

/** A word below this (0-100, from the speech service) is named as not clear. A tunable default, not curriculum. */
export const CLARITY_MIN = 60;

const RUDE = ['shut up', 'stupid', 'idiot', 'fool', 'dumb', 'useless', 'nonsense', 'rubbish', 'damn', 'bloody',
  'get lost', 'go away', 'are you deaf', 'are you blind', 'are you mad', 'what is wrong with you', 'i do not care',
  'none of your business', 'mind your own business', 'hurry up'];
const POLITE = ['please', 'excuse me', 'sorry', 'thank you', 'could you', 'would you', 'can you', 'may i', 'could i', 'can i', 'kindly', 'pardon'];

/** words: [{ word, accuracy, error }] → a line, or null when the service gave no word values. */
export function clarityLine(words, min = CLARITY_MIN) {
  const rated = (words || []).filter((w) => w && w.word && (typeof w.accuracy === 'number' || w.error));
  if (!rated.length) return null;
  const unclear = [...new Set(rated.filter((w) => w.error === 'Mispronunciation' || (typeof w.accuracy === 'number' && w.accuracy < min)).map((w) => w.word.toLowerCase()))];
  if (!unclear.length) return { ok: true, kind: 'clear', text: 'You said it clearly.' };
  const named = unclear.slice(0, 3).map((w) => `‘${w}’`).join(', ');
  return { ok: false, kind: 'clear', text: `Not clear: ${named}. Say ${unclear.length === 1 ? 'it' : 'them'} again, slowly.` };
}

/** A line when the words are rude or polite; null when they are neither (a plain statement). */
export function mannerLine(text) {
  const n = normalize(text);
  if (/\*/.test(String(text ?? ''))) return { ok: false, kind: 'polite', text: 'That word is not polite. Say it kindly.' }; // the service hides swear words as ***
  const rude = firstOf(n, RUDE);
  if (rude) return { ok: false, kind: 'polite', text: `‘${rude[0].toUpperCase()}${rude.slice(1)}’ is not polite. Say it kindly.` };
  return firstOf(n, POLITE) ? { ok: true, kind: 'polite', text: 'Your words were polite.' } : null;
}

const ABOUT_POLITE = /sorry|please|excuse me|polite|thank/i;

/**
 * heard: { text, words } from the speech check → the lines to add under the turn's own checks.
 * `own`: the turn's own check lines. If one of them already speaks about polite words, the
 * "Your words were polite." line is left out, so that the learner does not read it twice.
 * A rude word is always pointed out.
 */
export function deliveryLines(heard, own = [], min = CLARITY_MIN) {
  const covered = own.some((l) => ABOUT_POLITE.test(l.text));
  return [clarityLine(heard?.words, min), mannerLine(heard?.text)].filter((l) => l && !(l.kind === 'polite' && l.ok && covered));
}
