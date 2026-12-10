// Tap-one-card tasks with the hint rule:
// first try no hint · first wrong: a hint · second wrong: the answer with the reason.
import { h, button, icon } from '../core/dom.js';
import { abortError } from '../core/clock.js';
import { newHint, hintStep } from '../core/machines.js';
import { feedback, useFoot } from './common.js';

/**
 * cfg: question (shown above the cards) or label (only read out), options [{key, label | node}],
 *      correct, right, hint(key) -> text, reveal, layout ('numbers' | 'words'),
 *      onOutcome(outcome, key) (optional async hook, e.g. to glow clue words or play a reply),
 *      tryAgain (bool: after a hint, the cards unlock only when 'Try again' is tapped)
 * Resolves { wrong, picked } once the task is finished (right, or answer revealed).
 */
export function choiceTask(ctx, host, cfg) {
  return new Promise((resolve, reject) => {
    let state = newHint();
    let busy = false;
    const msg = h('div', { class: 'choice-feedback', 'aria-live': 'polite' });
    const cards = cfg.options.map((o) => {
      const btn = h('button', { type: 'button', class: 'card-option', dataset: { key: o.key } },
        cfg.showKeys ? h('span', { class: 'option-key' }, o.key.toUpperCase()) : null, // A, B, C
        h('span', { class: 'option-text' }, o.node || o.label),
        h('span', { class: 'option-mark', 'aria-hidden': 'true' }));
      btn.addEventListener('click', () => pick(o.key, btn));
      return btn;
    });
    const group = h('div', { class: `options ${cfg.layout || ''}`, role: 'group', 'aria-label': cfg.question || cfg.label || 'Choose one' }, cards);
    if (cfg.question) host.append(h('p', { class: 'question' }, cfg.question));
    host.append(group);
    (useFoot(host) || host).append(msg); // the feedback bar at the bottom of the screen, where there is one
    ctx.signal.addEventListener('abort', () => reject(abortError()), { once: true });

    const lock = (on) => cards.forEach((c) => { c.disabled = on || c.classList.contains('tried'); });
    const mark = (btn, cls, name) => { btn.classList.add(cls); btn.querySelector('.option-mark').replaceChildren(icon(name, 'check-mark')); };

    async function pick(key, btn) {
      if (busy || state.done || ctx.signal.aborted) return;
      busy = true; lock(true); // no duplicate submissions while feedback or audio is in progress
      const step = hintStep(state, key === cfg.correct);
      state = step.state;
      try {
        if (step.outcome === 'right') {
          mark(btn, 'right', 'check');
          msg.replaceChildren(feedback(cfg.right, 'ok'));
          await cfg.onOutcome?.('right', key);
          return resolve({ wrong: state.wrong, picked: key });
        }
        mark(btn, 'tried', 'cross');
        if (step.outcome === 'hint') {
          msg.replaceChildren(feedback(cfg.hint(key), 'better'));
          await cfg.onOutcome?.('hint', key);
          if (cfg.tryAgain) {
            const again = button('Try again', 'btn');
            msg.append(h('div', { class: 'row' }, again));
            again.focus({ preventScroll: true });
            again.scrollIntoView({ block: 'nearest' }); // the button must not stay below the fold
            await new Promise((r) => again.addEventListener('click', r, { once: true }));
            again.remove();
          }
          busy = false; lock(false);
          return;
        }
        // second wrong: show the answer with the reason
        const rightBtn = cards.find((c) => c.dataset.key === cfg.correct);
        mark(rightBtn, 'right', 'check');
        msg.replaceChildren(feedback(cfg.reveal, 'info'));
        await cfg.onOutcome?.('reveal', key);
        resolve({ wrong: state.wrong, picked: key });
      } catch (e) { reject(e); }
    }
  });
}
