// Stage 7.6 — Join Your Ideas: and, but, because.
import { normalize, has, hasAny, joiningWords } from '../core/checks.js';

export const FITS = {
  and: 'it adds one more thing',
  but: 'the second idea is different',
  because: 'it gives the reason',
};

/** Check 1 (7.6 and 7.7): a joining word that fits. */
export function joiningLine(raw, expected, noneText) {
  const used = joiningWords(raw);
  if (used.includes(expected)) return { ok: true, part: 'joining', text: `You used ‘${expected}’. It fits, because ${FITS[expected]}.` };
  if (!used.length) return { ok: false, part: 'joining', text: noneText };
  return { ok: false, part: 'joining', text: `‘${used[0]}’ does not fit here. Is the second idea one more thing, a different idea, or a reason?` };
}

const NONE = 'Join the two ideas with ‘and’, ‘but’ or ‘because’.';
const ideasLine = (ok, a, b) => ({
  ok, part: 'ideas',
  text: ok ? 'You said both ideas in one sentence.' : `One idea is missing. Say both: ‘${a}’ and ‘${b}’.`,
});

const cards = [
  {
    id: 'card1', question: 's76.sana.q1', questionText: 'How is your first day at the institute going?',
    ideas: ['I went to Room number 2.', 'It was the wrong room.'],
    expected: 'but',
    hasIdeas: (n) => /\broom (number |no )?two\b/.test(n) && has(n, 'wrong'),
    models: ['s76.m1a', 's76.m1b'],
    modelTexts: ['I went to Room number 2, but it was the wrong room.', 'I walked into Room number 2, but it was the wrong room.'],
    reason: '‘But’ fits: you went to the room, but it was the wrong one.',
  },
  {
    id: 'card2', question: 's76.sana.q2', questionText: 'Oh no! What did you do then?',
    ideas: ['I asked a girl named Meera the way.', 'I did not know where Room 12 was.'],
    expected: 'because',
    hasIdeas: (n) => hasAny(n, ['asked', 'ask']) && has(n, 'meera')
      && hasAny(n, ['did not know', 'do not know', 'could not find', 'did not find', 'cannot find', 'not know'])
      && (has(n, 'twelve') || hasAny(n, ['where', 'way'])),
    models: ['s76.m2a', 's76.m2b'],
    modelTexts: ['I asked a girl named Meera the way because I did not know where Room 12 was.', 'I asked a girl named Meera for help because I could not find Room 12.'],
    reason: '‘Because’ fits: not knowing the way is the reason.',
  },
  {
    id: 'card3', question: 's76.sana.q3', questionText: 'Tell me about Meera!',
    ideas: ['Meera is new.', 'I am new too.'],
    expected: 'and',
    hasIdeas: (n) => /\bmeera is (also )?(a )?new\b/.test(n) && (/\bi am (also )?(a )?new\b/.test(n) || /\bi too am new\b|\bso am i\b/.test(n)),
    models: ['s76.m3a', 's76.m3b'],
    modelTexts: ['Meera is new, and I am new too.', 'Meera is new here, and I am new here as well.'],
    reason: '‘And’ fits: it adds one more thing.',
  },
];
for (const c of cards) {
  c.check = (raw) => {
    const n = normalize(raw);
    return [joiningLine(raw, c.expected, NONE), ideasLine(c.hasIdeas(n), c.ideas[0].replace(/\.$/, ''), c.ideas[1].replace(/\.$/, ''))];
  };
}

// Sana's call, sentence by sentence. `join` marks the four joining-word occurrences
// (but, and, because, and); each occurrence is tagged on its own.
const SENTENCES = [
  'Hi, Ananya!',
  'I reached the bus stand at eight, [but] the bus was late.',
  'I waited [and] waited.',
  'I took an auto [because] I did not want to be late.',
  'I reached on time, [and] I was so happy!',
  'How is your first day at the institute going?',
];
const TAG_OF = { and: 'add', but: 'different', because: 'reason' };
export const TAG_REASON = {
  but: 'Different: she was there at eight, but the bus was late.',
  because: 'Reason: why did she take an auto? Because she did not want to be late.',
  and: 'Add: one more thing.',
};

export function sanaTokens() {
  const out = [];
  SENTENCES.forEach((sentence, s) => {
    for (const raw of sentence.split(/\s+/)) {
      const m = raw.match(/^\[(\w+)\](.*)$/);
      const word = m ? m[1] : null;
      out.push({ i: out.length, sentence: s, text: m ? m[1] + m[2] : raw, join: word, tag: word ? TAG_OF[word] : null });
    }
  });
  return out;
}

export const S76 = {
  id: '7.6',
  title: 'Join Your Ideas: and, but, because',
  task1: {
    callerName: 'Sana',
    instruction: 'Find the 4 joining words in what Sana said. Then tap what each one does.',
    tags: ['add', 'different', 'reason'],
    allFound: 'Yes. There are 4 joining words.',
    oneMore: 'There is one more. Look at the glowing sentence.',
    hereItIs: (word) => `Here it is: ‘${word}’. It joins two ideas.`,
    tagRight: (word) => `Yes. ${TAG_REASON[word]}`,
    tagHint: 'Ask: is it one more thing, a different idea, or a reason?',
    tagReveal: (word) => `It is ‘${TAG_OF[word]}’. ${TAG_REASON[word]}`,
  },
  teach: {
    image: 'teach.joining-words', imageAlt: 'and with a plus sign, but with a two-way arrow, because with the question Why?',
    rows: [
      { word: 'and', does: 'add', example: 'I reached on time, and I was so happy.' },
      { word: 'but', does: 'different', example: 'I reached the bus stand at eight, but the bus was late.' },
      { word: 'because', does: 'reason', example: 'I took an auto because I did not want to be late.' },
    ],
  },
  task2: {
    instruction: 'Help Ananya answer. Join the two ideas into one sentence. Use ‘and’, ‘but’ or ‘because’, whichever fits.',
    beforeModel: 'Here are two good ways to say it. Your sentence can be different.',
    cards,
  },
  end: { sana: 's76.sana.end', narrator: 's76.n.end' },
  /** A lapse restarts that task: Task 1 is Screen 1, Task 2 is Screens 3-5. */
  lapseTarget(screen) {
    if (screen >= 2 && screen <= 4) return { screen: 2 };
    return { screen };
  },
};
