// Stage 7.3 — Speak in the Gap. 6 logical screens:
// 1 intro · 2 Call A gap 1 · 3 Call A gap 2 · 4 teaching card · 5 Call B · 6 Call C + bridge.
import { h, button, once, firstClick } from '../core/dom.js';
import { S73 } from '../content/s73.js';
import { split, bubblePanel, narrate, feedback, stepList, continueButton, learnerLine, img, panelShown } from '../ui/common.js';
import { speakingTurn } from '../ui/speaking.js';
import { createCall } from '../ui/call.js';

function callScreen(ctx, key) {
  const c = S73.calls[key];
  const { left, right } = split(ctx, 'call-layout');
  const call = createCall(ctx, { name: c.name, face: c.face, alt: c.alt });
  left.append(call.el);
  const panel = bubblePanel('speaking');
  panel.hidden = true;
  right.append(panel);
  call.connect();
  return { c, call, panel };
}

/** The call pauses at the gap (it does not go on by itself) and the learner speaks. */
async function gap(ctx, c, call, panel, g) {
  call.hold(true);
  panel.replaceChildren();
  panelShown(ctx, panel, true);
  const gapDef = c.gaps[g];
  const res = await speakingTurn(ctx, panel, {
    instruction: gapDef.instruction,
    autoOpen: true, micOnPicture: true,
    check: gapDef.check,
    models: gapDef.models, modelTexts: gapDef.modelTexts, orClip: 'common.or', orText: 'Or you can say:',
    labels: { next: 'Continue the call' },
    allOkText: S73.allOkText, underModel: S73.underModel,
    silent1: S73.silent1, silent2: S73.silent2,
  });
  call.hold(false);
  panelShown(ctx, panel, false);
  return { text: res.text, blob: res.blob };
}

/** After each call: optional '▶ Listen to your call' (the whole call with the learner's voice in the gaps). */
async function afterCall(ctx, c, call, panel, turns, { bridge = null } = {}) {
  call.end();
  panel.className = 'bubble-panel kind-plain';
  delete panel.dataset.kind;
  const listen = button('▶ Listen to your call', 'btn ghost');
  const next = button('Continue', 'btn primary');
  panel.replaceChildren(feedback(S73.afterCall), h('div', { class: 'row' }, listen), h('div', { class: 'row end' }, next));
  panelShown(ctx, panel, true);
  let busy = false;
  listen.addEventListener('click', async () => {
    if (busy) return;
    busy = true; listen.disabled = true;
    try {
      await call.say(c.lines[0]);
      await learnerLine(ctx, turns[0], call.bar);
      await call.say(c.lines[1]);
      await learnerLine(ctx, turns[1], call.bar);
      await call.say(c.lines[2]);
    } catch { /* aborted */ } finally { busy = false; listen.disabled = false; }
  });
  if (bridge) { // end of the stage: the narrator on screen with the link line, then 'Continue'
    next.disabled = true;
    await narrate(ctx, bridge).catch(() => {});
    next.disabled = false;
  }
  await once(next, 'click', ctx.signal);
  ctx.media.stop();
}

async function wholeCall(ctx, key, opts) {
  const { c, call, panel } = callScreen(ctx, key);
  const turns = [];
  await call.say(c.lines[0]);
  turns[0] = await gap(ctx, c, call, panel, 0);
  await call.say(c.lines[1]);
  turns[1] = await gap(ctx, c, call, panel, 1);
  await call.say(c.lines[2]);
  await afterCall(ctx, c, call, panel, turns, opts);
}

export default {
  screens: [
    // Screen 1: intro, the narrator on screen with the three faces in small circles
    async (ctx) => {
      const card = bubblePanel('plain');
      card.classList.add('intro-card');
      const start = button('Start', 'btn primary');
      card.append(h('h2', { class: 'panel-title' }, S73.title),
        h('ul', { class: 'faces' }, Object.values(S73.calls).map((c) => h('li', {}, h('span', { class: 'face-circle' }, img(c.face, c.alt)), h('span', {}, c.name)))),
        h('div', { class: 'row end' }, start));
      ctx.root.append(h('div', { class: 'center-stage' }, card));
      narrate(ctx, 's73.n.intro').catch(() => {});
      await once(start, 'click', ctx.signal);
      ctx.media.stop();
    },
    // Screen 2: Call A, gap 1 (ask for the time again)
    async (ctx) => {
      const { c, call, panel } = callScreen(ctx, 'A');
      await call.say(c.lines[0]);
      ctx.state.callA = [await gap(ctx, c, call, panel, 0)];
    },
    // Screen 3: Call A, gap 2 (say the day and the time back), then the optional replay
    async (ctx) => {
      const { c, call, panel } = callScreen(ctx, 'A');
      const turns = ctx.state.callA || [{ text: '', blob: null }];
      await call.say(c.lines[1]);
      turns[1] = await gap(ctx, c, call, panel, 1);
      await call.say(c.lines[2]);
      await afterCall(ctx, c, call, panel, turns);
    },
    // Screen 4: teaching card (after Call A)
    async (ctx) => {
      const card = bubblePanel('teaching');
      card.classList.add('teach-card');
      card.append(h('h2', {}, S73.card.title), stepList(S73.card.steps), h('p', { class: 'then-line' }, S73.card.foot));
      ctx.root.append(h('div', { class: 'center-stage' }, card));
      await continueButton(ctx, card, 'Continue', { after: narrate(ctx, 's73.n.card').catch(() => {}) });
    },
    // Screen 5: Call B (supervisor)
    (ctx) => wholeCall(ctx, 'B'),
    // Screen 6: Call C (neighbour), then the narrator's link line to 7.4
    (ctx) => wholeCall(ctx, 'C', { bridge: 's73.n.end' }),
  ],
  /** A lapse restarts that call only. */
  lapse(screen) {
    return { message: 'Time is up. This call starts again.', target: S73.lapseTarget(screen), restartSec: S73.callLimitSec };
  },
};
