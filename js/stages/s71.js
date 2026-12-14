// Stage 7.1 — Meet Meera. 5 logical screens:
// 1-3 guided video stops · 4 teaching card · 5 full four-turn run with deferred checks + bridge.
import { h, button, firstClick } from '../core/dom.js';
import { S71 } from '../content/s71.js';
import { split, bubblePanel, narrate, narrateShown, checkList, feedback, stepList, continueButton, quote, panelShown, opening } from '../ui/common.js';
import { PATH } from '../content/path.js';
import { speakingTurn } from '../ui/speaking.js';
import { createStoryboard } from '../ui/storyboard.js';

const SB = S71.storyboard;

function stage(ctx) {
  const { left, right } = split(ctx, 'video-layout');
  const sb = createStoryboard(ctx, SB);
  left.append(sb.el);
  const panel = bubblePanel('speaking');
  right.append(panel);
  return { sb, panel };
}

/** Run 1: one coached stop. `lead` is played first, then the video freezes and the learner speaks. */
async function coachedStop(ctx, index, lead, { narrator = false, tail = null } = {}) {
  const { sb, panel } = stage(ctx);
  const stop = S71.stops[index];
  panel.hidden = true; // the picture has the whole frame while the narrator speaks and the video plays
  sb.show(lead[0]);
  if (narrator) await opening(ctx, PATH['7.1'].opening); // the opening scene; the timer starts when it is over
  await sb.play(lead);
  sb.freeze(true);
  panelShown(ctx, panel, true); // frozen at the stop: the video on the left, the instruction panel slides in on the right
  await speakingTurn(ctx, panel, {
    instruction: stop.instruction,
    autoOpen: true, micOnPicture: true,
    check: stop.check,
    models: stop.models, modelTexts: stop.modelTexts, orClip: 'common.or', orText: 'Or you can say:',
    allOkText: S71.allOkText, underModel: S71.underModel,
    silent1: S71.silent1, silent2: S71.silent2,
  });
  sb.freeze(false);
  // The panel slides away and the picture takes the whole frame again before anything else
  // happens, so the next screen opens on exactly the picture this one ends on.
  await panelShown(ctx, panel, false);
  if (tail) await sb.play(tail); // after Stop 3, 'Continue' plays the video to the end
}

async function teachingCard(ctx) {
  const card = bubblePanel('teaching');
  card.classList.add('teach-card');
  const c = S71.card;
  card.append(
    h('h2', {}, c.title),
    stepList(c.steps),
    h('p', { class: 'then-line' }, h('span', { class: 'step-head' }, c.then.head), c.then.quote ? [' ', quote(c.then.quote)] : null));
  ctx.root.append(h('div', { class: 'center-stage' }, card));
  await continueButton(ctx, card, 'Continue', { after: narrate(ctx, 's71.n.teach').catch(() => {}) });
}

/** Run 2: 'Now you are Ananya'. Four turns, no hints and no feedback until the results panel. */
async function fullRun(ctx) {
  const { sb, panel } = stage(ctx);
  const R = S71.run2;
  const turns = [];
  const lead = [['open', 'approach'], ['m-fast'], ['m-slow'], ['m-right']];
  const heading = h('h2', { class: 'panel-title' }, R.title);

  async function takeTurn(k) {
    sb.show(k === 3 ? 'm-right' : lead[k][lead[k].length - 1]);
    sb.freeze(true);
    panel.replaceChildren(heading);
    const res = await speakingTurn(ctx, panel, {
      instruction: R.turns[k].instruction,
      autoOpen: true, micOnPicture: true, deferFeedback: true, retries: 0,
      check: R.turns[k].check, models: [], modelTexts: [],
      silent1: S71.silent1,
    });
    // A silent turn stays empty: the learner always moves on, and may redo one turn later.
    turns[k] = { text: res.text, blob: res.blob, lines: res.text ? [...res.lines, ...(res.delivery || [])] : R.turns[k].check('') };
    sb.freeze(false);
  }

  sb.show('open');
  panel.replaceChildren(heading);
  await narrate(ctx, R.watch).catch(() => {}); // 'Watch. The video stops when it is your turn.'
  for (let k = 0; k < 4; k++) {
    panel.replaceChildren(heading);
    await sb.play(lead[k], { ananya: 'skip' });
    await takeTurn(k);
  }
  panel.replaceChildren(heading);
  await sb.play(['m-come', 'walk']);

  // ----- results panel, on the same screen -----
  let retryUsed = false;
  for (;;) {
    const hearRun = button('▶ Hear your run', 'btn ghost');
    const goodRun = button('▶ One good way (Ananya\'s run)', 'btn ghost');
    const next = button('Continue', 'btn primary');
    const retryBtns = {};
    const rows = turns.map((t, k) => {
      const retry = retryUsed ? null : button('Try again', 'btn small');
      if (retry) { retry.setAttribute('aria-label', `Try turn ${k + 1} again`); retryBtns['retry' + k] = retry; }
      return h('li', { class: 'result-row' },
        h('p', { class: 'you-said' }, h('span', { class: 'turn-no' }, `${k + 1}`), ' You said: ', h('q', {}, t.text || '…')),
        checkList(t.lines), retry);
    });
    panel.replaceChildren(heading, feedback(R.resultsIntro), h('ol', { class: 'results' }, rows),
      h('div', { class: 'row' }, hearRun, goodRun), h('div', { class: 'row end' }, next));
    const all = SB.map((s) => s.id);
    let busy = false;
    const replay = (btn, opts) => btn.addEventListener('click', async () => {
      if (busy) return;
      busy = true; hearRun.disabled = goodRun.disabled = true;
      try { await sb.play(all, opts); } catch { /* aborted */ } finally { busy = false; hearRun.disabled = goodRun.disabled = false; }
    });
    replay(hearRun, { ananya: 'learner', turns }); // the video with the learner's voice in Ananya's turns
    replay(goodRun, { ananya: 'voice' });          // the video with Ananya's voice
    const key = await firstClick({ next, ...retryBtns }, ctx.signal);
    ctx.media.stop();
    if (key === 'next') break;
    retryUsed = true; // 'Try again' for any one turn: the video jumps to that stop and the check runs again
    await takeTurn(Number(key.replace('retry', '')));
  }

  // End: the narrator on screen with the link line to 7.2, then 'Continue'.
  panel.replaceChildren(heading);
  await continueButton(ctx, panel, 'Continue', { after: narrateShown(ctx, panel, 's71.n.end').catch(() => {}) });
}

export default {
  screens: [
    (ctx) => coachedStop(ctx, 0, ['open', 'approach'], { narrator: true }),
    (ctx) => coachedStop(ctx, 1, ['m-fast']),
    (ctx) => coachedStop(ctx, 2, ['m-slow'], { tail: ['m-right', 'a4', 'm-come', 'walk'] }),
    teachingCard,
    fullRun,
  ],
  /** A lapse restarts the video from the beginning (of the run the learner is in). */
  lapse(screen) {
    return { message: 'Time is up. The video starts again from the beginning.', target: { screen: screen <= 2 ? 0 : screen } };
  },
};
