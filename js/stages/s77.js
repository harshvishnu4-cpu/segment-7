// Stage 7.7 — Write It Joined. 5 logical screens: four chat replies with inline checks, then
// the Room 12 end card. There is no Compare screen: each reply gets its own check and model.
import { h, button, icon, once } from '../core/dom.js';
import { S77, sendEnabled, liveChecklist } from '../content/s77.js';
import { newReply, replyStep } from '../core/machines.js';
import { allOk } from '../core/checks.js';
import { bubblePanel, narrate, checkList, feedback, continueButton, img, panelShown, opening, placeTop } from '../ui/common.js';
import { PATH } from '../content/path.js';

const bubble = (who, text) => h('li', { class: `msg ${who}` },
  who === 'sana' ? h('span', { class: 'msg-avatar' }, img('sana.avatar', 'Sana')) : null,
  h('span', { class: 'msg-bubble' }, text));

async function replyScreen(ctx, k) {
  const R = S77.replies[k];
  const saved = ctx.store.replies();

  // ----- messaging-app style screen -----
  const thread = h('ol', { class: 'thread', 'aria-label': 'Messages with Sana' });
  for (let j = 0; j < k; j++) { // earlier replies stay in the chat
    const prev = S77.replies[j];
    thread.append(bubble('sana', prev.sana));
    if (saved[prev.id]?.text) thread.append(bubble('me', saved[prev.id].text), bubble('sana', prev.sanaAnswer));
  }
  thread.append(bubble('sana', R.sana));
  const ideas = h('div', { class: 'idea-cards' }, R.ideas.map((t) => h('p', { class: 'idea-card' }, t)));
  const box = h('textarea', { class: 'compose-input', rows: '2', placeholder: 'Type a message', 'aria-label': 'Your reply to Sana', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const send = h('button', { type: 'button', class: 'send', 'aria-disabled': 'true', 'aria-label': 'Send' }, icon('send'));
  const circles = Object.entries(S77.checklist).map(([key, label]) => h('li', { class: 'live', dataset: { key } }, h('span', { class: 'live-dot', 'aria-hidden': 'true' }), h('span', {}, label), h('span', { class: 'sr-only live-state' }, ': not yet')));
  const sendMsg = h('p', { class: 'send-msg', 'aria-live': 'polite' });
  const compose = h('div', { class: 'compose' }, h('div', { class: 'compose-row' }, box, send), h('ul', { class: 'live-list', 'aria-label': 'Checklist' }, circles), sendMsg);
  // The instruction is shown with the first reply only (review of 10 December 2026).
  const instruction = k === 0 ? h('p', { class: 'instruction' }, S77.instruction) : null;
  const task = h('div', { class: 'reply-task' }, ideas);
  const chat = h('section', { class: 'chat' },
    h('header', { class: 'chat-head' }, icon('back', 'chat-back'), h('span', { class: 'msg-avatar' }, img('sana.avatar', '')), h('span', { class: 'chat-name' }, S77.contact)),
    h('div', { class: 'chat-scroll' }, thread), compose);
  const panel = bubblePanel('plain');
  panel.classList.add('check-panel');
  panel.append(task); // the question card: the two ideas and (with the first reply) the instruction
  ctx.root.append(h('div', { class: 'split chat-layout' }, h('section', { class: 'pane pane-visual' }, chat), h('section', { class: 'pane pane-panel' }, panel)));
  if (instruction && !placeTop(panel, instruction)) task.append(instruction); // the instruction bar on top (Segment 5)
  const scrollDown = () => { const s = chat.querySelector('.chat-scroll'); s.scrollTop = s.scrollHeight; };

  const refresh = () => {
    const live = liveChecklist(box.value);
    for (const c of circles) {
      const on = live[c.dataset.key];
      c.classList.toggle('on', on);
      c.querySelector('.live-state').textContent = on ? ': done' : ': not yet';
    }
    const ok = sendEnabled(box.value);
    send.setAttribute('aria-disabled', String(!ok)); // stays clickable so the reason can be shown
    send.classList.toggle('ready', ok);
    if (ok) sendMsg.textContent = '';
  };
  box.addEventListener('input', refresh);
  box.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send.click(); } });
  if (k === 0) await opening(ctx, PATH['7.7'].opening); // the opening scene
  scrollDown();
  box.focus({ preventScroll: true });

  // ----- send, check, (edit and send again), model -----
  let state = newReply();
  let mine = null;
  let busy = false;
  while (!state.done) {
    await once(send, 'click', ctx.signal);
    if (busy) continue;
    const text = box.value.trim();
    if (!sendEnabled(text)) { sendMsg.textContent = S77.sendDisabledText; continue; } // Send tapped while disabled
    busy = true;
    mine?.remove();
    mine = bubble('me', text); // the reply moves into the chat
    thread.append(mine);
    const lines = R.check(text);
    const step = replyStep(state, allOk(lines));
    state = step.state;
    ctx.store.saveReply(R.id, { text, tries: state.sends }); // kept on the device only, also if the timer lapses
    clearGlow();
    panel.replaceChildren(task, h('h2', { class: 'panel-title' }, 'Check your reply'), h('p', { class: 'you-said' }, 'You wrote: ', h('q', {}, text)), checkList(lines));
    panelShown(ctx, panel, true);
    if (step.outcome === 'revise') {
      // First try with a ✗: the reason is shown and the wrong or missing part glows.
      for (const l of lines.filter((x) => !x.ok)) glow(l.part);
      panel.append(feedback('Change your reply and send it again.', 'info'));
      box.focus({ preventScroll: true });
      busy = false;
    } else {
      box.value = ''; refresh();
      compose.inert = true; compose.classList.add('sent');
      task.hidden = true;
      if (step.outcome === 'model') panel.append(h('p', { class: 'model-head' }, S77.hereIsOne), h('p', { class: 'model-line' }, h('span', { class: 'quote' }, `“${R.model}”`)), feedback(R.reason, 'info'));
      else panel.append(h('p', { class: 'model-head' }, S77.oneGoodWay), h('p', { class: 'model-line' }, h('span', { class: 'quote' }, `“${R.model}”`)));
      panel.append(h('p', { class: 'under-model' }, S77.canBeDifferent));
    }
    scrollDown();
  }
  await ctx.wait(700);
  thread.append(bubble('sana', R.sanaAnswer)); // then Sana answers
  scrollDown();
  await continueButton(ctx, panel, 'Continue');

  function glow(part) {
    if (part === 'ideas') ideas.classList.add('glow');
    const key = part === 'ideas' ? null : part === 'joining' ? 'joining' : part;
    circles.filter((c) => c.dataset.key === key).forEach((c) => c.classList.add('glow'));
    if (part === 'joining' || part === 'capital' || part === 'stop') box.classList.add('glow');
  }
  function clearGlow() {
    ideas.classList.remove('glow'); box.classList.remove('glow');
    circles.forEach((c) => c.classList.remove('glow'));
  }
}

// ----- Screen 5: end card -----
async function endCard(ctx) {
  const E = S77.end;
  const card = h('div', { class: 'end-card' },
    h('figure', { class: 'scene' }, img(E.image, E.alt, 'scene-img')),
    h('div', { class: 'end-text' }, h('p', { class: 'end-line' }, E.text), h('p', { class: 'end-next' }, E.next)));
  ctx.root.append(card);
  await continueButton(ctx, card.lastChild, 'Continue', { after: narrate(ctx, 's77.n.end').catch(() => {}) });
}

export default {
  screens: [(c) => replyScreen(c, 0), (c) => replyScreen(c, 1), (c) => replyScreen(c, 2), (c) => replyScreen(c, 3), endCard],
  /**
   * If the countdown reaches 0, the replies already sent are kept. The learner may keep writing
   * (a fresh 10-minute timer) or finish at the end card. (Engineering default, see README.)
   */
  lapse(screen) {
    if (screen === 4) return { message: 'Time is up. Your replies are saved.', keep: true, finishScreen: 4, restartSec: 600 };
    return { message: 'Time is up. Your replies are saved.', keep: true, finishScreen: 4, restartSec: 600 };
  },
};
