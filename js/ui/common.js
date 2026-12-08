// Shared UI pieces: layout, check lines, narrator presence, subtitles, teaching cards.
import { h, clear, button, icon, once } from '../core/dom.js';
import { img, cssUrl } from '../core/assets.js';
import { subtitleFor } from '../content/clips.js';
import { gsap, motionOff } from '../core/motion.js';

/** Two-panel landscape layout that stacks on narrow screens. */
export function split(ctx, cls = '') {
  const left = h('section', { class: 'pane pane-visual' });
  const right = h('section', { class: 'pane pane-panel' });
  clear(ctx.root).append(h('div', { class: `split ${cls}` }, left, right));
  return { left, right };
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

export function feedback(text, tone = 'info') {
  return h('p', { class: `feedback tone-${tone}`, role: 'status' },
    icon(tone === 'ok' ? 'check' : tone === 'better' ? 'cross' : 'info', tone === 'info' ? 'check-mark info-mark' : 'check-mark'), h('span', {}, text));
}

/**
 * Narrator presence. She is on screen whenever she speaks, and her picture is always shown whole.
 *  - Context screen (most narration): she stands on the left of her own lilac screen, with the
 *    stage title on a banner and a picture box on the right. The box holds the real screen that
 *    comes next, in miniature. When she has finished, the camera zooms into the box until it
 *    fills the frame, and the story or the task carries on from exactly that picture.
 *  - Card screens (teaching, intro and end cards): she stands beside the card, which stays
 *    readable because she is talking the learner through it; the picture behind blurs.
 * Her long lines are audio only (no on-screen text) unless the specification lists the line
 * as a subtitle.
 */
export async function narrate(ctx, clipId) {
  const sub = subtitleFor(clipId);
  const figure = h('figure', { class: 'narrator-figure' }, img('narrator.figure', 'The narrator'),
    h('figcaption', { class: 'narrator-plate' }, h('span', { class: 'narrator-name' }, 'Narrator'),
      h('span', { class: 'wave', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i'))));
  const sheet = ctx.root.querySelector(':scope > .center-stage');
  const card = sheet?.querySelector(':scope > .bubble-panel');
  if (!card) return contextScreen(ctx, clipId, figure, sub);

  const node = h('div', { class: 'narrator beside-card', role: 'status', 'aria-label': 'The narrator is speaking' }, figure, sub ? h('p', { class: 'narrator-sub' }, sub) : null);
  sheet.querySelector(':scope > .narrator')?.remove();
  sheet.prepend(node);
  sheet.classList.add('with-narrator', 'speaking');
  ctx.signal.addEventListener('abort', () => node.remove(), { once: true });
  if (!motionOff(ctx.flags)) gsap.from(node, { x: -28, opacity: 0, duration: 0.45, ease: 'back.out(1.4)' });
  try {
    await ctx.play(clipId);
  } finally {
    node.classList.add('quiet');
    sheet.classList.remove('speaking'); // she stays beside the card; the picture behind is sharp again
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
  const title = ctx.stage?.title || '';
  const banner = h('p', { class: `nscene-banner${title.length > 24 ? ' long' : ''}` }, title);
  const caption = sub ? h('p', { class: 'nscene-caption narrator-sub' }, sub) : null;
  const box = h('div', { class: 'nscene-box', 'aria-hidden': 'true' });
  const ui = h('div', { class: 'narrator nscene', role: 'status', 'aria-label': 'The narrator is speaking' },
    figure, h('div', { class: 'nscene-side' }, banner, caption, box));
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

  if (!still) { // she arrives, then the banner, then the picture box
    tweens.push(gsap.timeline()
      .from(bg, { opacity: 0, duration: 0.3, ease: 'power1.out' })
      .from(figure, { xPercent: -18, opacity: 0, duration: 0.55, ease: 'back.out(1.3)' }, 0.1)
      .from(banner, { y: -26, opacity: 0, duration: 0.45, ease: 'back.out(1.7)' }, 0.3)
      .from([caption, box, ...screen].filter(Boolean), { opacity: 0, duration: 0.4, ease: 'power2.out' }, 0.45));
  }
  try {
    await ctx.play(clipId);
    if (!still && !ctx.signal.aborted) { // zoom into the picture box
      settle();
      ui.classList.add('quiet');
      await new Promise((resolve) => {
        const state = { p: 0 };
        tweens.push(gsap.to(state, { p: 1, duration: 1, ease: 'power2.inOut', onUpdate: () => { p = state.p; draw(); }, onComplete: resolve }));
        tweens.push(gsap.to([figure, banner, caption].filter(Boolean), { opacity: 0, duration: 0.45, delay: 0.25, ease: 'power1.in' }));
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

/** Continue-type button that resolves when tapped. `after` keeps it disabled until a promise settles. */
export async function continueButton(ctx, host, label = 'Continue', { after = null } = {}) {
  const btn = button(label, 'btn primary');
  host.append(h('div', { class: 'row end' }, btn));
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
