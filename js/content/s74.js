// Stage 7.4 — Words Around the Word.

// Options are listed in the order they are shown (A, B, C). The right answer is in a different
// place in each sentence, and the wrong options are about as long as the right one (review of
// 10 December 2026, which also gave the wrong options' wording).
const opts = (a, b, c) => [{ key: 'a', text: a }, { key: 'b', text: b }, { key: 'c', text: c }];
const prompt = (word) => `Find the clue words. What does ‘${word}’ mean?`;

export const S74 = {
  id: '7.4',
  title: 'Words Around the Word',
  sentences: [
    {
      id: 'corridor', clip: 's74.sent.1',
      text: 'Walk down the corridor. Room 12 is the third door on the left.',
      word: 'corridor', clues: ['Walk down', 'door'],
      prompt: prompt('corridor'),
      options: opts('It is a big garden outside the building.', 'It is a long passage inside a building.', 'It is a staircase going to the next floor.'),
      correct: 'b',
      right: 'Yes. ‘Walk down’ and ‘door’ are the clues.',
      hint: 'Look at the glowing words: ‘walk down’, ‘door’.',
      reveal: 'It is B: a long passage inside a building.',
    },
    {
      id: 'queue', clip: 's74.sent.2',
      text: 'There is a long queue at the bank. Please wait for your turn.',
      word: 'queue', clues: ['wait for your turn'],
      prompt: prompt('queue'),
      options: opts('It is a form you fill in at the bank.', 'It is a door that is closed for a while.', 'It is a line of people who are waiting.'),
      correct: 'c',
      right: 'Yes. ‘Wait for your turn’ is the clue.',
      hint: 'Look at the glowing words: ‘wait for your turn’.',
      reveal: 'It is C: a line of people who are waiting.',
    },
    {
      id: 'landmark', clip: 's74.sent.3',
      text: 'The temple is a good landmark. Everyone in the area knows it.',
      word: 'landmark', clues: ['Everyone in the area knows it'],
      prompt: prompt('landmark'),
      options: opts('It is a place that helps you find your way.', 'It is a map that shows the roads in an area.', 'It is a bus stop where people wait for a bus.'),
      correct: 'a',
      right: 'Yes. Everyone knows it, so it helps you find your way.',
      hint: 'Look at the glowing words: ‘everyone in the area knows it’.',
      reveal: 'It is A: a place that helps you find your way.',
    },
    {
      id: 'accounts', clip: 's74.sent.4',
      text: 'Room 12 is next to the Accounts Office. You pay your fees there.',
      word: 'Accounts Office', clues: ['pay your fees'],
      prompt: prompt('Accounts Office'),
      options: opts('It is the room where students have classes.', 'It is the room where you borrow books.', 'It is the office where you pay money.'),
      correct: 'c',
      right: 'Yes. ‘You pay your fees there’ is the clue.',
      hint: 'Look at the glowing words: ‘pay your fees’.',
      reveal: 'It is C: the office where you pay money.',
    },
    {
      id: 'canteen', clip: 's74.sent.5',
      text: 'The Library is opposite the canteen. Students buy tea and food there.',
      word: 'canteen', clues: ['buy tea and food'],
      prompt: prompt('canteen'),
      options: opts('It is a room where students write exams.', 'It is a place where you buy food.', 'It is a place where people park their cars.'),
      correct: 'b',
      right: 'Yes. ‘Buy tea and food’ is the clue.',
      hint: 'Look at the glowing words: ‘buy tea and food’.',
      reveal: 'It is B: a place where you buy food.',
    },
  ],
  teach: {
    title: 'Use the words around the word.',
    steps: ['Do not stop.', 'Look at the words around the new word.', 'Guess the meaning, and check that it makes sense.'],
    image: 'story.ananya-leaves-room2', imageAlt: 'A long passage inside a building, with doors along one wall. A girl walks out of a room.',
  },
  cards: {
    instruction: 'Tap a card to turn it over.',
    // Source says both "cards opened" and "cards are open". Default: distinct cards opened at
    // least once. Set to 'open' to count the cards currently showing their back.
    counterMode: 'opened',
    counter: (n) => `Cards opened: ${n} of 10`,
    list: [
      { id: 'excuse-me', word: 'excuse me', alt: 'A raised hand', meaning: 'We say it to ask for someone’s attention politely.', example: 'Excuse me, where is Room 12?' },
      { id: 'repeat', word: 'repeat', alt: 'A circular arrow', meaning: 'It means to say something again.', example: 'Could you repeat that, please?' },
      { id: 'slowly', word: 'slowly', alt: 'A tortoise', meaning: 'It means not fast.', example: 'Please speak slowly.' },
      { id: 'corridor', word: 'corridor', alt: 'A long passage with doors', meaning: 'It is a long passage inside a building.', example: 'Walk down the corridor.' },
      { id: 'queue', word: 'queue', alt: 'People waiting in a line at a bank', meaning: 'It is a line of people who are waiting.', example: 'Please wait in the queue.' },
      { id: 'landmark', word: 'landmark', alt: 'A temple with a map pin', meaning: 'It is a place that helps you find your way.', example: 'The temple is a good landmark.' },
      { id: 'just-past', word: 'just past', alt: 'An arrow going a little past a temple', meaning: 'It means a little after a place.', example: 'The shop is just past the temple.' },
      { id: 'behind', word: 'behind', alt: 'A ball behind a box', meaning: 'It means at the back of something.', example: 'Put the boxes behind the counter.' },
      { id: 'in-front-of', word: 'in front of', alt: 'A ball in front of a box', meaning: 'It means at the front of something.', example: 'Put the bags in front of the door.' },
      { id: 'across-from', word: 'across from', alt: 'Two shops facing each other across a road', meaning: 'It means on the other side of the road.', example: 'The medical shop is across from the bank.' },
    ],
  },
};

/** Splits a sentence into word tokens and marks the new word and the clue words. */
export function sentenceTokens(s) {
  const words = s.text.split(/\s+/);
  const clean = (w) => w.toLowerCase().replace(/[^a-z0-9]/g, '');
  const mark = (phrase) => {
    const p = phrase.split(/\s+/).map(clean);
    const hits = new Set();
    for (let i = 0; i <= words.length - p.length; i++) {
      if (p.every((w, k) => clean(words[i + k]) === w)) for (let k = 0; k < p.length; k++) hits.add(i + k);
    }
    return hits;
  };
  const bold = mark(s.word);
  const clue = new Set(s.clues.flatMap((c) => [...mark(c)]));
  return words.map((w, i) => ({ i, text: w, bold: bold.has(i), clue: clue.has(i) }));
}
