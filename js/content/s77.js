// Stage 7.7 — Write It Joined.
import { normalize, has, hasAny, joiningWords } from '../core/checks.js';
import { joiningLine } from './s76.js';

/** ‘Send’ turns active only when ‘and’, ‘but’ or ‘because’ is in the sentence (whole words). */
export const sendEnabled = (text) => joiningWords(text).length > 0;

const startsWithCapital = (text) => /^\s*["“‘']?[A-Z]/.test(text);
// A question mark is a valid ending too (backend rule), although the checklist label is shorter.
const endsWithStop = (text) => /[.?]["”’']?\s*$/.test(text);

/** The three live checklist circles under the text box. */
export function liveChecklist(text) {
  return { joining: sendEnabled(text), capital: startsWithCapital(text), stop: endsWithStop(text) };
}

function punctuationLines(text) {
  const cap = startsWithCapital(text), stop = endsWithStop(text);
  if (cap && stop) {
    const end = /\?["”’']?\s*$/.test(text) ? 'a question mark' : 'a full stop';
    return [{ ok: true, part: 'punctuation', text: `Your sentence starts with a capital letter and ends with ${end}.` }];
  }
  const out = [];
  if (!cap) out.push({ ok: false, part: 'capital', text: 'Start with a capital letter.' });
  if (!stop) out.push({ ok: false, part: 'stop', text: 'End with a full stop.' });
  return out;
}

const replies = [
  {
    id: 'reply1', sana: 'Can you come to the market this evening?',
    ideas: ['I want to come.', 'I am busy until 5 P.M.'], expected: 'but',
    hasIdeas: (n) => hasAny(n, ['come', 'coming']) && has(n, 'busy'),
    model: 'I want to come, but I am busy until 5 P.M.',
    reason: '‘But’ fits: being busy is different from wanting to come.',
    sanaAnswer: 'Oh, okay!',
  },
  {
    id: 'reply2', sana: 'Okay! I am going. Do you need me to buy anything for you?',
    ideas: ['Yes, please buy a notebook.', 'Please buy a pen.'], expected: 'and',
    hasIdeas: (n) => hasAny(n, ['notebook', 'note book']) && has(n, 'pen'),
    model: 'Yes, please buy a notebook and a pen.',
    reason: '‘And’ fits: the pen is one more thing.',
    sanaAnswer: 'Sure!',
  },
  {
    id: 'reply3', sana: 'Why do you need them?',
    ideas: ['I need them.', 'I am a new student.'], expected: 'because',
    hasIdeas: (n) => hasAny(n, ['need', 'needs']) && has(n, 'new student'),
    model: 'I need them because I am a new student.',
    reason: '‘Because’ fits: being a new student is the reason.',
    sanaAnswer: 'Nice!',
  },
  {
    id: 'reply4', sana: 'Should I buy something for Meera too?',
    ideas: ['Meera has a pen.', 'She needs a notebook.'], expected: 'but',
    hasIdeas: (n) => has(n, 'pen') && hasAny(n, ['notebook', 'note book']),
    model: 'Meera has a pen, but she needs a notebook.',
    reason: '‘But’ fits: having a pen is different from needing a notebook.',
    sanaAnswer: 'Okay, I will buy one for her.',
  },
];
for (const r of replies) {
  /** Small differences are accepted: a missing comma, '5pm' for '5 P.M.', extra spaces. */
  r.check = (text) => {
    const n = normalize(text);
    const ideas = r.hasIdeas(n);
    return [
      joiningLine(text, r.expected, 'Join your two ideas with ‘and’, ‘but’ or ‘because’.'),
      { ok: ideas, part: 'ideas', text: ideas ? 'Both ideas are in your sentence.' : 'One idea is missing. Look at the idea cards again.' },
      ...punctuationLines(text),
    ];
  };
}

export const S77 = {
  id: '7.7',
  title: 'Write It Joined',
  contact: 'Sana',
  instruction: 'Join the two ideas into one sentence. Use ‘and’, ‘but’ or ‘because’, whichever fits.',
  checklist: { joining: 'joining word', capital: 'capital letter', stop: 'full stop' },
  sendDisabledText: 'Join your two ideas with ‘and’, ‘but’ or ‘because’.',
  oneGoodWay: 'One good way to write it:',
  hereIsOne: 'Here is one good way to write it:',
  canBeDifferent: 'Your reply can be different. Check that it has a joining word that fits and both ideas.',
  replies,
  end: {
    image: 'scene.room12-end', alt: 'Ananya and Meera at the Room 12 door. Inside, a queue and a desk with forms.',
    text: 'Ananya and Meera found Room 12. Next, they have to submit their forms.',
    next: 'Next: Filling the Form',
  },
};
