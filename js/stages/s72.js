// Stage 7.2 — Ask Before You Guess. 5 logical screens:
// 1 intro · 2 Scene A ask · 3 Scene A answer · 4 teaching card · 5 Scenes B, C, D (ask + answer each).
import { h, button, icon, once } from '../core/dom.js';
import { S72 } from '../content/s72.js';
import { split, bubblePanel, narrate, feedback, continueButton, img, cssUrl, quote } from '../ui/common.js';
import { speakingTurn } from '../ui/speaking.js';
import { choiceTask } from '../ui/choice.js';

function scene(ctx, key) {
  const sc = S72.scenes[key];
  const { left, right } = split(ctx);
  const audioBtn = h('button', { type: 'button', class: 'audio-chip', disabled: true });
  left.append(h('figure', { class: 'scene', style: `--pic:${cssUrl(sc.image)}` }, img(sc.image, sc.alt, 'scene-img'), h('figcaption', { class: 'scene-audio' }, h('span', { class: 'scene-who' }, sc.speaker), audioBtn)));
  const panel = bubblePanel('speaking');
  right.append(panel);
  return { sc, panel, audioBtn };
}

/** Ask step: the fast audio plays once by itself (no replay), then the learner asks. */
async function ask(ctx, key) {
  const { sc, panel, audioBtn } = scene(ctx, key);
  audioBtn.replaceChildren(icon('speaker'), h('span', { class: 'chip-label' }, 'fast'));
  audioBtn.setAttribute('aria-label', 'Fast version. It plays once.');
  audioBtn.classList.add('playing');
  await ctx.play(sc.fast);
  audioBtn.classList.remove('playing');
  audioBtn.classList.add('spent'); // the fast version cannot be replayed: that is the point of the task
  audioBtn.setAttribute('aria-label', 'Fast version, played once. It cannot be replayed.');
  const res = await speakingTurn(ctx, panel, {
    instruction: sc.instruction,
    autoOpen: true, micOnPicture: true, skip: true,
    check: sc.check,
    models: sc.models, modelTexts: sc.modelTexts, orClip: 'common.or', orText: 'Or you can say:',
    allOkText: S72.allOkText, underModel: S72.underModel,
    silent1: S72.silent1, silent2: S72.silent2,
  });
  return res.outcome;
}

/** Answer step: the slow version unlocks (replayable), then one question with 3 answer cards. */
async function answer(ctx, key, outcome) {
  const { sc, panel, audioBtn } = scene(ctx, key);
  const a = sc.answer;
  panel.dataset.kind = 'Listening';
  panel.className = 'bubble-panel kind-listening';
  audioBtn.replaceChildren(icon('tortoise'), h('span', { class: 'chip-label' }, 'slow'));
  audioBtn.setAttribute('aria-label', 'Play the slow version again');
  audioBtn.classList.add('slow');
  // Skip still unlocks the slow version, with a nudge to ask next time.
  panel.append(feedback(outcome === 'skipped' ? S72.skipText : S72.thenText, outcome === 'skipped' ? 'better' : 'ok'));
  let playing = false;
  const playSlow = async () => {
    if (playing) return;
    playing = true; audioBtn.classList.add('playing');
    try { await ctx.play(sc.slow); } catch { /* aborted */ } finally { playing = false; audioBtn.classList.remove('playing'); }
  };
  audioBtn.disabled = false;
  audioBtn.addEventListener('click', playSlow);
  const first = playSlow(); // plays once by itself; the cards are open straight away
  await choiceTask(ctx, panel, {
    question: a.question, layout: a.options.every((o) => /^\d+$/.test(o)) ? 'numbers' : 'numbers spelled', // digits, or numbers in words
    options: a.options.map((o) => ({ key: o, label: o })),
    correct: a.correct, right: a.right, hint: (k) => a.hint[k], reveal: a.reveal,
  });
  await first;
  await continueButton(ctx, panel, 'Continue');
}

export default {
  screens: [
    // Screen 1: intro, the narrator on screen beside the chemist picture
    async (ctx) => {
      // The chemist picture has the whole frame, with the title and 'Start' on a low card. The
      // narrator stands beside this picture on her context screen, then the camera zooms into it.
      const sc = S72.scenes.A;
      const start = button('Start', 'btn primary big');
      ctx.root.append(h('div', { class: 'intro-scene' },
        h('figure', { class: 'scene' }, img(sc.image, sc.alt, 'scene-img')),
        h('div', { class: 'intro-low' }, h('h2', { class: 'panel-title' }, S72.title), start)));
      narrate(ctx, 's72.n.intro').catch(() => {});
      await once(start, 'click', ctx.signal);
      ctx.media.stop();
    },
    // Screen 2: Scene A, ask
    async (ctx) => { ctx.state.outcomeA = await ask(ctx, 'A'); },
    // Screen 3: Scene A, answer
    (ctx) => answer(ctx, 'A', ctx.state.outcomeA),
    // Screen 4: teaching card (after Scene A): three speech bubbles
    async (ctx) => {
      const card = bubblePanel('teaching');
      card.classList.add('teach-card', 'wide');
      card.append(h('h2', {}, S72.card.title),
        h('ul', { class: 'ways' }, S72.card.ways.map((w) => h('li', { class: 'way' },
          img(w.image, w.alt, 'way-bubble'),
          h('span', { class: 'step-head' }, w.head), quote(w.quote),
          w.tag ? h('span', { class: 'did-tag' }, w.tag) : null))));
      ctx.root.append(h('div', { class: 'center-stage' }, card));
      await continueButton(ctx, card, 'Continue', { after: narrate(ctx, 's72.n.card').catch(() => {}) });
    },
    // Screen 5: Scenes B, C and D, each with its own ask and answer
    async (ctx, sub) => {
      const order = ['B', 'C', 'D'];
      for (const key of order.slice(Math.max(0, order.indexOf(sub || 'B')))) {
        ctx.setSub(key);
        const outcome = await ask(ctx, key);
        await answer(ctx, key, outcome);
      }
      // End of the stage: narrator link line, then Continue
      const card = bubblePanel('plain');
      ctx.root.replaceChildren(h('div', { class: 'center-stage' }, card));
      await continueButton(ctx, card, 'Continue', { after: narrate(ctx, 's72.n.end').catch(() => {}) });
    },
  ],
  /** A lapse restarts that scene only. */
  lapse(screen, sub) {
    return { message: 'Time is up. This scene starts again.', target: S72.lapseTarget(screen, sub), restartSec: S72.sceneLimitSec };
  },
};
