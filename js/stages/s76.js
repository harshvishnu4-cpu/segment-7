// Stage 7.6 — Join Your Ideas: and, but, because. 6 logical screens:
// 1 Sana's call (find + tag the 4 joining words) · 2 teaching pop-up · 3-5 spoken answers · 6 end of call.
import { h, button, once } from '../core/dom.js';
import { S76, sanaTokens } from '../content/s76.js';
import { newFind, findStep, newHint, hintStep } from '../core/machines.js';
import { split, bubblePanel, narrate, feedback, continueButton, img, opening, closing, placeTop } from '../ui/common.js';
import { PATH } from '../content/path.js';
import { speakingTurn } from '../ui/speaking.js';
import { createCall } from '../ui/call.js';
import { CONFIG } from '../config.js';

// ----- Screen 1: Task 1 -----
async function task1(ctx) {
  const T = S76.task1;
  const { left, right } = split(ctx, 'call-layout wide-left');
  const call = createCall(ctx, { name: T.callerName, face: 'sana.avatar', alt: 'Sana', transcript: true, rings: true });
  left.append(call.el);
  const panel = bubblePanel('plain');
  right.append(panel);

  // Sana's words as subtitles under her picture; each word can be highlighted.
  const toks = sanaTokens();
  const targets = toks.filter((t) => t.join).map((t) => t.i);
  const words = toks.map((t) => h('button', { type: 'button', class: 'word', 'aria-pressed': 'false', dataset: { i: t.i, s: t.sentence } }, t.text));
  const sentences = [];
  toks.forEach((t, k) => { (sentences[t.sentence] ||= h('span', { class: 'sana-sentence' })).append(words[k], ' '); });
  const script = h('p', { class: 'sentence sana-script', lang: 'en' }, sentences);
  call.body.append(script);
  const again = button('▶ Listen again', 'btn ghost small');
  call.body.append(h('div', { class: 'row' }, again));

  let locked = true; // no highlighting until the call has been heard
  const set = (w, on) => { if (w.classList.contains('found')) return; w.classList.toggle('marked', on); w.setAttribute('aria-pressed', String(on)); };
  let drag = null;
  script.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.word');
    if (!w || locked) return;
    e.preventDefault();
    drag = { on: !w.classList.contains('marked'), seen: new Set([w]) };
    set(w, drag.on);
    script.setPointerCapture?.(e.pointerId);
  });
  script.addEventListener('pointermove', (e) => { // swipe over words
    if (!drag) return;
    const w = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.word');
    if (w && script.contains(w) && !drag.seen.has(w)) { drag.seen.add(w); set(w, drag.on); }
  });
  const end = () => { drag = null; };
  script.addEventListener('pointerup', end);
  script.addEventListener('pointercancel', end);
  script.addEventListener('click', (e) => { // keyboard alternative: Space or Enter on a word
    const w = e.target.closest('.word');
    if (w && !locked && e.detail === 0) set(w, !w.classList.contains('marked'));
  });

  let playing = false;
  const playCall = async () => {
    if (playing) return;
    playing = true; again.disabled = true; call.speaking(true);
    try { await ctx.play('s76.sana.call'); } catch { /* aborted */ } finally { playing = false; again.disabled = false; call.speaking(false); }
  };
  again.addEventListener('click', playCall);

  await opening(ctx, PATH['7.6'].opening); // the opening scene; then the phone rings
  await call.ring();
  const instruction = h('p', { class: 'instruction' }, T.instruction);
  if (!placeTop(panel, instruction)) panel.append(instruction); // the instruction bar on top (Segment 5)
  await playCall();
  locked = false;

  // --- find the 4 joining words ---
  const msg = h('div', { class: 'choice-feedback', 'aria-live': 'polite' });
  const check = button('Check', 'btn primary');
  panel.append(h('div', { class: 'row end' }, check)); // the feedback shows in the toast
  let find = newFind();
  while (!find.done) {
    await once(check, 'click', ctx.signal);
    const selected = words.filter((w) => w.classList.contains('marked') || w.classList.contains('found')).map((w) => Number(w.dataset.i));
    const step = findStep(find, selected, targets);
    find = step.state;
    step.extra.forEach((i) => { words[i].classList.remove('marked'); words[i].setAttribute('aria-pressed', 'false'); }); // not joining words
    step.found.forEach((i) => { words[i].classList.remove('marked'); words[i].classList.add('found'); });
    script.querySelectorAll('.glow').forEach((s) => s.classList.remove('glow'));
    if (step.outcome === 'all') { msg.replaceChildren(feedback(T.allFound, 'ok')); ctx.toast.show(msg, 'ok'); ctx.hint.disable(); }
    else if (step.outcome === 'hint') {
      step.missing.forEach((i) => sentences[toks[i].sentence].classList.add('glow')); // the sentence with the missed word glows
      msg.replaceChildren(feedback(T.oneMore, 'better')); ctx.toast.show(msg, 'better');
      ctx.hint.enable(() => { ctx.toast.show(msg, 'better'); }); // the glowing sentence is the hint
    } else {
      step.missing.forEach((i) => words[i].classList.add('found', 'revealed')); // highlighted for the learner
      msg.replaceChildren(...step.missing.map((i) => feedback(T.hereItIs(toks[i].join), 'info'))); ctx.toast.show(msg, 'info'); ctx.hint.disable();
    }
  }
  check.parentElement.remove();
  locked = true;

  // --- tag each occurrence independently: add / different / reason ---
  const rows = targets.map((i, n) => {
    const t = toks[i];
    const fb = h('div', { class: 'tag-feedback', 'aria-live': 'polite' });
    const btns = T.tags.map((tag) => h('button', { type: 'button', class: 'tag-btn', dataset: { tag } }, tag));
    const row = h('li', { class: 'tag-row', dataset: { word: t.join, n } },
      h('span', { class: `join-chip j-${t.join}` }, t.join),
      h('span', { class: 'tag-context' }, contextOf(toks, i)),
      h('span', { class: 'tag-buttons', role: 'group', 'aria-label': `What does this ‘${t.join}’ do?` }, btns), fb);
    return { row, btns, fb, t, state: newHint() };
  });
  panel.append(h('ol', { class: 'tag-rows' }, rows.map((r) => r.row)));
  await new Promise((resolve, reject) => {
    ctx.signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })), { once: true });
    for (const r of rows) {
      for (const b of r.btns) {
        b.addEventListener('click', () => {
          if (r.state.done) return;
          const step = hintStep(r.state, b.dataset.tag === r.t.tag);
          r.state = step.state;
          if (step.outcome === 'right') { b.classList.add('right'); r.fb.replaceChildren(feedback(T.tagRight(r.t.join), 'ok')); }
          else if (step.outcome === 'hint') { b.classList.add('tried'); b.disabled = true; r.fb.replaceChildren(feedback(T.tagHint, 'better')); }
          else {
            b.classList.add('tried');
            r.btns.find((x) => x.dataset.tag === r.t.tag).classList.add('right');
            r.fb.replaceChildren(feedback(T.tagReveal(r.t.join), 'info'));
          }
          if (r.state.done) { r.btns.forEach((x) => { x.disabled = true; }); r.row.classList.add('done'); words[r.t.i].dataset.tag = r.t.tag; }
          if (rows.every((x) => x.state.done)) resolve();
        });
      }
    }
  });
  await continueButton(ctx, panel, 'Continue');
}

/** A few words either side of a joining word, so each occurrence can be told apart. */
function contextOf(toks, i) {
  const same = toks.filter((t) => t.sentence === toks[i].sentence);
  const k = same.findIndex((t) => t.i === i);
  const before = same.slice(Math.max(0, k - 2), k).map((t) => t.text).join(' ');
  const after = same.slice(k + 1, k + 3).map((t) => t.text).join(' ');
  return h('span', {}, `… ${before} `, h('b', {}, toks[i].join), ` ${after} …`);
}

// ----- Screen 2: teaching pop-up -----
async function teach(ctx) {
  const card = bubblePanel('teaching');
  card.classList.add('teach-card', 'wide', 'popup');
  card.append(h('ul', { class: 'join-rows' }, S76.teach.rows.map((r) => h('li', { class: `join-row j-${r.word}` },
    h('span', { class: `join-sign j-${r.word}`, role: 'img', 'aria-label': r.signLabel }, r.sign),
    h('span', { class: `join-chip j-${r.word}` }, r.word), h('span', { class: 'join-does' }, '= ' + r.does + ':'), h('span', { class: 'quote' }, `‘${r.example}’`)))));
  ctx.root.append(h('div', { class: 'center-stage' }, card));
  await continueButton(ctx, card, 'Continue', { after: narrate(ctx, 's76.n.teach').catch(() => {}) });
}

// ----- Screens 3-5: Task 2, one card per screen -----
/**
 * The instruction, set so that it can be taken in at a glance: the first sentence is the heading,
 * the rest is plain text, and the three joining words are the coloured chips from the teaching card.
 * The words themselves are the instruction's own.
 */
function taskLines(text) {
  const cut = text.indexOf('. ') + 1;
  const rest = text.slice(cut).trim().split(/‘(and|but|because)’/);
  return h('div', { class: 'answer-task' },
    h('p', { class: 'answer-lead' }, text.slice(0, cut)),
    h('p', { class: 'answer-how' }, rest.map((part, k) => (k % 2 ? h('span', { class: `join-chip j-${part}` }, part) : part))));
}

async function answerCard(ctx, k) {
  const card = S76.task2.cards[k];
  const { left, right } = split(ctx, 'answer-layout');
  // A short conversation: Sana's question on the left, and on the right Ananya's reply still in
  // two pieces, with the place for a joining word between them. Then the mic, to say it.
  left.append(h('div', { class: 'answer-col' },
    h('div', { class: 'answer-thread' },
      h('div', { class: 'ask' },
        h('span', { class: 'face-circle' }, img('sana.avatar', 'Sana')),
        h('p', { class: 'ask-bubble' }, h('span', { class: 'ask-who' }, 'Sana'), ' ', card.questionText)),
      h('div', { class: 'answer-reply' },
        h('span', { class: 'answer-reply-who' }, 'Ananya'),
        h('div', { class: 'idea-cards joined' },
          h('p', { class: 'idea-card' }, card.ideas[0]),
          h('span', { class: 'idea-join', 'aria-hidden': 'true' }, '?'),
          h('p', { class: 'idea-card' }, card.ideas[1]))))));
  const panel = bubblePanel('speaking');
  right.append(panel);
  const task = taskLines(S76.task2.instruction); // the instruction bar on top (Segment 5); the answer box has the typing box or the feedback
  if (!placeTop(panel, task)) panel.append(task);
  await ctx.play(card.question);
  await speakingTurn(ctx, panel, {
    maxSec: CONFIG.micLongSec, ringSec: CONFIG.micLongSec,
    offerTyping: true, hearFirst: true, micOnPicture: 'below',
    check: card.check,
    models: card.models, modelTexts: card.modelTexts, orClip: 'common.orShort', orText: 'Or:',
    labels: { hear: '▶ Hear what you said', next: 'Next' },
    // After the retry, if a ✗ is still there, the reason. (The line before the models was removed:
    // the 'Good ways to say it' button says the same, review of 10 December 2026.)
    summary: ({ ok, canRetry }) => (!ok && !canRetry ? [card.reason] : []),
  });
}

// ----- Screen 6: end of the call -----
async function endOfCall(ctx) {
  const { left, right } = split(ctx, 'call-layout');
  const call = createCall(ctx, { name: 'Sana', face: 'sana.avatar', alt: 'Sana' });
  left.append(call.el);
  call.connect();
  const panel = bubblePanel('plain');
  panel.hidden = true; // the call has the whole width
  right.append(panel);
  await call.say(S76.end.sana);
  call.end();
  await closing(ctx, S76.end.narrator); // the narrator with her link line, then 'Continue'
}

export default {
  screens: [task1, teach, (c) => answerCard(c, 0), (c) => answerCard(c, 1), (c) => answerCard(c, 2), endOfCall],
  /** A lapse restarts that task. */
  lapse(screen) { return { message: 'Time is up. This task starts again.', target: S76.lapseTarget(screen) }; },
};
