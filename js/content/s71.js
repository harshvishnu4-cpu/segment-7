// Stage 7.1 — Meet Meera. Copy, accepted words and feedback from the specification.
import { normalize, tokens, has, hasAny, startsWithAny, checkRelation, politeLine, line, QUESTION_OPENERS, THANKS } from '../core/checks.js';

const WAY = ['where', 'how do i get', 'how can i get', 'how to get', 'how do i go', 'how can i go', 'how to go',
  'how do i reach', 'how can i reach', 'how to reach', 'way'];
const RECEPTION = ['reception desk', 'reception', 'receptions'];
const ACCOUNTS = ['accounts office', 'account office', 'accounts', 'account'];

// ----- single key points (each returns {ok, text}) -----
export const K = {
  politeStart: (n) => line(hasAny(n, ['excuse me', 'sorry']),
    'You started politely (Excuse me / Sorry).',
    'This could be better: start with ‘Excuse me’, because she is a stranger, and ‘Excuse me’ politely asks for her attention.'),
  way: (n) => line(hasAny(n, WAY),
    'You asked the way.',
    'This could be better: ask ‘Where is …?’ or ‘How do I get to …?’, because she needs to know that you want the way.'),
  room12: (n) => line(has(n, 'twelve'),
    'You said the place: Room 12.',
    'This could be better: say ‘Room 12’, because she needs to know where you want to go.'),
  slowly: (n) => line(hasAny(n, ['slowly', 'slow', 'slower']),
    'You asked her to speak slowly.',
    'This could be better: say ‘slowly’, because then she knows what to change.'),
  sorryPlease: (n) => politeLine(n, ['sorry', 'please'],
    'This could be better: add ‘Sorry’ or ‘please’, because it sounds polite to a stranger.'),
  question: (n, raw) => line(startsWithAny(raw, QUESTION_OPENERS),
    'You asked it as a question (Could you …?).',
    'This could be better: ask it as a question, ‘Could you please …?’, because a question sounds kind. ‘Speak slowly’ alone sounds like an order.'),
  pastReception: (n) => {
    const r = checkRelation(n, RECEPTION, ['past']);
    if (r.status === 'ok') return { ok: true, text: 'You said ‘just past the Reception’.' };
    if (r.status === 'wrong') return { ok: false, text: 'Meera said ‘just past the Reception’. Use her place word, because it tells you where the room is.' };
    return { ok: false, text: 'This could be better: also say ‘just past the Reception’, because the whole place shows Meera what you heard. If it is wrong, she can correct you.' };
  },
  nextToAccounts: (n) => {
    const r = checkRelation(n, ACCOUNTS, ['next to']);
    if (r.status === 'ok') return { ok: true, text: 'You said ‘next to Accounts’.' };
    if (r.status === 'wrong') return { ok: false, text: 'Meera said ‘next to Accounts’. Use her place word, because it tells you where the room is.' };
    return { ok: false, text: 'This could be better: also say ‘next to Accounts’, because the whole place shows Meera what you heard. If it is wrong, she can correct you.' };
  },
  thanks: (n) => line(hasAny(n, THANKS),
    'You said ‘Thank you’.',
    'This could be better: say ‘Thank you’, because she helped you.'),
};

// ----- turn 4: name + one more thing -----
const NOT_NAMES = new Set(['a', 'an', 'the', 'new', 'also', 'here', 'from', 'in', 'at', 'on', 'happy', 'fine', 'good', 'glad',
  'so', 'very', 'too', 'going', 'studying', 'student', 'not', 'sorry', 'late', 'lost', 'looking', 'just', 'still', 'really',
  'your', 'my', 'is', 'am', 'to', 'for', 'and', 'but', 'because']);

/** Finds a name ("I am Ravi" / "My name is Ravi") and whether anything else was said. */
export function nameAndMore(raw) {
  const t = tokens(normalize(raw));
  let start = -1, len = 0;
  for (let i = 0; i < t.length && start < 0; i++) {
    if (t[i] === 'my' && t[i + 1] === 'name' && t[i + 2] === 'is' && t[i + 3] && !NOT_NAMES.has(t[i + 3])) { start = i; len = 4; }
  }
  for (let i = 0; i < t.length && start < 0; i++) {
    const intro = (t[i] === 'i' && t[i + 1] === 'am') || (t[i] === 'this' && t[i + 1] === 'is');
    if (intro && t[i + 2] && !NOT_NAMES.has(t[i + 2])) { start = i; len = 3; }
    else if (t[i] === 'myself' && t[i + 1] && !NOT_NAMES.has(t[i + 1])) { start = i; len = 2; }
  }
  const rest = t.filter((w, i) => (start < 0 || i < start || i >= start + len) && !['hi', 'hello', 'hey'].includes(w));
  return { hasName: start >= 0, more: rest.length >= 3 };
}
K.name = (n, raw) => line(nameAndMore(raw).hasName,
  'You said your name.',
  'This could be better: say your name, ‘I am …’ or ‘My name is …’, because she told you her name.');
K.oneMore = (n, raw) => line(nameAndMore(raw).more,
  'You added one more thing about you.',
  'This could be better: add one more thing, like ‘This is my first day too’, because it helps her know you.');

const run = (fns) => (raw) => { const n = normalize(raw); return fns.map((f) => f(n, raw)); };

export const S71 = {
  id: '7.1',
  title: 'Meet Meera',
  allOkText: 'Well done. You said all the key parts.',
  underModel: 'Your words can be different. Keep the key parts.',
  silent1: 'I did not hear you. Tap the mic and try again.',
  silent2: 'That is fine. Listen to two good ways to say it.',
  // Run 1: three coached stops (Screens 1-3)
  stops: [
    {
      id: 'stop1',
      instruction: 'Ask her the way to Room 12. Use your own words. Be polite.',
      check: run([K.politeStart, K.way, K.room12]),
      models: ['s71.ananya.1', 's71.alt.1'],
      modelTexts: ['Excuse me, how do I get to Room 12?', 'Sorry, where is Room 12?'],
    },
    {
      id: 'stop2',
      instruction: 'Meera spoke too fast. Ask her to speak slowly. Use your own words. Be polite.',
      check: run([K.slowly, K.sorryPlease, K.question]),
      models: ['s71.ananya.2', 's71.alt.2'],
      modelTexts: ['Sorry, could you please speak a bit slowly?', 'Excuse me, can you say it slowly, please?'],
    },
    {
      id: 'stop3',
      instruction: 'Say the place back to Meera, to confirm it. Use her words. Then say thank you.',
      check: run([K.pastReception, K.nextToAccounts, K.thanks]),
      models: ['s71.ananya.3', 's71.alt.3'],
      modelTexts: ['Just past the Reception, next to Accounts. Thank you!', 'So, Room 12 is just past the Reception, next to Accounts. Thank you.'],
    },
  ],
  // Screen 4: teaching card
  card: {
    title: 'Asking a stranger: 3 steps',
    steps: [
      { icon: 'word.excuse-me', iconAlt: 'A raised hand', head: 'Ask politely.', quote: 'Excuse me, how do I get to Room 12?' },
      { icon: 'word.slowly', iconAlt: 'A tortoise', head: 'Too fast? Ask again.', quote: 'Sorry, could you please speak a bit slowly?' },
      { icon: 'ui.tick-bubble', iconAlt: 'A tick in a speech bubble', head: 'Repeat it to confirm.', quote: 'Just past the Reception, next to Accounts. Thank you.' },
    ],
    then: { head: 'Then say your name.', quote: 'I am Ananya. This is my first day too.' },
  },
  // Screen 5: Run 2, four uncoached turns, checks deferred to the results panel (2 checks each)
  run2: {
    title: 'Now you are Ananya',
    resultsIntro: 'Listen to your run. Did you ask, ask again, say the place back and give your name?',
    turns: [
      { id: 'turn1', instruction: 'Ask the way to Room 12.', check: run([K.politeStart, K.room12]), model: 's71.ananya.1' },
      { id: 'turn2', instruction: 'Ask her to speak slowly.', check: run([K.slowly, K.sorryPlease]), model: 's71.ananya.2' },
      { id: 'turn3', instruction: 'Say the place back, to confirm it.', check: run([K.pastReception, K.nextToAccounts]), model: 's71.ananya.3' },
      { id: 'turn4', instruction: 'Tell her your name and one more thing about you.', check: run([K.name, K.oneMore]), model: 's71.ananya.4' },
    ],
  },
  // Development storyboard that stands in for the missing ~60 s video. `ananya` marks her lines.
  storyboard: [
    { id: 'open', image: 'story.ananya-leaves-room2', hold: 2.6, caption: 'Ananya steps out of Room 2 and looks both ways.' },
    { id: 'approach', image: 'story.meera-walks-up', hold: 2.4, caption: 'A girl with a notebook walks towards her.' },
    { id: 'a1', image: 'story.ananya-waves', clip: 's71.ananya.1', ananya: 0 },
    { id: 'm-fast', image: 'story.meera-walks-up', clip: 's71.meera.fast', speaker: 'Meera', note: 'fast' },
    { id: 'a2', image: 'story.ananya-waves', clip: 's71.ananya.2', ananya: 1 },
    { id: 'm-slow', image: 'story.meera-walks-up', clip: 's71.meera.slow', speaker: 'Meera', note: 'slowly, pointing' },
    { id: 'a3', image: 'story.ananya-waves', clip: 's71.ananya.3', ananya: 2 },
    { id: 'm-right', image: 'story.meera-walks-up', clip: 's71.meera.right', speaker: 'Meera' },
    { id: 'a4', image: 'story.ananya-waves', clip: 's71.ananya.4', ananya: 3 },
    { id: 'm-come', image: 'story.walk-together', clip: 's71.meera.come', speaker: 'Meera' },
    { id: 'walk', image: 'story.walk-together', hold: 2.2, caption: 'They walk to Room 12 together.' },
  ],
};
