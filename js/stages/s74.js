// Stage 7.4 — Words Around the Word. 7 logical screens:
// 1 Sentence 1 · 2 teaching pop-up · 3-6 Sentences 2-5 · 7 ten flip cards.
import { h, button, icon, once } from '../core/dom.js';
import { S74, sentenceTokens } from '../content/s74.js';
import { split, bubblePanel, narrate, continueButton, img } from '../ui/common.js';
import { choiceTask } from '../ui/choice.js';
import { gsap, motionOff } from '../core/motion.js';

/**
 * Sentence with highlightable words. Pointer: press and drag across words (mouse, pen or
 * finger). Keyboard: Tab to a word, Space or Enter toggles it. Highlighting is optional and
 * any highlight is accepted.
 */
function highlightSentence(s, { readonly = false } = {}) {
  const toks = sentenceTokens(s);
  const words = toks.map((t) => h(readonly ? 'span' : 'button', {
    ...(readonly ? {} : { type: 'button', 'aria-pressed': 'false' }),
    class: `word${t.bold ? ' new-word' : ''}${t.clue ? ' is-clue' : ''}`, dataset: { i: t.i },
  }, t.text));
  const el = h('p', { class: 'sentence', lang: 'en' }, words.flatMap((w) => [w, ' ']));
  if (readonly) return { el, words };

  const set = (w, on) => { w.classList.toggle('marked', on); w.setAttribute('aria-pressed', String(on)); };
  let drag = null; // { on: boolean, seen: Set }
  const wordAt = (x, y) => document.elementFromPoint(x, y)?.closest?.('.word');
  el.addEventListener('pointerdown', (e) => {
    const w = e.target.closest('.word');
    if (!w) return;
    e.preventDefault();
    drag = { on: !w.classList.contains('marked'), seen: new Set([w]) };
    set(w, drag.on);
    el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const w = wordAt(e.clientX, e.clientY);
    if (w && el.contains(w) && !drag.seen.has(w)) { drag.seen.add(w); set(w, drag.on); }
  });
  const end = () => { drag = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // Keyboard alternative (click events from the keyboard have detail === 0)
  el.addEventListener('click', (e) => {
    const w = e.target.closest('.word');
    if (w && e.detail === 0) set(w, !w.classList.contains('marked'));
  });
  return { el, words, glow() { el.classList.add('glow-clues'); }, showClues() { el.classList.add('show-clues'); } };
}

async function sentenceScreen(ctx, index) {
  const s = S74.sentences[index];
  const { left, right } = split(ctx, 'sentence-layout');
  const sent = highlightSentence(s);
  const read = h('button', { type: 'button', class: 'icon-btn read-btn', 'aria-label': 'Hear the sentence' }, icon('speaker'));
  let reading = false;
  read.addEventListener('click', async () => {
    if (reading) return;
    reading = true; read.classList.add('playing');
    try { await ctx.play(s.clip); } catch { /* aborted */ } finally { reading = false; read.classList.remove('playing'); }
  });
  // One line above the sentence: find the clue words, and the question (review of 10 December 2026).
  left.append(h('div', { class: 'sentence-card' }, sent.el, h('div', { class: 'row between' }, h('p', { class: 'help prompt' }, s.prompt), read)));
  const panel = bubblePanel('plain');
  right.append(panel);
  // The task is drawn first, so the narrator's picture box shows it; it cannot be used until she has finished.
  const task = choiceTask(ctx, panel, {
    label: s.prompt, showKeys: true,
    options: s.options.map((o) => ({ key: o.key, label: o.text })),
    correct: s.correct, right: s.right, hint: () => s.hint, reveal: s.reveal,
    onOutcome: (outcome) => {
      if (outcome === 'hint') sent.glow();   // after the first wrong tap, the clue words glow
      else sent.showClues();                  // the expected clue words are shown after the answer
    },
  });
  task.catch(() => {});
  if (index === 0) await narrate(ctx, 's74.n.intro'); // the narrator is on screen while she speaks
  await task;
  await continueButton(ctx, panel, 'Next');
}

// Where the clue words are in the corridor picture (picture units: 1672 x 941).
const SPOTS = {
  walk: { x: 770, y: 842, path: 'M 742 782 C 700 700, 620 610, 548 548' }, // along the floor, towards the far end
  word: { x: 520, y: 412 },                                                 // in the middle of the passage
};
const at = (spot) => `left:${(spot.x / 1672 * 100).toFixed(2)}%;top:${(spot.y / 941 * 100).toFixed(2)}%`;

/**
 * Screen 2: the teaching pop-up. The sentence sits over a large picture of the corridor. Each clue
 * has its own colour, and the same word in the same colour marks the thing in the picture:
 * 'walk down' is an arrow moving along the floor, 'door' sits on the doors, 'corridor' names the place.
 */
async function teachPopup(ctx) {
  const s = S74.sentences[0];
  const card = bubblePanel('teaching');
  card.classList.add('teach-card', 'wide', 'popup', 'clue-card');
  const sent = highlightSentence(s, { readonly: true });
  sent.el.classList.add('clue-sentence');
  // 'Walk down' is the first clue (a run of words), 'door' the second.
  const groups = [];
  sent.words.filter((w) => w.classList.contains('is-clue')).forEach((w) => {
    const i = Number(w.dataset.i), last = groups[groups.length - 1];
    if (last && i === last.end + 1) { last.end = i; last.els.push(w); } else groups.push({ end: i, els: [w] });
  });
  groups.forEach((g, k) => g.els.forEach((w) => w.classList.add(k === 0 ? 'clue-walk' : 'clue-door')));
  const [walkWords, doorWords] = [groups[0]?.els || [], groups[1]?.els || []];
  const newWord = sent.words.filter((w) => w.classList.contains('new-word'));

  const tag = (cls, text, spot) => h('span', { class: `pic-tag ${cls}`, style: at(spot) }, text);
  const route = h('div', { class: 'pic-route' });
  route.innerHTML = `<svg viewBox="0 0 1672 941" preserveAspectRatio="none"><defs><marker id="route-head" viewBox="0 0 10 10" markerWidth="2.6" markerHeight="2.6" refX="5" refY="5" orient="auto"><path d="M1,1 L9,5 L1,9 Z"/></marker></defs><path class="route-case" d="${SPOTS.walk.path}"/><path class="route-line" d="${SPOTS.walk.path}" marker-end="url(#route-head)"/></svg>`;
  // Only 'corridor' is written on the picture: the clue words are already marked in the sentence
  // (review of 10 December 2026). The arrow along the floor still shows 'walk down'.
  const wordTag = tag('t-word', s.word, SPOTS.word);
  const picture = h('figure', { class: 'clue-picture' }, img(S74.teach.image, S74.teach.imageAlt),
    h('div', { class: 'pic-marks', 'aria-hidden': 'true' }, route, wordTag));
  const side = h('div', { class: 'clue-side' },
    h('ol', { class: 'steps plain' }, S74.teach.steps.map((t) => h('li', { class: 'step' }, h('span', { class: 'step-head' }, t)))));
  card.append(h('h2', {}, S74.teach.title), sent.el, h('div', { class: 'clue-layout' }, picture, side));
  ctx.root.append(h('div', { class: 'center-stage' }, card));

  // One clue at a time: the word in the sentence lights up, then its mark appears in the picture.
  if (!motionOff(ctx.flags)) {
    const pop = { scale: 0.4, opacity: 0, duration: 0.45, ease: 'back.out(2)' };
    const flash = (els) => ({ keyframes: [{ scale: 1.14, duration: 0.22 }, { scale: 1, duration: 0.3 }], ease: 'power2.out', transformOrigin: '50% 80%', stagger: 0.06, targets: els });
    const tl = gsap.timeline({ delay: 0.5 });
    const step = (els, marks, t) => { const f = flash(els); tl.to(f.targets, { keyframes: f.keyframes, ease: f.ease, transformOrigin: f.transformOrigin, stagger: f.stagger }, t).from(marks, { ...pop, stagger: 0.12 }, t + 0.25); };
    tl.from(picture, { opacity: 0, y: 14, duration: 0.4, ease: 'power2.out' }, 0);
    step(walkWords, [route], 0.6);
    tl.to(doorWords, { keyframes: [{ scale: 1.14, duration: 0.22 }, { scale: 1, duration: 0.3 }], ease: 'power2.out', transformOrigin: '50% 80%', stagger: 0.06 }, 1.7);
    step(newWord, [wordTag], 2.8);
    ctx.signal.addEventListener('abort', () => tl.kill(), { once: true });
  }
  // 'Next' is active after the narrator audio.
  await continueButton(ctx, side, 'Next', { after: narrate(ctx, 's74.n.teach').catch(() => {}) });
}

/** Screen 7 (also reachable from the segment menu): ten flip cards. */
export async function wordCards(ctx, { standalone = false } = {}) {
  const C = S74.cards;
  const opened = new Set();
  const counter = h('p', { class: 'card-counter', 'aria-live': 'polite' }, C.counter(0));
  const count = () => (C.counterMode === 'open' ? grid.querySelectorAll('.flip.open').length : opened.size);
  const cards = C.list.map((c) => {
    const btn = h('button', { type: 'button', class: 'flip', 'aria-pressed': 'false', dataset: { word: c.id } },
      h('span', { class: 'flip-inner' },
        h('span', { class: 'flip-face front' }, img('word.' + c.id, c.alt, 'flip-pic'), h('span', { class: 'flip-word' }, c.word)),
        h('span', { class: 'flip-face back' }, h('span', { class: 'flip-word' }, c.word), h('span', { class: 'flip-meaning' }, c.meaning), h('span', { class: 'flip-example quote' }, `‘${c.example}’`))));
    // One interaction only: tap to turn the card over (and back). The word is read each time.
    btn.addEventListener('click', () => {
      const open = btn.classList.toggle('open');
      btn.setAttribute('aria-pressed', String(open));
      opened.add(c.id);
      counter.textContent = C.counter(count());
      ctx.play('s74.word.' + c.id).catch(() => {});
    });
    return btn;
  });
  const grid = h('div', { class: 'flip-grid' }, cards);
  const wrap = h('div', { class: 'cards-screen' }, h('p', { class: 'instruction' }, C.instruction), grid, h('div', { class: 'row between' }, counter));
  ctx.root.append(wrap);
  if (standalone) return new Promise(() => {}); // stays open until the learner leaves
  // 'Continue' is active at any time.
  const next = button('Continue', 'btn primary');
  wrap.lastChild.append(next);
  await once(next, 'click', ctx.signal);
  ctx.media.stop();
}

export default {
  screens: [
    (ctx) => sentenceScreen(ctx, 0),
    teachPopup,
    (ctx) => sentenceScreen(ctx, 1),
    (ctx) => sentenceScreen(ctx, 2),
    (ctx) => sentenceScreen(ctx, 3),
    (ctx) => sentenceScreen(ctx, 4),
    (ctx) => wordCards(ctx),
  ],
  /** A lapse restarts the current screen. */
  lapse(screen) { return { message: 'Time is up. This screen starts again.', target: { screen } }; },
};
