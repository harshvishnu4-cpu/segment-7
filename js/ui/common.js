// Shared UI pieces: layout, check lines, the opening scene, subtitles, teaching cards.
import { h, clear, button, icon, once } from '../core/dom.js';
import { img, cssUrl } from '../core/assets.js';
import { subtitleFor } from '../content/clips.js';
import { gsap, motionOff } from '../core/motion.js';
import { narratorFigure } from './narrator.js';
import { loadLipsync, sentenceStarts } from '../core/lipsync.js';

/**
 * The two-box screen of Segment 5: the box with what the learner reads, sees or hears on the left
 * (the bigger one) and the box with the answers or the speaking task on the right; the question
 * itself goes in the instruction bar above both (placeTop). `left` is the visual box and `right`
 * the answer box; CSS places them. Stacks on narrow screens, answer box first.
 */
export function split(ctx, cls = '') {
  const left = h('section', { class: 'pane pane-visual' });
  const right = h('section', { class: 'pane pane-panel' });
  clear(ctx.root).append(h('div', { class: `split ${cls}` }, left, right));
  return { left, right };
}

/**
 * Puts the instruction `el` (the question or task of the screen) in the instruction bar under the
 * header (Segment 5). It stays there while `anchor` is on screen. Returns false (and does nothing)
 * where there is no instruction bar, so the caller keeps the instruction where it was.
 */
export function placeTop(anchor, el) {
  const bar = document.querySelector('#app .panel > .instr');
  if (!bar) return false;
  bar.replaceChildren(el);
  bar.hidden = false;
  const root = (anchor.isConnected && anchor.closest('.stage')) || document.getElementById('stage');
  const mo = new MutationObserver(() => {
    if (anchor.isConnected && el.parentElement === bar) return;
    mo.disconnect();
    if (el.parentElement === bar) { el.remove(); bar.hidden = !bar.childElementCount; }
  });
  if (root) mo.observe(root, { childList: true, subtree: true });
  return true;
}
/** The same, returning what the caller should still put in place itself (null when it moved). */
export const topOr = (anchor, el) => (placeTop(anchor, el) ? null : el);
/** The feedback is the sheet at the bottom of the screen (app.js, `ctx.toast`). */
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
 * The narrator in her scenes (the opening and the end of a stage), placed as Segment 5 places her: she
 * stands big on the left, on the bottom edge of the panel, sized so that her furthest hand stops just
 * before `target` (the picture or the card) and her body stays on screen. On a tall screen she stands
 * under it, centred. Measured again when the window changes.
 */
function pinNarrator(ctx, layer, figure, target) {
  const panel = layer.closest('.panel');
  if (!panel) return;
  const fit = () => {
    if (!layer.isConnected) { ro.disconnect(); return; }
    const L = layer.getBoundingClientRect(), P = panel.getBoundingClientRect(), T = target().getBoundingClientRect();
    if (!L.width || !T.width) return;
    const sheet = figure.dataset.kind === 'sheet', AR = sheet ? 373 / 560 : 772 / 672;
    let W, x;
    if (matchMedia('(orientation: portrait)').matches) {
      const room = P.bottom - (T.bottom + 8);
      W = Math.max(120, Math.min(L.width * 0.95, room * AR));
      x = (L.width - W) / 2;
    } else {
      const right = T.left - 14 - L.left;       // her hand stops 14 px before the picture or the card
      const leftEdge = P.left + 8 - L.left;     // she may stand out past the content, to the panel's edge
      const height = P.bottom - (L.top - 0.02 * L.height);
      if (sheet) { W = Math.max(120, Math.min(right - leftEdge, AR * height * 0.96)); x = leftEdge + (right - leftEdge - W) / 2; }
      else { W = Math.max(200, Math.min((right - leftEdge) / 0.74, AR * height * 0.86)); x = right - W; }
    }
    figure.style.setProperty('--nw', `${Math.round(W)}px`);
    figure.style.setProperty('--nx', `${Math.round(x)}px`);
    figure.style.setProperty('--ny', `${-Math.max(0, Math.round(P.bottom - L.bottom))}px`);
  };
  const ro = new ResizeObserver(() => fit());
  ro.observe(panel); ro.observe(layer);
  fit(); requestAnimationFrame(fit); setTimeout(fit, 400);
  ctx.signal.addEventListener('abort', () => ro.disconnect(), { once: true });
}

/**
 * Her words under the picture follow her voice by the audio's clock (Segment 5): one sentence at a
 * time, and in it the word she is saying is lit. Sentences start at pauses in her voice; inside a
 * sentence the words share its time by their length.
 */
function followVoice(ctx, caption, sentences, clip, layer) {
  let starts = null, cues = null, shown = -1, lit = -1, spans = [], weights = [], total = 1, span = [0, 0];
  const duration = ctx.clipDuration?.(clip) || 0;
  const show = (k) => {
    shown = k; lit = -1;
    const words = sentences[k].split(/\s+/).filter(Boolean);
    spans = words.map((w) => h('span', { class: 'w' }, w));
    caption.replaceChildren(...spans.flatMap((w, i) => (i ? [' ', w] : [w])));
    weights = words.map((w) => w.length + 1); total = weights.reduce((a, b) => a + b, 0) || 1;
    // the sentence's own speaking time: from its start to the last sound before the next one
    const from = starts?.[k] ?? 0, to = starts?.[k + 1] ?? duration;
    const last = (cues || []).filter((c) => c.value !== 'X' && c.end <= to + 0.01 && c.start >= from - 0.01).at(-1);
    span = [from, last ? last.end : to];
  };
  show(0);
  loadLipsync().then((t) => { cues = t.clips[clip]?.mouthCues || null; }).catch(() => {}).finally(() => {
    starts = sentenceStarts(sentences, duration, cues);
    show(Math.max(0, shown));
  });
  const tick = () => {
    if (!layer.isConnected || ctx.signal.aborted || !layer.classList.contains('nar-on')) return;
    const m = ctx.media;
    if (starts && duration && m.clipId === clip && m.current?.kind === 'audio') {
      const t = m.audio.currentTime;
      let k = 0;
      while (k + 1 < starts.length && t >= starts[k + 1] - 0.05) k++;
      if (k !== shown) show(k);
      const frac = Math.max(0, Math.min(1, (t - span[0]) / Math.max(0.3, span[1] - span[0])));
      let i = 0, acc = weights[0];
      while (i < spans.length - 1 && acc < frac * total) acc += weights[++i];
      if (t >= span[0] && i !== lit) { spans[lit]?.classList.remove('on'); spans[i]?.classList.add('on'); lit = i; }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * The narrator inside a stage (teaching cards, the 7.1 run), as in Segment 6: only her voice, and
 * the part she is talking about gets a soft blue ring (`focus`, or else the card that holds the words
 * being read). The screen around it is not dimmed or blurred.
 */
export async function narrate(ctx, clipId, { focus = null } = {}) {
  const root = ctx.root;
  const target = focus
    || root.querySelector(':scope > .center-stage > .bubble-panel')
    || root.querySelector(':scope > .split > .pane-panel:has(> .bubble-panel:not([hidden]))')
    || root.querySelector(':scope > .split > .pane-visual');
  root.classList.add('nar-talk');
  target?.classList.add('nar-focus');
  const off = () => { root.classList.remove('nar-talk'); target?.classList.remove('nar-focus'); };
  ctx.signal.addEventListener('abort', off, { once: true });
  try {
    await ctx.play(clipId);
  } finally {
    off();
  }
}

/**
 * The opening scene at the start of every stage, as in Segment 5: the narrator stands big on the left
 * and speaks; the stage picture sits small on the right with her words under it, sentence by sentence,
 * the word she is saying lit. When she has finished she steps away and the picture grows to its full
 * size; a moment later the stage moves on by itself (no button). The stage's timer starts then.
 * The drawn narrator (Safari) waves, points to the picture and opens her hands, as in Segment 5.
 */
export async function opening(ctx, { image, alt = '', clip, whole = false }) {
  const text = subtitleFor(clip) || ctx.clipText?.(clip) || '';
  const sentences = text.match(/[^.!?]+[.!?]+[’”']?/g)?.map((t) => t.trim()) || [text];
  const caption = h('p', { class: 'opening-caption', 'aria-live': 'polite' });
  const pic = h('figure', { class: 'opening-pic', style: `--pic:${cssUrl(image)}` }, img(image, alt, 'opening-img'));
  const figure = narratorFigure(ctx);
  const layer = h('div', { class: 'opening nar-on' }, figure, h('div', { class: 'opening-scene' }, pic, caption));
  const calm = motionOff(ctx.flags);
  if (calm) layer.classList.add('calm');
  ctx.root.append(layer);
  pinNarrator(ctx, layer, figure, () => (matchMedia('(orientation: portrait)').matches ? caption : pic));
  followVoice(ctx, caption, sentences, clip, layer);
  [[150, 'wave', 1000], [1900, 'point', 1700], [4300, 'palm', 1300]].forEach(([ms, name, len]) =>
    ctx.wait(ms).then(() => { if (layer.classList.contains('nar-on')) figure.gesture?.(name, len); }).catch(() => {}));
  await ctx.play(clip).catch(() => {});
  await ctx.wait(300); // a breath after her last word
  // she steps away and the picture grows; the stage's time starts now
  layer.classList.replace('nar-on', 'grow');
  ctx.startTimer?.();
  ctx.afterOpening?.();
  await ctx.wait(1900);
  ctx.media.stop();
  // `whole`: the opening is the whole screen, so it stays until the next screen fades in over it.
  // Otherwise the task under it is shown, and the opening fades away.
  if (whole) return;
  layer.classList.add('leaving');
  if (motionOff(ctx.flags)) { layer.remove(); return; }
  gsap.to(layer, { opacity: 0, duration: 0.3, ease: 'power1.out', onComplete: () => layer.remove() });
  layer.inert = true;
}

/**
 * The end of a stage: the narrator on the left again, with her link line to the next stage in a
 * box beside her, and Continue once she has said it.
 */
export async function closing(ctx, clipId, label = 'Continue') {
  const text = subtitleFor(clipId) || ctx.clipText?.(clipId) || '';
  const go = button(label, 'btn primary');
  const figure = narratorFigure(ctx);
  const card = h('div', { class: 'closing-card' }, h('p', { class: 'closing-line' }, text), h('div', { class: 'row end' }, go));
  const layer = h('div', { class: 'closing' }, figure, card);
  if (motionOff(ctx.flags)) layer.classList.add('calm');
  ctx.root.append(layer);
  pinNarrator(ctx, layer, figure, () => card);
  go.disabled = true;
  await ctx.play(clipId).catch(() => {});
  go.disabled = false;
  go.focus({ preventScroll: true });
  await once(go, 'click', ctx.signal);
  ctx.media.stop();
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
