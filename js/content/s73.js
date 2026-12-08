// Stage 7.3 — Speak in the Gap.
import { normalize, tokens, has, hasAny, startsWithAny, checkRelation, relationsTo, politeLine, line, QUESTION_OPENERS, SAY_AGAIN, THANKS } from '../core/checks.js';

const run = (fns) => (raw) => { const n = normalize(raw); return fns.map((f) => f(n, raw)); };
const thanks = (okText) => (n) => line(hasAny(n, THANKS), okText, 'This could be better: say ‘Thank you’, because she helped you.');
const polite = (pron) => (n) => politeLine(n, ['sorry', 'please'], `This could be better: add ‘Sorry’ or ‘please’, because ${pron} is helping you.`);

// ----- Call A -----
const NUMBER = /\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/;
const A = {
  time: (n) => line(hasAny(n, ['time', 'when']),
    'You asked for the time.',
    'This could be better: say ‘what time’, because the time is the part you missed.'),
  again: (n) => line(hasAny(n, SAY_AGAIN),
    'You asked her to say it again (repeat / again).',
    'This could be better: add ‘Could you please repeat that?’, because it tells her clearly to say the time again.'),
  day: (n) => {
    if (has(n, 'thursday')) return { ok: true, text: 'You said the day: Thursday.' };
    const other = ['monday', 'tuesday', 'wednesday', 'friday', 'saturday', 'sunday'].find((d) => has(n, d));
    if (other) return { ok: false, text: 'She said ‘Thursday’. Say the day she said, because the day must be exact.' };
    return { ok: false, text: 'This could be better: say the day too, ‘Thursday’, because an appointment needs the day and the time. If you are wrong, she can correct you.' };
  },
  clock: (n) => {
    if (hasAny(n, ['ten thirty', 'half past ten'])) return { ok: true, text: 'You said the time: ten-thirty.' };
    if (NUMBER.test(n) || has(n, 'half past') || has(n, 'thirty')) {
      return { ok: false, text: 'She said ‘ten-thirty’, half past ten. Say the time she said, because the time must be exact.' };
    }
    return { ok: false, text: 'This could be better: say the time too, ‘ten-thirty’, because an appointment needs the day and the time. If you are wrong, she can correct you.' };
  },
};

// ----- Call B -----
const B = {
  slowly: (n) => line(hasAny(n, ['slowly', 'slow', 'slower']),
    'You asked him to speak slowly.',
    'This could be better: say ‘slowly’, because then he knows what to change.'),
  question: (n, raw) => line(startsWithAny(raw, QUESTION_OPENERS),
    'You asked it as a question (Could you …?).',
    'This could be better: ask it as a question, ‘Could you please …?’, because ‘Speak slowly’ alone sounds like an order to your supervisor.'),
};
const ITEMS = { boxes: ['boxes', 'box'], bags: ['bags', 'bag'] };

/** The words from the first mention of one item up to the next mention of the other item. */
function itemSegment(n, item, other) {
  const t = tokens(n);
  const i = t.findIndex((w) => ITEMS[item].includes(w));
  if (i < 0) return null;
  let j = t.findIndex((w, k) => k > i && ITEMS[other].includes(w));
  if (j < 0) j = t.length;
  return t.slice(i, j).join(' ');
}
function jobLine(n, item, other, place, object, wrongObject) {
  const okText = item === 'boxes' ? 'The boxes: behind the counter.' : 'The bags: in front of the door.';
  const missing = `This could be better: say where the ${item} go too, because he gave you two jobs.`;
  const template = (said, obj) => `You said ‘${said} the ${obj}’. He said ‘${place} the ${object}’. This could be better: use his place word, because the place word tells you exactly where to put them.`;
  const seg = itemSegment(n, item, other);
  if (seg === null) return { ok: false, text: missing };
  const r = checkRelation(seg, [object], [place]);
  if (r.status === 'ok') return { ok: true, text: okText };
  if (r.status === 'wrong') return { ok: false, text: template(r.said, object) };
  const elsewhere = relationsTo(seg, [wrongObject]).find((x) => x.rel);
  if (elsewhere) return { ok: false, text: template(elsewhere.said, wrongObject) };
  return { ok: false, text: missing };
}
B.boxes = (n) => jobLine(n, 'boxes', 'bags', 'behind', 'counter', 'door');
B.bags = (n) => jobLine(n, 'bags', 'boxes', 'in front of', 'door', 'counter');

// ----- Call C -----
const PART = /\bpast (the )?(what|where|which)\b|\b(which|what) place\b|\bpast what\b/;
const C = {
  // "Could you please repeat that?" alone is ✗: the learner must ask for the missing place.
  part: (n) => line(PART.test(n),
    'You asked for the missing place (Past what? / Past where?).',
    'This could be better: ask only for the part you missed, ‘Past what?’, because it is quicker, and she knows which part to say again.'),
};
function placeLine(n, objects, accepted, herWords, okText) {
  const r = checkRelation(n, objects, accepted);
  if (r.status === 'ok') return { ok: true, text: okText };
  if (r.status === 'wrong') return { ok: false, text: `She said ‘${herWords}’. You said ‘${r.said} the ${r.object}’. Use her place word, because it shows exactly where the shop is.` };
  return { ok: false, text: 'This could be better: say both parts, the temple and the bank, because both help you find the shop.' };
}
C.temple = (n) => placeLine(n, ['temple'], ['past'], 'just past the temple', 'Just past the temple.');
C.bank = (n) => placeLine(n, ['bank'], ['across from', 'opposite'], 'across from the bank', 'Across from the bank.');

export const S73 = {
  id: '7.3',
  title: 'Speak in the Gap',
  allOkText: 'Well done. You said all the key parts.',
  underModel: 'Your words can be different. Keep the key parts.',
  afterCall: 'Listen to your call, if you like. Then go on.',
  silent1: 'I did not hear you. Tap the mic and try again.',
  silent2: 'That is fine. Listen to two good ways to say it.',
  card: {
    title: 'Ask, listen, repeat to confirm',
    steps: [
      { icon: 'ui.question', iconAlt: 'A question mark', head: 'Ask:', quote: 'Sorry, what time?' },
      { icon: 'ui.ear', iconAlt: 'An ear', head: 'Listen:', quote: 'Ten-thirty. Half past ten.' },
      { icon: 'ui.tick-bubble', iconAlt: 'A tick in a speech bubble', head: 'Repeat to confirm:', quote: 'Thursday at ten-thirty. Thank you.', reply: 'That is right.' },
    ],
    foot: 'Say back the key parts: the day, the time or the place.',
  },
  calls: {
    A: {
      name: 'City Clinic', face: 'scene.clinic-receptionist', alt: 'A clinic receptionist wearing a headset',
      lines: ['s73.a.1', 's73.a.2', 's73.a.3'],
      gaps: [
        {
          instruction: 'You did not catch the time. Ask her to say the time again. Be polite.',
          check: run([A.time, A.again, polite('she')]),
          models: ['s73.a.g1.m1', 's73.a.g1.m2'],
          modelTexts: ['Sorry, what time? Could you please repeat that?', 'Sorry, can you tell me the time again, please?'],
        },
        {
          instruction: 'Say the day and the time back to her, to confirm. Then say thank you.',
          check: run([A.day, A.clock, thanks('You said ‘Thank you’.')]),
          models: ['s73.a.g2.m1', 's73.a.g2.m2'],
          modelTexts: ['Thursday at ten-thirty. Thank you.', 'So, ten-thirty on Thursday. Thank you.'],
        },
      ],
    },
    B: {
      name: 'Shop supervisor', face: 'scene.shop-supervisor', alt: 'A shop supervisor in a teal uniform shirt, holding a clipboard',
      lines: ['s73.b.1', 's73.b.2', 's73.b.3'],
      gaps: [
        {
          instruction: 'He spoke too fast. Ask him to speak slowly. Be polite.',
          check: run([B.slowly, polite('he'), B.question]),
          models: ['s73.b.g1.m1', 's73.b.g1.m2'],
          modelTexts: ['Sorry, could you please speak a bit slowly?', 'Sorry, can you say it slowly, please?'],
        },
        {
          instruction: 'Say back where the boxes and the bags go, to confirm.',
          check: run([B.boxes, B.bags]),
          models: ['s73.b.g2.m1', 's73.b.g2.m2'],
          modelTexts: ['The boxes behind the counter, the bags in front of the door. Thank you.', 'So the boxes go behind the counter, and the bags go in front of the door. Thank you.'],
        },
      ],
    },
    C: {
      name: 'Neighbour', face: 'scene.neighbour', alt: 'An elderly neighbour standing at her gate',
      lines: ['s73.c.1', 's73.c.2', 's73.c.3'],
      gaps: [
        {
          instruction: 'You missed the place after "just past". Ask for only that part. Be polite.',
          check: run([C.part, polite('she')]),
          models: ['s73.c.g1.m1', 's73.c.g1.m2'],
          modelTexts: ['Sorry, just past what?', 'Sorry, past which place?'],
        },
        {
          instruction: 'Say the whole place back, to confirm. Then say thank you.',
          check: run([C.temple, C.bank, thanks('Thank you.')]),
          models: ['s73.c.g2.m1', 's73.c.g2.m2'],
          modelTexts: ['Just past the temple, across from the bank. Thank you.', 'So the shop is just past the temple, opposite the bank. Thank you.'],
        },
      ],
    },
  },
  /** A lapse restarts that call only. Call A spans Screens 2-3. */
  lapseTarget(screen) {
    if (screen === 1 || screen === 2) return { screen: 1 };
    return { screen };
  },
  callLimitSec: 180, // "Max time per call = 3 min"
};
