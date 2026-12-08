// Stage 7.4 — Words Around the Word.

const opts = (a, b, c) => [{ key: 'a', text: a }, { key: 'b', text: b }, { key: 'c', text: c }];

export const S74 = {
  id: '7.4',
  title: 'Words Around the Word',
  highlightHelp: 'Drag across the clue words to highlight them.',
  sentences: [
    {
      id: 'corridor', clip: 's74.sent.1',
      text: 'Walk down the corridor. Room 12 is the third door on the left.',
      word: 'corridor', clues: ['Walk down', 'door'],
      question: 'What does ‘corridor’ mean?',
      options: opts('It is a long passage inside a building.', 'It is a big garden.', 'It is a staircase.'),
      correct: 'a',
      right: 'Yes. ‘Walk down’ and ‘door’ tell you that it is inside a building.',
      hint: 'Look at the glowing words. They help you understand the word ‘corridor’: ‘walk down’, ‘door’.',
      reveal: 'The answer is (a): a long passage inside a building. You walk down a corridor, and it has doors, so it is inside a building.',
    },
    {
      id: 'queue', clip: 's74.sent.2',
      text: 'There is a long queue at the bank. Please wait for your turn.',
      word: 'queue', clues: ['wait for your turn'],
      question: 'What does ‘queue’ mean?',
      options: opts('It is a line of people who are waiting.', 'It is a kind of form.', 'It is a closed door.'),
      correct: 'a',
      right: 'Yes. ‘Wait for your turn’ is the clue.',
      hint: 'Look at the glowing words: ‘wait for your turn’. What do people do at a busy bank?',
      reveal: 'The answer is (a): a line of people who are waiting. People wait for their turn in a queue.',
    },
    {
      id: 'landmark', clip: 's74.sent.3',
      text: 'The temple is a good landmark. Everyone in the area knows it.',
      word: 'landmark', clues: ['Everyone in the area knows it'],
      question: 'What does ‘landmark’ mean?',
      options: opts('It is a place that helps you find your way.', 'It is a map.', 'It is a bus stop.'),
      correct: 'a',
      right: 'Yes. Everyone knows it, so it helps people find a place.',
      hint: 'Look at the glowing words: ‘everyone in the area knows it’.',
      reveal: 'The answer is (a): a place that helps you find your way. Everyone knows the temple, so people use it to find other places.',
    },
    {
      id: 'accounts', clip: 's74.sent.4',
      text: 'Room 12 is next to the Accounts Office. You pay your fees there.',
      word: 'Accounts Office', clues: ['pay your fees'],
      question: 'What does ‘Accounts Office’ mean?',
      options: opts('It is the office where you pay money.', 'It is a classroom.', 'It is a library.'),
      correct: 'a',
      right: 'Yes. ‘You pay your fees there’ is the clue.',
      hint: 'Look at the glowing words: ‘pay your fees’. What do you do in this office?',
      reveal: 'The answer is (a): the office where you pay money. You pay your fees there.',
    },
    {
      id: 'canteen', clip: 's74.sent.5',
      text: 'The Library is opposite the canteen. Students buy tea and food there.',
      word: 'canteen', clues: ['buy tea and food'],
      question: 'What does ‘canteen’ mean?',
      options: opts('It is a place where you buy food.', 'It is a room for exams.', 'It is a place to park cars.'),
      correct: 'a',
      right: 'Yes. ‘Buy tea and food’ is the clue.',
      hint: 'Look at the glowing words: ‘buy tea and food’. What can students do there?',
      reveal: 'The answer is (a): a place where you buy food. Students buy tea and food in the canteen.',
    },
  ],
  teach: {
    title: 'Use the words around the word.',
    steps: ['Do not stop.', 'Look at the words around the new word.', 'Guess the meaning, and check that it makes sense.'],
    image: 'story.ananya-leaves-room2', imageAlt: 'A long passage inside a building, with doors along one wall. A girl walks out of a room.',
  },
  cards: {
    instruction: 'Tap a card to turn it over. You will hear the word, and see its meaning and an example.',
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
