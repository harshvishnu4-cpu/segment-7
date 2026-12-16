// Stage 7.5 — Say It Another Way. 4 logical screens:
// 1 Part A delivery call (branching) · 2 checklist · 3 Part B charger · 4 Part C auto driver.
import { h, icon } from '../core/dom.js';
import { S75 } from '../content/s75.js';
import { split, bubblePanel, narrate, continueButton, subtitleBar, img, panelShown, opening, closing, placeTop } from '../ui/common.js';
import { PATH } from '../content/path.js';
import { speakingTurn } from '../ui/speaking.js';
import { choiceTask } from '../ui/choice.js';
import { createCall } from '../ui/call.js';
import { CONFIG } from '../config.js';

// ----- development placeholders for artwork that was not supplied -----
// The maps and the shop-counter picture carry information the learner needs, so each is drawn
// as a plain labelled diagram and marked as a placeholder. They are not final artwork.
const devTag = () => h('span', { class: 'placeholder-tag' }, 'Development placeholder');

function mapA(labels) {
  return h('figure', { class: 'diagram map-a', role: 'img', 'aria-label': 'Map. One road. The vegetable market, then the temple, then your house with a blue gate, just past the temple on the same side of the road.' },
    devTag(),
    h('div', { class: 'road', 'aria-hidden': 'true' }),
    h('div', { class: 'place market' }, labels.market),
    h('div', { class: 'place temple' }, labels.temple),
    h('div', { class: 'place house' }, h('span', { class: 'gate', 'aria-hidden': 'true' }), labels.house));
}
function shopCounter(labels) {
  return h('figure', { class: 'diagram shop', role: 'img', 'aria-label': 'Picture of a mobile-shop counter. Behind the counter there is a shelf. On the shelf, a phone charger, Type-C, is in front of a red box.' },
    devTag(),
    h('div', { class: 'shelf' }, h('span', { class: 'lbl' }, labels.shelf),
      h('div', { class: 'red-box' }, labels.box),
      h('div', { class: 'charger' }, labels.charger)),
    h('div', { class: 'counter' }, labels.counter));
}
function mapC(labels) {
  return h('figure', { class: 'diagram map-c', role: 'img', 'aria-label': 'Street map. Gandhi Hospital is next to the bus stand. A petrol pump is across the road from the hospital.' },
    devTag(),
    h('div', { class: 'place hospital' }, labels.hospital),
    h('div', { class: 'place bus' }, labels.bus),
    h('div', { class: 'road', 'aria-hidden': 'true' }),
    h('div', { class: 'place pump' }, labels.pump));
}

// ----- Screen 1: Part A -----
async function partA(ctx) {
  const A = S75.partA;
  const { left, right } = split(ctx, 'call-layout');
  const call = createCall(ctx, { name: A.callerName, face: A.faces.greeting, alt: 'The delivery person', rings: true });
  left.append(call.el);
  const panel = bubblePanel('plain');
  panel.hidden = true;
  right.append(panel);
  await opening(ctx, PATH['7.5'].opening); // the opening scene; then the phone rings

  await call.ring();
  await call.say('s75.a.dp1');
  call.bar.set('You', A.youSaid);
  await ctx.wait(2200);
  await call.say('s75.a.dp2'); // his face stays normal until the learner answers

  // After his question, the instruction panel opens beside the call: the map, then the reply once,
  // with a gap for the place word, and three small cards under it.
  call.hold(true);
  const instruction = h('p', { class: 'instruction' }, A.instruction);
  const gap = h('span', { class: 'gap-word' }, '\u2009');
  const sentence = h('p', { class: 'gap-sentence' }, `“${A.before} `, gap, ` ${A.after}”`);
  panel.append(sentence, mapA(A.mapLabels));
  panelShown(ctx, panel, true);
  if (!placeTop(panel, instruction)) panel.prepend(instruction); // the instruction bar on top (Segment 5)
  const fill = (place, cls) => { gap.textContent = place || '\u2009'; gap.className = `gap-word${cls ? ' ' + cls : ''}`; };
  const reply = async (clip, face, alt) => { call.hold(false); call.setFace(face, alt); await call.say(clip); };
  await choiceTask(ctx, panel, {
    tryAgain: true, help: 'Tap the place word for the gap.',
    options: A.options.map((o) => ({ key: o.key, label: o.place })),
    correct: A.correct, right: A.right,
    hint: (k) => A.hint(A.options.find((o) => o.key === k).place),
    reveal: A.reveal,
    // His reply and his face depend on the card.
    onOutcome: async (outcome, key) => {
      const chosen = A.options.find((o) => o.key === key);
      instruction.remove(); // once the learner has answered, the instruction is not needed (review of 10 December 2026)
      fill(chosen.place, key === A.correct ? 'right' : 'tried');
      call.bar.set('You', A.reply(chosen.place));
      await ctx.wait(1500);
      if (key === A.correct) return reply(A.rightClip, A.faces.happy, 'The delivery person is happy');
      await reply(A.wrongClip[chosen.place], A.faces.confused, 'The delivery person is confused');
      if (outcome === 'reveal') { fill(A.options.find((o) => o.key === A.correct).place, 'right'); await reply(A.rightClip, A.faces.happy, 'The delivery person is happy'); } // then he gives the right reply
      else { call.hold(true); fill(''); }
    },
  });
  call.end();
  await continueButton(ctx, panel, 'Continue');
}

// ----- Screen 2: checklist -----
async function checklist(ctx) {
  const card = bubblePanel('teaching');
  card.classList.add('teach-card', 'checklist');
  card.append(h('h2', {}, S75.card.title),
    h('ol', { class: 'check-rows' }, S75.card.lines.map((l) => h('li', {},
      img(l.icon, l.alt, 'check-icon'),
      h('span', { class: 'check-line' }, l.text),
      l.example && !l.text.includes('Is that clear') ? h('span', { class: 'check-example' }, `(${l.example})`) : null))));
  ctx.root.append(h('div', { class: 'center-stage' }, card));
  await continueButton(ctx, card, 'Next', { after: narrate(ctx, 's75.n.teach').catch(() => {}) });
}

const speakCfg = (P) => ({
  instruction: P.instruction,
  maxSec: CONFIG.micLongSec, ringSec: CONFIG.micLongSec, // up to 15 seconds
  offerTyping: true,                                       // speaking or typing option
  micOnPicture: 'below',                                   // centred under the picture or map, which stays readable
  check: P.check,
  models: P.models, modelTexts: P.modelTexts, orClip: 'common.orShort', orText: 'Or:',
  labels: { next: 'Next' },
  checklist: true, // a short checklist with one tip, not a sentence per check (review of 10 December 2026)
  summary: ({ ok, attempt }) => (ok ? [S75.allOkText] : attempt > 1 ? [S75.afterRetry] : [S75.retryText]),
});

// ----- Screen 3: Part B -----
async function partB(ctx) {
  const B = S75.partB;
  const { left, right } = split(ctx);
  const bar = subtitleBar();
  const face = h('div', { class: 'person-card' }, h('span', { class: 'face-circle large' }, img(B.faces.asks, 'The shopkeeper looks unsure')),
    h('span', { class: 'person-name' }, B.speaker),
    h('span', { class: 'placeholder-note' }, 'The picture of the shopkeeper holding up a laptop charger was not supplied.'));
  left.append(face, bar.el);
  const panel = bubblePanel('speaking');
  right.append(panel);
  bar.set(B.speaker, ctx.subtitle(B.before));
  await ctx.play(B.before);
  await ctx.wait(600);
  left.replaceChildren(shopCounter(B.labels), bar.el); // then the picture of the mobile-shop counter
  await speakingTurn(ctx, panel, speakCfg(B));
  left.replaceChildren(h('div', { class: 'person-card' }, h('span', { class: 'face-circle large' }, img(B.faces.happy, 'The shopkeeper is happy')), h('span', { class: 'person-name' }, B.speaker)), bar.el);
  bar.set(B.speaker, ctx.subtitle(B.after));
  panel.replaceChildren();
  await continueButton(ctx, panel, 'Next', { after: ctx.play(B.after).catch(() => {}) });
}

// ----- Screen 4: Part C -----
async function partC(ctx) {
  const C = S75.partC;
  const { left, right } = split(ctx);
  const bar = subtitleBar();
  const driver = h('div', { class: 'person-card small' },
    h('span', { class: 'face-circle placeholder-face' }, icon('person'), h('span', { class: 'q-bubble', 'aria-hidden': 'true' }, '?')),
    h('span', { class: 'person-name' }, C.speaker),
    h('span', { class: 'placeholder-note' }, 'The auto-rickshaw picture was not supplied.'));
  left.append(driver, mapC(C.labels), bar.el);
  const panel = bubblePanel('speaking');
  right.append(panel);
  bar.set(C.speaker, ctx.subtitle(C.before));
  await ctx.play(C.before);
  await speakingTurn(ctx, panel, speakCfg(C));
  driver.querySelector('.q-bubble')?.remove();
  bar.set(C.speaker, ctx.subtitle(C.after));
  panelShown(ctx, panel, false); // his answer: the picture has the whole width
  await ctx.play(C.after);
  await closing(ctx, 's75.n.end'); // the narrator with her link line, then 'Continue'
}

export default {
  screens: [partA, checklist, partB, partC],
  /** A lapse restarts the current part. */
  lapse(screen) { return { message: 'Time is up. This part starts again.', target: { screen } }; },
};
