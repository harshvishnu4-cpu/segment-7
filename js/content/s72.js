// Stage 7.2 — Ask Before You Guess.
import { normalize, hasAny, startsWithAny, politeLine, line, QUESTION_OPENERS, SAY_AGAIN } from '../core/checks.js';

const POLITE = ['sorry', 'please', 'excuse me'];
const AGAIN = [...SAY_AGAIN, 'once more', 'one more time'];
const isQuestion = (n, raw) => startsWithAny(raw, QUESTION_OPENERS) || hasAny(n, ['which', 'what']);

const K = {
  slowly: (who) => (n) => line(hasAny(n, ['slowly', 'slow', 'slower']),
    `You asked ${who} to speak slowly.`,
    `This could be better: say ‘slowly’, because then ${who === 'her' ? 'she' : 'he'} knows what to change.`),
  again: (n) => line(hasAny(n, AGAIN),
    'You asked him to say it again.',
    'This could be better: say ‘repeat that’ or ‘say that again’, because then he knows you missed everything.'),
  counter: (n) => line(hasAny(n, ['counter', 'counters']),
    'You asked about the counter.',
    'This could be better: name the part you missed, ‘which counter?’, because then she says only that part again.'),
  questionWord: (n) => line(hasAny(n, ['which', 'what']),
    'You used a question word (which / what).',
    'This could be better: use a question word, ‘which’ or ‘what’, because then she knows you are asking for one part.'),
  anyWay: (n) => line(hasAny(n, ['slowly', 'slow', 'slower', ...AGAIN, 'which', 'what', 'platform']),
    'You asked again, slowly or for one part.',
    'This could be better: ask in one of the three ways, ‘slowly’, ‘repeat that’ or ‘which platform?’, because then he knows what you need.'),
  polite: (n) => politeLine(n, POLITE,
    'This could be better: add ‘Sorry’ or ‘please’, because it sounds polite to a busy person.'),
  question: (n, raw) => line(isQuestion(n, raw),
    'You asked it as a question.',
    'This could be better: ask it as a question, ‘Could you please …?’, because a question sounds kind. ‘Slowly’ alone sounds like an order.'),
};
const run = (fns) => (raw) => { const n = normalize(raw); return fns.map((f) => f(n, raw)); };

export const S72 = {
  id: '7.2',
  title: 'Ask Before You Guess',
  allOkText: 'Well done. You asked clearly and politely.',
  underModel: 'Your words can be different. Keep the key parts.',
  thenText: 'Good. You asked, and now you will hear it slowly.',
  skipText: 'Guessing is risky. Try asking.',
  silent1: 'I did not hear you. Tap the mic and try again.',
  silent2: 'That is fine. Listen to two good ways to say it.',
  card: {
    title: '3 ways to ask',
    ways: [
      { image: 'bubble.slowly', alt: 'A tortoise: slowly', head: 'Too fast?', quote: 'Sorry, could you please speak a bit slowly?', tag: 'You did this.' },
      { image: 'bubble.again', alt: 'A circular arrow: again', head: 'Missed everything?', quote: 'Sorry, could you please repeat that?' },
      { image: 'bubble.one-detail', alt: 'A magnifier: one detail', head: 'Missed one part?', quote: 'Sorry, how many days?' },
    ],
  },
  scenes: {
    A: {
      image: 'scene.chemist', alt: 'A chemist behind a glass counter, holding a medicine strip',
      speaker: 'Chemist', fast: 's72.a.fast', slow: 's72.a.slow',
      instruction: 'She spoke too fast. Ask her to speak slowly. Be polite.',
      check: run([K.slowly('her'), K.polite, K.question]),
      models: ['s72.a.m1', 's72.a.m2'],
      modelTexts: ['Sorry, could you please speak a bit slowly?', 'Excuse me, can you say that slowly, please?'],
      answer: {
        question: 'How many days?', options: ['3', '5', '7'], correct: '5',
        right: 'Yes, five days.',
        hint: { 3: 'Listen to the slow version again. Count the days.', 7: 'Listen to the slow version again. Count the days.' },
        reveal: 'It is 5. She said, ‘For five days.’',
      },
    },
    B: {
      image: 'scene.bus-conductor', alt: 'A bus conductor with a ticket machine, a bus window behind him',
      speaker: 'Conductor', fast: 's72.b.fast', slow: 's72.b.slow',
      instruction: 'You did not catch it. Ask him to say it again. Be polite.',
      check: run([K.again, K.polite, K.question]),
      models: ['s72.b.m1', 's72.b.m2'],
      modelTexts: ['Sorry, could you please repeat that?', 'Sorry, can you say that again, please?'],
      answer: {
        question: 'Which bus?', options: ['12', '21', '31'], correct: '21',
        right: 'Yes, bus 21.',
        hint: { 12: 'Not 12. The numbers are swapped. Listen again.', 31: 'Listen for ‘twenty-one’.' },
        reveal: 'It is 21. He said, ‘Take bus twenty-one.’',
      },
    },
    C: {
      image: 'scene.bank-clerk', alt: 'A bank clerk behind a counter marked 4, holding a paper slip',
      speaker: 'Bank clerk', fast: 's72.c.fast', slow: 's72.c.slow',
      instruction: 'You missed the counter number. Ask for only that part. Be polite.',
      check: run([K.counter, K.questionWord, K.polite]),
      models: ['s72.c.m1', 's72.c.m2'],
      modelTexts: ['Sorry, which counter?', 'Excuse me, what counter did you say?'],
      answer: {
        question: 'Which counter?', options: ['4', '14', '40'], correct: '4',
        right: 'Yes, counter four.',
        hint: { 14: 'Four, not fourteen or forty. Listen to the end of the number.', 40: 'Four, not fourteen or forty. Listen to the end of the number.' },
        reveal: 'It is 4. She said, ‘Go to counter four.’',
      },
    },
    D: {
      image: 'scene.railway-enquiry', alt: 'A railway enquiry window, a man behind the glass and a board with train times',
      speaker: 'Enquiry clerk', fast: 's72.d.fast', slow: 's72.d.slow',
      instruction: 'Ask him in any one of the three ways. Be polite.',
      check: run([K.anyWay, K.polite, K.question]),
      models: ['s72.d.m1', 's72.d.m2'],
      modelTexts: ['Excuse me, which platform?', 'Sorry, what platform did you say?'],
      answer: {
        question: 'Which platform?', options: ['3', '4', '13'], correct: '3',
        right: 'Yes, platform three.',
        hint: { 4: 'Four-forty is the time. Which platform?', 13: 'Three, not thirteen. Listen again.' },
        reveal: 'It is 3. He said, ‘Platform three.’',
      },
    },
  },
  /** A lapse restarts that scene only. Scene A spans Screens 2-3; B, C and D share Screen 5. */
  lapseTarget(screen, sub) {
    if (screen === 1 || screen === 2) return { screen: 1 };
    if (screen === 4) return { screen: 4, sub: sub || 'B' };
    return { screen };
  },
  sceneLimitSec: 150, // "Max time per scene = 2.5 min": the timer a restarted scene gets
};
