// Pick one answer (Segment 5): the question in the instruction bar, tall option cards with A/B/C letters, two tries.
// First wrong: a hint, in the feedback sheet, and the Hint pill in the header (or Swiftee in the sheet) shows it again.
// Second wrong: the answer with the reason.
import { h, button, icon } from '../core/dom.js';
import { abortError } from '../core/clock.js';
import { newHint, hintStep } from '../core/machines.js';
import { feedback, placeTop } from './common.js';

/**
 * cfg: question (shown above the cards) or label (only read out), help (the line under the question,
 *      default 'Tap one answer.'; false for none), showKeys (default true), options [{key, label | node}],
 *      correct, right, hint(key) -> text, reveal, layout ('numbers' | 'words'),
 *      onOutcome(outcome, key) (optional async hook, e.g. to glow clue words or play a reply),
 *      onHint(key) (optional: the Hint pill was tapped, e.g. to glow the clue words again),
 *      tryAgain (bool: after a hint, the cards unlock only when 'Try again' is tapped)
 * Resolves { wrong, picked } once the task is finished (right, or answer revealed).
 */
/** A, B, C by position (an option's key may be a word, such as 'five'). */
const letter = (key, options) => 'ABCDEFG'[options.findIndex((o) => o.key === key)] || String(key).toUpperCase();

export function choiceTask(ctx, host, cfg) {
  return new Promise((resolve, reject) => {
    let state = newHint();
    let busy = false;
    const msg = h('div', { class: 'choice-feedback', 'aria-live': 'polite' });
    const cards = cfg.options.map((o) => {
      const btn = h('button', { type: 'button', class: 'card-option', dataset: { key: o.key } },
        cfg.showKeys !== false ? h('span', { class: 'option-key' }, letter(o.key, cfg.options)) : null, // A, B, C
        h('span', { class: 'option-text' }, o.node || o.label),
        h('span', { class: 'option-mark', 'aria-hidden': 'true' }));
      btn.addEventListener('click', () => pick(o.key, btn));
      return btn;
    });
    const group = h('div', { class: `options ${cfg.layout || ''}`, role: 'group', 'aria-label': cfg.question || cfg.label || 'Choose one' }, cards);
    const help = cfg.help !== false ? h('p', { class: 'help-line' }, cfg.help || 'Tap one answer.') : null;
    host.append(help || '', group);
    // the question goes in the instruction bar on top of the screen (Segment 5), or above the cards where there is none
    if (cfg.question) { const q = h('p', { class: 'question' }, cfg.question); if (!placeTop(group, q)) (help || group).before(q); }
    // The feedback shows in the toast at the top of the screen (or under the cards where there is none).
    const say = (tone, ...nodes) => { msg.replaceChildren(...nodes); if (ctx.toast) ctx.toast.show(msg, tone); else if (!msg.isConnected) host.append(msg); };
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
          ctx.hint?.disable();
          say('ok', feedback(cfg.right, 'ok'));
          await cfg.onOutcome?.('right', key);
          return resolve({ wrong: state.wrong, picked: key });
        }
        mark(btn, 'tried', 'cross');
        if (step.outcome === 'hint') {
          const hintText = cfg.hint(key);
          say('better', feedback(hintText, 'better'));
          ctx.hint?.enable(() => { say('better', feedback(hintText, 'better')); cfg.onHint?.(key); }); // the Hint pill shows the hint again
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
        ctx.hint?.disable();
        say('info', feedback(cfg.reveal, 'info'));
        await cfg.onOutcome?.('reveal', key);
        resolve({ wrong: state.wrong, picked: key });
      } catch (e) { reject(e); }
    }
  });
}
