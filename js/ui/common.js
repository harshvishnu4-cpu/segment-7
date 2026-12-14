// Shared UI pieces: layout, check lines, the opening scene, subtitles, teaching cards.
import { h, clear, button, icon, once } from '../core/dom.js';
import { img, cssUrl } from '../core/assets.js';
import { subtitleFor } from '../content/clips.js';
import { gsap, motionOff } from '../core/motion.js';

/**
 * The two-card screen of LAYOUT-FORMATS.md (grid G1): the question card on the left (445 of 1160)
 * and the card with what the learner reads, sees or hears on the right (691). `left` is that visual
 * card and `right` the question card; CSS places them. Stacks on narrow screens, question first.
 */
export function split(ctx, cls = '') {
  const left = h('section', { class: 'pane pane-visual' });
  const right = h('section', { class: 'pane pane-panel' });
  clear(ctx.root).append(h('div', { class: `split ${cls}` }, left, right));
  return { left, right };
}

/**
 * In LAYOUT-FORMATS the instruction is the question at the top of the question card, so it stays
 * where it was built. Kept so callers need no change: always answers "not moved".
 */
export function placeTop() { return false; }
export const topOr = (anchor, el) => el;
/** There is no feedback bar: feedback goes to the toast at the top (see app.js, `ctx.toast`). */
export function useFoot() { return null; }

/** The instruction panel, drawn like the supplied speech-bubble artwork. */
export function bubblePanel(kind = 'speaking') {
  const label = kind === 'teaching' ? 'Teaching' : kind === 'speaking' ? 'Speaking' : null;
  return h('div', { class: `bubble-panel kind-${kind}`, ...(label ? { 'data-kind': label } : {}) });
}

/** ✓ green / ✗ amber check lines. Icon and text carry the meaning, not colour alone. */
export function checkList(lines) {
  return h('ul', { class: 'checks' }, lines.map((l) => h('li', { class: l.ok ? 'check ok' : 'check better', dataset: { ok: l.ok ? '1' : '0' } },
    icon(l.ok ? 'check' : 'cross', 'check-mark'),
    h('span', { class: 'sr-only' }, l.ok ? 'Correct: ' : 'To improve: '),
    h('span', { class: 'check-text' }, l.text))));
}

/**
 * The checks as a short checklist (7.5 Parts B and C): a box that is ticked when the learner said
 * that part and stays empty when they did not, with the part's name; then one short tip, for the
 * first part that is still empty. Lines carry `label` and `tip` (see js/content/s75.js).
 */
export function checkBoxes(lines) {
  const list = h('ul', { class: 'checks checklist' }, lines.map((l) => h('li', { class: l.ok ? 'check ok' : 'check todo', dataset: { ok: l.ok ? '1' : '0' } },
    h('span', { class: 'box-mark', 'aria-hidden': 'true' }, l.ok ? icon('check') : null),
    h('span', { class: 'sr-only' }, l.ok ? 'Done: ' : 'Not yet: '),
    h('span', { class: 'check-text' }, l.label ?? l.text))));
  const missing = lines.find((l) => !l.ok);
  return [list, missing ? feedback(missing.tip ?? missing.text, 'better') : null];
}

/**
 * One feedback line (DESIGN.md's feedback bar): 'ok' green with a tick; 'better' (not quite) and
 * 'info' (here it is) yellow with a bulb; 'note' a plain line.
 */
export function feedback(text, tone = 'note') {
  const mark = tone === 'ok' ? 'check' : tone === 'note' ? 'info' : 'bulb';
  return h('p', { class: `feedback tone-${tone}`, role: 'status' },
    icon(mark, tone === 'note' ? 'check-mark info-mark' : 'check-mark'), h('span', {}, text));
}

/**
 * The narrator inside a stage: only her voice (LAYOUT-FORMATS shows no narrator figure). Her long
 * lines are audio only unless the specification lists the line as a subtitle.
 */
export async function narrate(ctx, clipId) {
  await ctx.play(clipId);
}

/**
 * The narrator's link line at the end of a stage. With no narrator figure on screen, the card
 * would otherwise be empty, so her words are shown on it while she says them.
 */
export function narrateShown(ctx, host, clipId) {
  const text = subtitleFor(clipId) || ctx.clipText?.(clipId) || '';
  if (text) host.append(h('p', { class: 'link-line' }, text));
  return narrate(ctx, clipId);
}

/**
 * The opening scene at the start of every stage (LAYOUT-FORMATS F2): the stage picture across the
 * content area, her words under it, sentence by sentence as she says them, and a button. The
 * stage's timer starts when the learner presses the button. Resolves after the press.
 */
export async function opening(ctx, { image, alt = '', clip, label = 'Start', whole = false }) {
  const text = subtitleFor(clip) || ctx.clipText?.(clip) || '';
  const sentences = text.match(/[^.!?]+[.!?]+[’”']?/g)?.map((t) => t.trim()) || [text];
  const caption = h('p', { class: 'opening-caption', 'aria-live': 'polite' });
  const go = button(label, 'btn primary opening-go');
  const pic = img(image, alt, 'opening-img');
  const layer = h('div', { class: 'opening' },
    h('figure', { class: 'opening-pic', style: `--pic:${cssUrl(image)}` }, pic), caption, go);
  ctx.root.append(layer);
  go.disabled = !ctx.flags.fast;
  const dur = ctx.clipDuration?.(clip) || 0;
  const total = sentences.reduce((n, t) => n + t.length, 0) || 1;
  const voice = ctx.play(clip).catch(() => {});
  // her words follow her voice: each sentence is shown for its share of the clip
  (async () => {
    for (const t of sentences) {
      caption.textContent = t;
      if (!dur || ctx.flags.fast) continue;
      await ctx.wait(Math.max(900, dur * 1000 * (t.length / total))).catch(() => {});
      if (!layer.isConnected) return;
    }
  })();
  voice.then(() => { go.disabled = false; caption.textContent = sentences[sentences.length - 1]; go.focus({ preventScroll: true }); });
  await once(go, 'click', ctx.signal);
  ctx.media.stop();
  ctx.startTimer?.();
  // `whole`: the opening is the whole screen, so it stays until the next screen fades in over it.
  // Otherwise the task under it is shown, and the opening fades away.
  if (whole) return;
  layer.classList.add('leaving');
  if (motionOff(ctx.flags)) { layer.remove(); return; }
  gsap.to(layer, { opacity: 0, duration: 0.3, ease: 'power1.out', onComplete: () => layer.remove() });
  layer.inert = true;
}

/** Shows or hides the question card of a two-card screen. Resolves at once. */
export function panelShown(ctx, panel, on) {
  panel.hidden = !on;
  if (on && !motionOff(ctx.flags)) gsap.fromTo(panel.closest('.pane') || panel, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out', clearProps: 'opacity' });
  return Promise.resolve();
}

/** A subtitle strip: speaker label + line. */
export function subtitleBar() {
  const who = h('span', { class: 'sub-who' });
  const text = h('span', { class: 'sub-text' });
  const el = h('p', { class: 'subtitles', 'aria-live': 'polite' }, who, text);
  return {
    el,
    set(speaker, line) { who.textContent = speaker ? speaker + ': ' : ''; text.textContent = line || ''; el.classList.toggle('has-text', !!line); },
    clear() { who.textContent = ''; text.textContent = ''; el.classList.remove('has-text'); },
  };
}

/** Plays a dialogue clip and shows its subtitle while it plays. */
export async function sayLine(ctx, clipId, bar, speaker) {
  bar?.set(speaker, subtitleFor(clipId));
  return ctx.play(clipId);
}

/** Replays the learner's own turn: the local recording if there is one, otherwise the words. */
export async function learnerLine(ctx, turn, bar) {
  const words = turn?.text ? turn.text : '…';
  bar?.set('You', words);
  if (turn?.blob) await ctx.media.playBlob(turn.blob, { signal: ctx.signal });
  else await ctx.wait(Math.min(4000, 1200 + words.length * 45));
}

/**
 * Continue-type button that resolves when tapped. `after` keeps it disabled until a promise settles.
 * While the feedback toast is showing, the button sits in the toast (LAYOUT-FORMATS, Part E).
 */
export async function continueButton(ctx, host, label = 'Continue', { after = null } = {}) {
  const btn = button(label, 'btn primary');
  const row = h('div', { class: 'row end' }, btn);
  const inToast = !!ctx.toast?.addAction(row); // beside the feedback in the toast, when it shows
  if (!inToast) host.append(row);

  if (after) {
    btn.disabled = true;
    try { await after; } finally { btn.disabled = false; }
  }
  btn.focus({ preventScroll: true });
  await once(btn, 'click', ctx.signal);
  if (inToast) ctx.toast.hide(); // the learner moves on: the feedback goes with the button
  ctx.media.stop();
}

/** Numbered teaching steps with a small icon each. */
export function stepList(steps) {
  return h('ol', { class: 'steps' }, steps.map((s) => h('li', { class: 'step' },
    h('span', { class: 'step-icon' }, s.icon?.startsWith('ui.') ? icon({ 'ui.tick-bubble': 'tickBubble', 'ui.question': 'question', 'ui.ear': 'ear' }[s.icon], 'ui-icon') : img(s.icon, s.iconAlt)),
    h('div', { class: 'step-body' },
      h('span', { class: 'step-head' }, s.head),
      s.quote ? h('span', { class: 'quote' }, `‘${s.quote}’`) : null,
      s.reply ? h('span', { class: 'reply' }, '→ ', h('span', { class: 'quote' }, `‘${s.reply}’`)) : null))));
}

export const quote = (text) => h('span', { class: 'quote' }, `‘${text}’`);
export { img, cssUrl };
