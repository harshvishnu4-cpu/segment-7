// Stage 7.5 — Say It Another Way.
import { normalize, has, hasAny, relationsTo, line } from '../core/checks.js';

const CLEAR = /\bis (that|it|this) clear\b|\b(do|did) you understand\b|\bis (that|it) okay\b/;

/**
 * Place-word key point against a picture or map.
 * rules: [{ objects:[...], accepted:[...], label:'counter' }]
 */
function placePoint(n, rules, texts) {
  let good = false, bad = null;
  for (const rule of rules) {
    for (const r of relationsTo(n, rule.objects)) {
      if (!r.rel) continue;
      if (rule.accepted.includes(r.rel)) good = true;
      else if (!bad) bad = { said: r.said, thing: rule.label };
    }
  }
  if (bad) return { ok: false, text: texts.mismatch(bad.said, bad.thing) }; // contradictory place word
  if (good) return { ok: true, text: texts.ok };
  return { ok: false, text: texts.none };
}

export function checkB(raw) {
  const n = normalize(raw);
  return [
    line(hasAny(n, ['phone charger', 'mobile charger', 'type c']),
      'You said the key word, ‘phone charger’. Now she knows which charger you want.',
      'Say what kind of charger: ‘A phone charger, Type-C.’ She brought the wrong one.'),
    placePoint(n, [
      { objects: ['counter'], accepted: ['behind'], label: 'counter' },
      { objects: ['red box', 'box'], accepted: ['in front of'], label: 'red box' },
    ], {
      ok: 'You said where it is: ‘behind the counter’ or ‘in front of the red box’. Now she can find it.',
      none: 'Add where it is: ‘It is behind the counter.’ A place word helps her find it.',
      mismatch: (x, thing) => `The charger is not ${x} the ${thing}. Look at the picture: it is behind the counter, in front of the red box.`,
    }),
    line(CLEAR.test(n),
      'You checked: ‘Is that clear?’ Now she can tell you if she does not understand.',
      'End with a check: ‘Is that clear?’ It lets her tell you if she does not understand.'),
  ];
}

export function checkC(raw) {
  const n = normalize(raw);
  return [
    line(has(n, 'gandhi hospital'),
      'You said the name, ‘Gandhi Hospital’.',
      'Say the name clearly first: ‘Gandhi Hospital.’ It is the key word.'),
    placePoint(n, [
      { objects: ['bus stand', 'bus stop', 'bus station'], accepted: ['near', 'next to'], label: 'bus stand' },
      { objects: ['petrol pump', 'petrol station', 'petrol bunk'], accepted: ['across from', 'opposite'], label: 'petrol pump' },
    ], {
      ok: 'You said where it is: ‘near the bus stand’ or ‘across from the petrol pump’. The driver can see these places.',
      none: 'Add a place he can see: ‘It is near the bus stand.’',
      mismatch: (x, thing) => `The hospital is not ${x} the ${thing}. Look at the map: it is near the bus stand, across from the petrol pump.`,
    }),
    line(CLEAR.test(n), 'You checked: ‘Is that clear?’', 'End with a check: ‘Is that clear?’'),
  ];
}

const replyCard = (key, place) => ({
  key, place,
  before: 'The vegetable market. My house is ', after: ' the temple. Blue gate. Is that clear?',
  get text() { return `${this.before}${this.place}${this.after}`; },
});

export const S75 = {
  id: '7.5',
  title: 'Say It Another Way',
  partA: {
    callerName: 'Delivery person',
    faces: { greeting: 'face.delivery-happy', lost: 'face.delivery-stern', confused: 'face.delivery-confused', happy: 'face.delivery-happy' },
    situation: 'You said, “My house is near the market.” The delivery person cannot find your house.',
    youSaid: 'My house is near the market.',
    instruction: 'Look at the map. Choose what you say to him.',
    mapLabels: { market: 'Vegetable market', temple: 'Temple', house: 'Your house (blue gate)' },
    options: [replyCard('a', 'across from'), replyCard('b', 'just past'), replyCard('c', 'behind')],
    correct: 'b',
    rightClip: 's75.a.right',
    wrongClip: { 'across from': 's75.a.wrong.across', behind: 's75.a.wrong.behind' },
    right: 'Yes. You said the key word, ‘vegetable market’, the place, ‘just past the temple’, a detail, ‘blue gate’, and a check, ‘Is that clear?’',
    hint: (x) => `Look at the map. Your house is not ${x} the temple. Which place word shows where it is?`,
    reveal: 'The answer is (b). Your house is just past the temple: a little after the temple, on the same road.',
  },
  card: {
    title: 'Say it another way.',
    lines: [
      { icon: 'icon.check-speech', alt: 'A speech bubble', text: 'Use short, simple words.' },
      { icon: 'icon.check-key', alt: 'A key', text: 'Say the key word clearly.', example: '‘vegetable market’' },
      { icon: 'icon.check-pin', alt: 'A map pin', text: 'Add a place or a detail.', example: '‘just past the temple’, ‘blue gate’' },
      { icon: 'icon.check-point', alt: 'A pointing finger', text: 'Show or point if you can.' },
      { icon: 'icon.check-question', alt: 'A question mark', text: 'Check: “Is that clear?”', example: '‘Is that clear?’' },
    ],
  },
  allOkText: 'Well done. You said it another way.',
  retryText: 'Try again. Use the tip above.',
  afterRetry: 'Listen to two good ways to say it. Your words can be different.',
  partB: {
    speaker: 'Shopkeeper',
    faces: { asks: 'face.woman-confused', happy: 'face.woman-happy' },
    situation: 'You said, “I want a charger.” She brings a laptop charger.',
    instruction: 'Say which charger you want and where it is. Use ‘behind’ and ‘in front of’. Then ask, ‘Is that clear?’',
    labels: { counter: 'counter', shelf: 'shelf', box: 'red box', charger: 'phone charger (Type-C)' },
    before: 's75.b.shop1', after: 's75.b.shop2',
    check: checkB,
    models: ['s75.b.m1', 's75.b.m2'],
    modelTexts: ['A phone charger, Type-C. It is behind the counter, in front of the red box. Is that clear?',
      'I need a Type-C phone charger. It is on the shelf behind the counter, just in front of the red box. Is that clear?'],
  },
  partC: {
    speaker: 'Auto driver',
    situation: 'You want to go to Gandhi Hospital. The driver does not understand.',
    instruction: 'Tell the driver where Gandhi Hospital is. Say the name, use a place word from the map, and ask, ‘Is that clear?’',
    labels: { hospital: 'Gandhi Hospital', bus: 'Bus stand', pump: 'Petrol pump' },
    before: 's75.c.auto1', after: 's75.c.auto2',
    check: checkC,
    models: ['s75.c.m1', 's75.c.m2'],
    modelTexts: ['Gandhi Hospital. It is near the bus stand, across from the petrol pump. Is that clear?',
      'I want to go to Gandhi Hospital. It is next to the bus stand, opposite the petrol pump. Is that clear?'],
  },
};
