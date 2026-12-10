// Shared UI pieces: layout, check lines, narrator presence, subtitles, teaching cards.
import { h, clear, button, icon, once } from '../core/dom.js';
import { img, cssUrl } from '../core/assets.js';
import { subtitleFor } from '../content/clips.js';
import { gsap, motionOff } from '../core/motion.js';

/**
 * The screen layout of DESIGN.md: the instruction panel on top, the visual card on the left, the
 * answer card on the right and the feedback bar at the bottom. Stacks on narrow screens.
 * The instruction and the feedback bar are filled through `placeTop` and `useFoot`.
 */
export function split(ctx, cls = '') {
  const top = h('div', { class: 'task-top' });
  const left = h('section', { class: 'pane pane-visual' });
  const right = h('section', { class: 'pane pane-panel' });
  const foot = h('div', { class: 'task-foot' });
  clear(ctx.root).append(h('div', { class: `split ${cls}` }, top, left, right, foot));
  return { left, right };
}

/** Screens that keep their own arrangement (7.4's sentence screens, 7.6's answer screens). */
const ownLayout = (sp) => sp.matches('.sentence-layout, .answer-layout');

/**
 * Puts the instruction `el` in the instruction panel on top of the screen that holds `anchor`.
 * It stays there while `anchor` is on screen. Returns false (and does nothing) where the screen
 * has no instruction panel, so the caller keeps the instruction where it was.
 */
export function placeTop(anchor, el) {
  const sp = anchor.isConnected ? anchor.closest('.split') : null;
  const top = sp?.querySelector(':scope > .task-top');
  if (!top || ownLayout(sp)) return false;
  top.replaceChildren(el);
  const mo = new MutationObserver(() => {
    if (anchor.isConnected) return;
    mo.disconnect();
    if (el.parentElement === top) el.remove();
  });
  mo.observe(sp, { childList: true, subtree: true });
  return true;
}
/** The same, returning what the caller should still put in place itself (null when it moved). */
export const topOr = (anchor, el) => (placeTop(anchor, el) ? null : el);

/** The feedback bar at the bottom of the screen that holds `anchor`, or null where there is none. */
export function useFoot(anchor) {
  const sp = anchor.closest('.split');
  const foot = sp?.querySelector(':scope > .task-foot');
  if (!foot || ownLayout(sp)) return null;
  foot.classList.add('in-use');
  return foot;
}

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
 * The narrator (DESIGN.md section 3).
 *  - Opening scene, at the start of a stage (the first line on its first screen): she stands big
 *    on the left, on the bottom edge of the screen, with the stage picture on the right. The
 *    picture box holds the real first screen in miniature; when she has finished she leaves and
 *    the camera zooms into the box until it fills the frame.
 *  - Everywhere else she is not on screen: only her voice, and the highlight. The screen dims and
 *    blurs a little and the part she is talking about stays sharp with a soft blue ring: `focus`,
 *    or else the card that holds the words being read.
 * Her long lines are audio only (no on-screen text) unless the specification lists the line as a
 * subtitle.
 */
export async function narrate(ctx, clipId, { focus = null } = {}) {
  const root = ctx.root;
  const opening = root.dataset.screen === '1' && !root.dataset.opened && !focus;
  root.dataset.opened = '1'; // one opening scene per visit to the first screen
  if (opening) {
    const sub = subtitleFor(clipId);
    const figure = h('figure', { class: 'narrator-figure' }, img('narrator.figure', 'The narrator'));
    return contextScreen(ctx, clipId, figure, sub);
  }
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

/** The narrator's context screen, then the zoom into the picture box (see `narrate`). */
async function contextScreen(ctx, clipId, figure, sub) {
  const root = ctx.root;
  const still = motionOff(ctx.flags);
  const screen = [...root.children];           // the real screen: shown small inside the picture box
  const frozen = screen.filter((el) => !el.inert);
  const hadFocus = document.activeElement;
  frozen.forEach((el) => { el.inert = true; });

  const bg = h('div', { class: 'nscene-bg', 'aria-hidden': 'true' });
  const caption = sub ? h('p', { class: 'nscene-caption' }, sub) : null; // her words, under the picture
  const box = h('div', { class: 'nscene-box', 'aria-hidden': 'true' });
  const ui = h('div', { class: 'narrator nscene', role: 'status', 'aria-label': 'The narrator is speaking' },
    figure, h('div', { class: 'nscene-side' }, box, caption));
  root.append(bg, ui);

  // Where the box sits in the frame, and how small the real screen is drawn inside it.
  let bx = 0, by = 0, s = 1, radius = 0, p = 0;
  const measure = () => {
    const f = root.getBoundingClientRect();
    box.style.height = `${box.offsetWidth * f.height / f.width}px`; // the box has the frame's own shape
    const b = box.getBoundingClientRect();
    bx = b.left - f.left; by = b.top - f.top; s = b.width / f.width;
    radius = parseFloat(getComputedStyle(box).borderTopLeftRadius) || 0;
  };
  // p = 0: the context screen. p = 1: the camera is inside the box, so the real screen fills the frame.
  const draw = () => {
    const zoom = 1 + (1 / s - 1) * p, tx = -bx / s * p, ty = -by / s * p;
    const camera = `translate(${tx}px, ${ty}px) scale(${zoom})`;
    ui.style.transform = camera; bg.style.transform = camera;
    for (const el of screen) {
      el.style.transformOrigin = '0 0';
      el.style.transform = `translate(${zoom * bx + tx}px, ${zoom * by + ty}px) scale(${zoom * s})`;
      el.style.clipPath = `inset(0 round ${radius * (1 - p) / s}px)`;
      el.style.zIndex = '4';
    }
  };
  measure(); draw();
  const settle = () => { if (p === 0 && ui.isConnected) { measure(); draw(); } };
  const ro = new ResizeObserver(settle);
  ro.observe(root); ro.observe(figure); // her picture loading, or the window changing, moves the box

  let ended = false;
  const tweens = [];
  const cleanup = () => {
    if (ended) return;
    ended = true;
    ro.disconnect();
    tweens.forEach((t) => t.kill());
    bg.remove(); ui.remove();
    for (const el of screen) for (const prop of ['transform', 'transformOrigin', 'clipPath', 'zIndex', 'opacity']) el.style[prop] = '';
    frozen.forEach((el) => { el.inert = false; });
  };
  ctx.signal.addEventListener('abort', cleanup, { once: true });

  if (!still) { // she arrives, then the picture box and her words
    tweens.push(gsap.timeline()
      .from(bg, { opacity: 0, duration: 0.3, ease: 'power1.out' })
      .from(figure, { xPercent: -18, opacity: 0, duration: 0.55, ease: 'back.out(1.3)' }, 0.1)
      .from([box, ...screen, caption].filter(Boolean), { opacity: 0, duration: 0.4, ease: 'power2.out' }, 0.35));
  }
  try {
    await ctx.play(clipId);
    if (!still && !ctx.signal.aborted) { // zoom into the picture box
      settle();
      ui.classList.add('quiet');
      await new Promise((resolve) => {
        const state = { p: 0 };
        tweens.push(gsap.to(state, { p: 1, duration: 1, ease: 'power2.inOut', onUpdate: () => { p = state.p; draw(); }, onComplete: resolve }));
        tweens.push(gsap.to(figure, { xPercent: -30, opacity: 0, duration: 0.45, ease: 'power1.in' })); // she slides away
        if (caption) tweens.push(gsap.to(caption, { opacity: 0, duration: 0.3, ease: 'power1.in' }));   // her words fade
        tweens.push(gsap.to(box, { opacity: 0, duration: 0.3, delay: 0.65 }));
        ctx.signal.addEventListener('abort', resolve, { once: true });
      });
    }
  } finally {
    cleanup();
    if (hadFocus && hadFocus !== document.body && hadFocus.isConnected && !hadFocus.disabled) hadFocus.focus({ preventScroll: true });
  }
}

/**
 * Shows or hides the task panel of a split screen. The panel slides in from the right while the
 * picture makes room (GSAP), so the microphone does not jump onto the screen.
 * Returns a promise that settles when the slide is over.
 */
export function panelShown(ctx, panel, on) {
  const frame = panel.closest('.split');
  if (panel.hidden === !on && !frame?._slide) return Promise.resolve();
  frame?._slide?.kill();
  if (frame) frame._slide = null;
  const done = () => { panel.hidden = !on; frame?.style.removeProperty('--left'); if (frame) frame._slide = null; };
  if (!frame || frame.classList.contains('sentence-layout') || motionOff(ctx.flags) || !window.matchMedia('(orientation: landscape)').matches) { done(); return Promise.resolve(); }
  if (on) panel.hidden = false;
  // The promise settles when the slide is over (or the screen is left), for callers that wait for it.
  return new Promise((resolve) => {
    ctx.signal.addEventListener('abort', resolve, { once: true });
    frame._slide = gsap.fromTo(frame, { '--left': on ? '100%' : '56%' }, { '--left': on ? '56%' : '100%', duration: on ? 0.6 : 0.4, ease: on ? 'power3.out' : 'power2.inOut', onComplete: () => { done(); resolve(); } });
  });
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
 * On a screen whose feedback bar is in use, the button sits at the right end of that bar.
 */
export async function continueButton(ctx, host, label = 'Continue', { after = null } = {}) {
  const btn = button(label, 'btn primary');
  const foot = host.closest('.split')?.querySelector(':scope > .task-foot.in-use');
  (foot || host).append(h('div', { class: 'row end' }, btn));
  if (after) {
    btn.disabled = true;
    try { await after; } finally { btn.disabled = false; }
  }
  btn.focus({ preventScroll: true });
  await once(btn, 'click', ctx.signal);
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
