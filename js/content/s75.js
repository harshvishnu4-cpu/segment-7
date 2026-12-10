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

/**
 * Parts B and C are checked as a short checklist (review of 10 December 2026): each line is ticked
 * when the learner says that part and stays empty when they do not. `label` names the part; `tip`
 * is the one short line shown under the list for a part that is still empty. `text` is what the
 * line says (the label when it is ticked, the tip when it is not), for the parts that read it.
 */
const item = (ok, label, tip) => ({ ok, label, tip, text: ok ? label : tip });

export function checkB(raw) {
  const n = normalize(raw);
  const place = placePoint(n, [
    { objects: ['counter'], accepted: ['behind'], label: 'counter' },
    { objects: ['red box', 'box'], accepted: ['in front of'], label: 'red box' },
  ], {
    ok: '',
    none: 'Add where it is: ‘It is in front of the red box.’',
    mismatch: () => 'Look again: it is behind the counter, in front of the red box.',
  });
  return [
    item(hasAny(n, ['phone charger', 'mobile charger', 'type c']), 'The key word: ‘phone charger’', 'Say the key word: ‘A phone charger, Type-C.’'),
    item(place.ok, 'Where it is: ‘behind’ or ‘in front of’', place.text),
    item(CLEAR.test(n), 'The check: ‘Is that clear?’', 'End with ‘Is that clear?’'),
  ];
}

export function checkC(raw) {
  const n = normalize(raw);
  const place = placePoint(n, [
    { objects: ['bus stand', 'bus stop', 'bus station'], accepted: ['near', 'next to'], label: 'bus stand' },
    { objects: ['petrol pump', 'petrol station', 'petrol bunk'], accepted: ['across from', 'opposite'], label: 'petrol pump' },
  ], {
    ok: '',
    none: 'Add a place he can see: ‘It is near the bus stand.’',
    mismatch: () => 'Look at the map: it is near the bus stand, across from the petrol pump.',
  });
  return [
    item(has(n, 'gandhi hospital'), 'The name: ‘Gandhi Hospital’', 'Say the name first: ‘Gandhi Hospital.’'),
    item(place.ok, 'A place word from the map', place.text),
    item(CLEAR.test(n), 'The check: ‘Is that clear?’', 'End with ‘Is that clear?’'),
  ];
}

export const S75 = {
  id: '7.5',
  title: 'Say It Another Way',
  partA: {
    callerName: 'Delivery person',
    // He keeps a normal face until the learner answers (review of 10 December 2026).
    faces: { greeting: 'face.delivery-happy', confused: 'face.delivery-confused', happy: 'face.delivery-happy' },
    youSaid: 'My house is near the market.',
    instruction: 'Look at the map. Choose what you say to him.',
    mapLabels: { market: 'Vegetable market', temple: 'Temple', house: 'Your house (blue gate)' },
    // The reply is shown once, with a gap for the place word, and three small cards under it.
    before: 'The vegetable market. My house is', after: 'the temple. Blue gate. Is that clear?',
    options: [{ key: 'a', place: 'across from' }, { key: 'b', place: 'just past' }, { key: 'c', place: 'behind' }],
    reply(place) { return `${this.before} ${place} ${this.after}`; },
    correct: 'b',
    rightClip: 's75.a.right',
    wrongClip: { 'across from': 's75.a.wrong.across', behind: 's75.a.wrong.behind' },
    right: 'Yes. Your house is just past the temple.',
    hint: (x) => `Your house is not ${x} the temple. Look at the map again.`,
    reveal: 'It is ‘just past’: a little after the temple, on the same road.',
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
  retryText: 'Try again. Use the tip.',
  afterRetry: 'Listen to two good ways to say it. Your words can be different.',
  partB: {
    speaker: 'Shopkeeper',
    faces: { asks: 'face.woman-confused', happy: 'face.woman-happy' },
    instruction: 'Say which charger you want and where it is. Then ask, ‘Is that clear?’',
    labels: { counter: 'counter', shelf: 'shelf', box: 'red box', charger: 'phone charger (Type-C)' },
    before: 's75.b.shop1', after: 's75.b.shop2',
    check: checkB,
    models: ['s75.b.m1', 's75.b.m2'],
    modelTexts: ['A phone charger, Type-C. It is behind the counter, in front of the red box. Is that clear?',
      'I need a Type-C phone charger. It is on the shelf behind the counter, just in front of the red box. Is that clear?'],
  },
  partC: {
    speaker: 'Auto driver',
    instruction: 'Tell the driver where Gandhi Hospital is. Then ask, ‘Is that clear?’',
    labels: { hospital: 'Gandhi Hospital', bus: 'Bus stand', pump: 'Petrol pump' },
    before: 's75.c.auto1', after: 's75.c.auto2',
    check: checkC,
    models: ['s75.c.m1', 's75.c.m2'],
    modelTexts: ['Gandhi Hospital. It is near the bus stand, across from the petrol pump. Is that clear?',
      'I want to go to Gandhi Hospital. It is next to the bus stand, opposite the petrol pump. Is that clear?'],
  },
};
