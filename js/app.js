// App shell: segment menu, stage runner (state machine over logical screens), progress dots,
// countdown, pause screen, lapse handling. Stage flows live in js/stages/.
import { STAGES, CONFIG, devFlags } from './config.js';
import { Clock, Countdown, isAbort } from './core/clock.js';
import { formatClock } from './core/machines.js';
import { Media } from './core/media.js';
import { Speech } from './core/speech.js';
import { store } from './core/store.js';
import { loadManifest, getManifest, img } from './core/assets.js';
import { h, clear, button, icon, once } from './core/dom.js';
import { subtitleFor, CLIPS } from './content/clips.js';
import { PATH } from './content/path.js';
import { raiseCover, liftCover, coverIsUp } from './ui/cover.js';
import { motionOff } from './core/motion.js';
import s71 from './stages/s71.js';
import s72 from './stages/s72.js';
import s73 from './stages/s73.js';
import s74, { wordCards } from './stages/s74.js';
import s75 from './stages/s75.js';
import s76 from './stages/s76.js';
import s77 from './stages/s77.js';

const IMPL = { '7.1': s71, '7.2': s72, '7.3': s73, '7.4': s74, '7.5': s75, '7.6': s76, '7.7': s77 };
const flags = devFlags();
if (flags.fast) document.documentElement.dataset.fast = '1'; // fast mode also skips entrances and transitions
const clock = new Clock();
clock.onChange((paused) => { const tl = window.gsap?.globalTimeline; if (tl) paused ? tl.pause() : tl.resume(); }); // Paused freezes motion too
const media = new Media(clock, flags);
const speech = new Speech(clock, flags);
const app = document.getElementById('app');

// ---------- shell (DESIGN.md: navy page frame, one rounded stage panel with the header inside it) ----------
/** The stage header (Segment 5): back, progress dots and title; at the right the tools and full screen. */
function topBar({ title, dots = null, mark = null, tools = [] }) {
  const back = h('a', { class: 'back-btn', href: '#/', 'aria-label': 'Back to the stages' }, icon('back'));
  back.addEventListener('click', async (e) => { // back to the stages through the same navy screen (Segment 5)
    if (flags.fast || e.metaKey || e.ctrlKey || e.shiftKey || coverIsUp()) return;
    e.preventDefault();
    runner?.leave();
    await raiseCover(back, 'Segment 7', 'Asking a Stranger for Help');
    location.hash = '#/';
  });
  return h('header', { class: 'bar' },
    back,
    h('div', { class: 'bar-title' }, dots, mark, title),
    h('div', { class: 'bar-tools' }, tools, fullScreenButton('round-btn fs-btn')));
}
/** Full screen on and off (Segment 5's button at the top right). */
function fullScreenButton(cls) {
  const b = h('button', { type: 'button', class: cls, 'aria-label': 'Full screen', title: 'Full screen' }, icon('fsIn', 'icon fs-in'), icon('fsOut', 'icon fs-out'));
  b.addEventListener('click', () => {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });
  return b;
}
/** The stage's own picture, small, as the header's stage icon. */
const stageMark = (id) => {
  const art = PATH[id]?.art;
  if (!art) return null;
  return h('span', { class: 'stage-icon', 'aria-hidden': 'true' }, art.img ? img(art.img, '') : icon(art.icon));
};
/** The stage panel: header on top, the instruction bar under it (filled by placeTop in ui/common.js), then the content. */
const stagePanel = (header, ...inFrame) => h('div', { class: 'panel' }, header, h('div', { class: 'instr', hidden: true, 'aria-live': 'polite' }), h('div', { class: 'frame-box' }, h('div', { class: 'frame' }, inFrame)));

// ---------- sizes (Segment 5): the zoom for big screens, and the content fitted to its box ----------
/** Segment 5's --uz: 1 up to 1.08 × 1280 × 720, then the smaller of width/1280 and height/720, at most 1.6. */
function screenZoom() {
  const z = Math.min(innerWidth / 1280, innerHeight / 720);
  return z < 1.08 ? 1 : Math.min(1.6, Math.round(z * 100) / 100);
}
/** Boxes whose words must not be cut: when one runs over, the content is made a little smaller. */
const FIT_BOXES = '.bubble-panel, .cards-screen, .pane-visual:has(> .mic-stage.inline, > .answer-col, > .sentence-card)';
function overflowing(frame) {
  return [...frame.querySelectorAll(`#stage ${FIT_BOXES.split(', ').join(', #stage ')}`)]
    .some((el) => el.offsetParent && !el.hidden && el.scrollHeight > el.clientHeight + 2);
}
/**
 * One unit of the content (--u) is 10.2 px × --z. --z starts from the box's size (Segment 5's content
 * is 1020 × 537 at 1280 × 720, the instruction bar included) and steps down while words would be cut.
 */
function sizeStage() {
  const uz = screenZoom();
  document.documentElement.style.setProperty('--uz', String(uz));
  const frame = app.querySelector('.panel .frame');
  if (!frame) return;
  if (matchMedia('(orientation: portrait)').matches) { frame.style.removeProperty('--z'); return; }
  const instr = app.querySelector('.panel > .instr');
  const extra = instr && !instr.hidden ? instr.getBoundingClientRect().height + 20 * uz : 0;
  let z = Math.max(0.62, Math.min(1.6, frame.clientWidth / 1020, (frame.clientHeight + extra) / 537));
  frame.style.setProperty('--z', z.toFixed(3));
  for (let k = 0; k < 14 && z > 0.62 && overflowing(frame); k++) { z = Math.max(0.62, z - 0.04); frame.style.setProperty('--z', z.toFixed(3)); }
}
let sizeRaf = 0;
const sizeLater = () => { cancelAnimationFrame(sizeRaf); sizeRaf = requestAnimationFrame(() => requestAnimationFrame(sizeStage)); };
addEventListener('resize', sizeLater);
document.fonts?.ready.then(sizeLater);
new MutationObserver(sizeLater).observe(app, { childList: true, subtree: true });

// ---------- motion (Segment 5): the parts of a new screen rise in, one after another, in reading order ----------
/** Boxes and cards that rise in. A picture that carries on from the screen before (a story, a scene, a call, the chat) does not. */
const RISE = '.split > .pane:not(:has(> .scene, > .story-layer, > .storyboard, > .call, > .chat, > .incoming)), .center-stage > .bubble-panel, .cards-screen > .flip-grid > .flip, .options > .card-option, .steps > .step, .ways > .way';
function rise(els) {
  if (motionOff(flags)) return;
  [...new Set(els)].filter((e) => e.isConnected && e.getClientRects().length).slice(0, 16).forEach((e, k) =>
    e.animate([{ opacity: 0, scale: '.96', filter: 'blur(4px)' }, { opacity: 1, scale: '1', filter: 'blur(0)' }], { duration: 700, delay: 80 + k * 70, easing: 'cubic-bezier(.28,.11,.32,1)', fill: 'backwards' }));
}
new MutationObserver((ms) => {
  const els = [];
  for (const m of ms) for (const n of m.addedNodes) {
    if (n.nodeType !== 1 || !n.closest('#stage')) continue;
    if (n.matches(RISE)) els.push(n);
    els.push(...n.querySelectorAll(RISE));
  }
  if (els.length) rise(els);
}).observe(app, { childList: true, subtree: true });

// ---------- the round buttons in the corners (Segment 5) ----------
/** Sound on / off, at the bottom left on every screen: it silences the voices (nothing else changes). */
const soundFab = h('button', { type: 'button', class: 'fab sound-fab', 'aria-pressed': 'false', 'aria-label': 'Sound on. Tap to turn it off', title: 'Sound on · tap to turn it off' },
  icon('speaker', 'icon snd-on'), icon('soundOff', 'icon snd-off'));
soundFab.addEventListener('click', () => {
  const off = !media.muted;
  media.setMuted(off);
  soundFab.classList.toggle('off', off);
  soundFab.setAttribute('aria-pressed', String(off));
  soundFab.setAttribute('aria-label', off ? 'Sound off. Tap to turn it on' : 'Sound on. Tap to turn it off');
  soundFab.title = off ? 'Sound off · tap to turn it on' : 'Sound on · tap to turn it off';
});
/** Back and next part of the stage, at the bottom right inside a stage. */
const prevBtn = h('button', { type: 'button', class: 'pn-btn prev', 'aria-label': 'Back' }, icon('back'));
const nextBtn = h('button', { type: 'button', class: 'pn-btn next', 'aria-label': 'Next' }, icon('back'));
const partNav = h('div', { class: 'part-nav', hidden: true }, prevBtn, nextBtn);
prevBtn.addEventListener('click', () => runner && runner.i > 0 && runner.run(runner.i - 1));
nextBtn.addEventListener('click', () => { if (!runner) return; const k = runner.i + 1; runner.maxSeen = Math.max(runner.maxSeen, k); runner.run(k); });
document.body.append(soundFab, partNav);
function syncPartNav() {
  const on = !!runner && app.dataset.view === 'stage';
  partNav.hidden = !on;
  if (!on) return;
  const n = runner.impl.screens.length;
  prevBtn.disabled = runner.i <= 0;
  nextBtn.disabled = runner.i >= n - 1;
  prevBtn.setAttribute('aria-label', prevBtn.disabled ? 'This is the first part' : `Back to part ${runner.i} of ${n}`);
  nextBtn.setAttribute('aria-label', nextBtn.disabled ? 'This is the last part' : `On to part ${runner.i + 2} of ${n}`);
}

// ---------- overlays (a sheet over the stage frame, with one card) ----------
const overlay = h('div', { class: 'overlay', hidden: true, role: 'dialog', 'aria-modal': 'true' });
let inertEls = [];
function showOverlay(cls, ...kids) {
  const frame = app.querySelector('.frame');
  (frame || document.body).append(overlay);
  inertEls = frame ? [app.querySelector('.bar'), ...[...frame.children].filter((c) => c !== overlay)] : [app];
  inertEls.forEach((el) => { if (el) el.inert = true; });
  overlay.className = `overlay ${cls}`;
  overlay.replaceChildren(h('div', { class: 'overlay-card' }, h('span', { class: 'overlay-art', 'aria-hidden': 'true' }, img('swiftee.base', '')), kids));
  overlay.hidden = false;
  overlay.querySelector('button')?.focus();
}
function hideOverlay() {
  overlay.hidden = true; overlay.replaceChildren();
  inertEls.forEach((el) => { if (el) el.inert = false; });
  inertEls = [];
}

// Autoplay unlock: if the browser blocks sound (page opened without a tap), ask for one tap.
media.onLocked = () => new Promise((resolve) => {
  const start = button('Start', 'btn primary big');
  showOverlay('unlock', h('p', { class: 'overlay-title' }, 'Tap Start to turn on the sound.'), start);
  start.addEventListener('click', () => { hideOverlay(); resolve(); }, { once: true });
});

// ---------- stage runner ----------
let runner = null;

class Runner {
  constructor(def) {
    this.def = def;
    this.impl = IMPL[def.id];
    this.i = 0; this.sub = undefined; this.maxSeen = 0; this.token = null; this.logStart = 0;
    this.state = {}; // shared between the screens of one visit (recordings stay in memory only)
    this.countdown = new Countdown(clock, flags.limit ?? def.limitSec, {
      onTick: (ms) => this.renderTimer(ms),
      onExpire: () => this.lapse(),
    });
    this.build();
  }

  build() {
    this.dots = h('ol', { class: 'dots', 'aria-label': 'Screens in this stage' });
    this.timer = h('span', { class: 'timer', role: 'timer', 'aria-label': 'Time left' });
    this.timerRing = h('span', { class: 'timer-ring' }, this.timer);
    this.timerRing.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 76 42" aria-hidden="true"><path class="track" d="M6 38 A32 32 0 0 1 70 38" pathLength="100"/><path class="fill" d="M6 38 A32 32 0 0 1 70 38" pathLength="100"/></svg>');
    this.pauseBtn = h('button', { type: 'button', class: 'round-btn pause-btn', 'aria-label': 'Pause', onclick: () => this.pause() }, icon('pause'));
    this.listenBtn = h('button', { type: 'button', class: 'round-btn listen-btn', 'aria-label': 'Listen again', onclick: () => this.listen() }, icon('speaker'));
    // Hint pill: only after a first wrong try (LAYOUT-FORMATS B2)
    this.hintBtn = h('button', { type: 'button', class: 'hint-pill', hidden: true, onclick: () => this.hintAction?.() }, img('swiftee.base', ''), h('span', {}, 'Hint'));
    this.main = h('main', { class: 'stage', id: 'stage', tabindex: '-1' });
    // Feedback sheet: across the bottom of the screen (Segment 5)
    this.toastBadge = h('span', { class: 'toast-badge', 'aria-hidden': 'true' });
    this.toastBody = h('div', { class: 'toast-body' });
    this.toastActions = h('div', { class: 'toast-actions' });
    this.toastEl = h('div', { class: 'toast', hidden: true, role: 'status' },
      h('span', { class: 'toast-bird', 'aria-hidden': 'true' }, img('swiftee.base', ''), this.toastBadge), this.toastBody, this.toastActions);
    // as in Segment 5, Swiftee in the sheet gives the hint too (the Hint pill in the header is the same, for the keyboard)
    this.toastEl.querySelector('.toast-bird').addEventListener('click', () => { if (!this.hintBtn.hidden) this.hintAction?.(); });
    const panel = stagePanel(
      topBar({
        dots: this.dots,
        mark: stageMark(this.def.id),
        title: h('h1', { class: 'place-name' }, this.def.title, this.def.practice ? h('span', { class: 'tag-practice' }, 'Practice') : null),
        tools: [this.hintBtn, this.pauseBtn, this.listenBtn],
      }),
      this.main);
    panel.querySelector('.bar-tools').append(this.timerRing); // the timer last, after full screen
    panel.append(this.toastEl);
    clear(app).append(panel);
    this.renderTimer(this.countdown.limitMs); // the full time shows until the opening is over
    app.dataset.view = 'stage';
    app.dataset.stage = this.def.id;
  }

  renderDots() {
    const n = this.impl.screens.length;
    this.dots.replaceChildren(...Array.from({ length: n }, (_, k) => {
      const state = k === this.i ? 'current' : k <= this.maxSeen ? 'seen' : 'ahead';
      const dot = h('button', {
        type: 'button', class: `dot ${state}`, 'aria-label': `Screen ${k + 1} of ${n}${k === this.i ? ', current' : ''}`,
        'aria-current': k === this.i ? 'step' : null, disabled: k > this.maxSeen || k === this.i,
      });
      dot.addEventListener('click', () => this.run(k)); // back navigation to a screen already seen
      return h('li', {}, dot);
    }));
  }

  renderTimer(ms) {
    this.timer.textContent = formatClock(ms);
    this.timerRing.style.setProperty('--used', String(Math.round((1 - ms / this.countdown.limitMs) * 1000) / 10));
    this.timerRing.classList.toggle('low', ms <= 30000 && ms > 0);
    this.timerRing.classList.toggle('out', ms <= 0);
    this.listenBtn.disabled = !this.lastLine(); // nothing has been said on this screen yet
  }

  /** The last line played on this screen (not the learner's own recording). */
  lastLine() {
    for (let k = media.log.length - 1; k >= this.logStart; k--) if (media.log[k] !== 'blob') return media.log[k];
    return null;
  }

  /** Listen: plays the last line of this screen again (not while something is playing). */
  listen() {
    const id = this.lastLine();
    if (!id || media.current || clock.paused) return;
    this.listenBtn.classList.add('playing');
    media.play(id, { signal: this.token?.signal }).catch(() => {}).finally(() => this.listenBtn.classList.remove('playing'));
  }

  /** Screen 1 opens with the opening scene; the countdown starts when it is over (ctx.startTimer). */
  start(screen = 0) {
    if (screen > 0) this.countdown.start();
    return this.run(Math.min(screen, this.impl.screens.length - 1));
  }

  // ----- the feedback toast -----
  /** Shows `content` in the toast. tone: ok (tick, green) · better (bulb, amber) · info (bulb, blue) · note (speaker, grey). */
  showToast(content, tone = 'note') {
    this.toastEl.dataset.tone = tone;
    this.toastBadge.replaceChildren(icon({ ok: 'check', better: 'bulb', info: 'bulb', note: 'speaker' }[tone] || 'speaker'));
    if (content.parentElement !== this.toastBody) this.toastBody.replaceChildren(content);
    this.toastActions.replaceChildren();
    this.toastEl.hidden = false;
    this.fitToast();
  }
  /** The round buttons in the corners move up above the sheet while it shows. */
  fitToast() {
    if (this.toastEl.hidden) return;
    document.body.classList.add('sheet-on');
    requestAnimationFrame(() => { if (!this.toastEl.hidden) document.body.style.setProperty('--sheet-lift', `${Math.max(0, Math.round(innerHeight - this.toastEl.getBoundingClientRect().top))}px`); });
  }
  hideToast() {
    this.toastEl.hidden = true;
    this.toastActions.replaceChildren();
    document.body.classList.remove('sheet-on');
  }

  /**
   * Leaves a still copy of the screen that is ending underneath the next one. The next screen
   * fades in over it, so a picture that carries on does not flash to the dark frame in between.
   */
  holdScreen() {
    this.ghost?.remove();
    this.ghost = null;
    if (!this.main.firstElementChild || motionOff(flags)) return;
    const ghost = this.main.cloneNode(true);
    ghost.removeAttribute('id'); ghost.removeAttribute('tabindex');
    ghost.classList.add('stage-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    this.main.before(ghost);
    // a copy starts scrolled to the top and with empty text boxes: put both back as they were
    const from = this.main.querySelectorAll('*'), to = ghost.querySelectorAll('*');
    from.forEach((el, k) => {
      if (el.scrollTop) to[k].scrollTop = el.scrollTop;
      if (el.scrollLeft) to[k].scrollLeft = el.scrollLeft;
      if ('value' in el && typeof el.value === 'string' && to[k].value !== el.value) to[k].value = el.value;
      if (el.id) to[k].removeAttribute('id');
    });
    const drop = () => { ghost.remove(); if (this.ghost === ghost) this.ghost = null; };
    ghost.addEventListener('animationend', (e) => { if (e.target === ghost) drop(); });
    setTimeout(drop, 900);
    this.ghost = ghost;
  }

  async run(i, sub) {
    this.holdScreen(); // before anything on the old screen is stopped or removed
    this.token?.abort();
    media.stop(); speech.release();
    const ac = this.token = new AbortController();
    this.i = i; this.sub = sub; this.maxSeen = Math.max(this.maxSeen, i);
    this.logStart = media.log.length;
    this.hideToast();
    this.hintBtn.hidden = true; this.hintAction = null;
    if (i > 0 && this.countdown.startedAt === null) this.countdown.start();
    store.setScreen(this.def.id, i);
    this.renderDots();
    clear(this.main);
    this.main.dataset.screen = String(i + 1);
    delete this.main.dataset.opened; // the narrator's opening scene: once per visit to the first screen
    this.main.classList.remove('nar-talk');
    const instr = this.main.closest('.panel')?.querySelector(':scope > .instr');
    if (instr) { instr.replaceChildren(); instr.hidden = true; }
    syncPartNav();
    placeChanged();
    this.main.scrollTop = 0;
    const ctx = {
      root: this.main, signal: ac.signal, clock, media, speech, flags, store, stage: this.def, state: this.state,
      play: (id) => { const done = media.play(id, { signal: ac.signal }); this.listenBtn.disabled = !this.lastLine(); return done; }, // Listen can replay it (the timer may not be running yet)
      wait: (ms) => clock.wait(flags.fast ? Math.min(ms, 20) : ms, ac.signal),
      subtitle: subtitleFor,
      clipText: (id) => CLIPS[id]?.text || '',
      clipDuration: (id) => getManifest().audio?.[id]?.duration || 0,
      startTimer: () => { if (this.countdown.startedAt === null) this.countdown.start(); },
      afterOpening: () => syncPartNav(),
      toast: {
        show: (content, tone) => { if (!ac.signal.aborted) this.showToast(content, tone); },
        hide: () => this.hideToast(),
        /** Puts a button row in the toast when it is showing; false when it is not. */
        addAction: (row) => { if (this.toastEl.hidden || ac.signal.aborted) return false; this.toastActions.append(row); return true; },
      },
      hint: {
        enable: (fn) => { if (ac.signal.aborted) return; this.hintAction = fn; this.hintBtn.hidden = false; this.fitToast(); },
        disable: () => { this.hintBtn.hidden = true; this.hintAction = null; },
      },
      setSub: (s) => { this.sub = s; this.hideToast(); this.hintBtn.hidden = true; this.hintAction = null; this.fitToast(); }, // a new part of the screen starts clean
      goto: (k, s) => this.run(k, s),
    };
    try {
      await this.impl.screens[i](ctx, sub);
      if (ac.signal.aborted) return;
      if (i + 1 < this.impl.screens.length) this.run(i + 1);
      else this.finish();
    } catch (e) {
      if (isAbort(e) || ac.signal.aborted) return;
      console.error(e);
      this.main.append(h('p', { class: 'feedback tone-better', role: 'alert' }, 'Something went wrong on this screen. Use Pause, then Back, and open the stage again.'));
    }
  }

  /** Countdown reached 0: follow the stage's lapse rule, then restart a usable timer. */
  lapse() {
    const rule = this.impl.lapse?.(this.i, this.sub) || {};
    const message = rule.message || 'Time is up. This screen starts again.';
    const restartSec = flags.limit ?? rule.restartSec ?? CONFIG.lapseRestartSec;
    clock.pause(); // freezes media and closes the mic while the notice is open
    const go = (fn) => () => { hideOverlay(); fn(); clock.resume(); this.countdown.restart(restartSec); };
    if (rule.keep) {
      // 7.7: replies already sent are kept; the learner may go on writing or finish.
      const keep = button('Keep writing', 'btn primary');
      const end = button('Finish', 'btn ghost');
      keep.addEventListener('click', go(() => {}));
      end.addEventListener('click', go(() => this.run(rule.finishScreen)));
      showOverlay('lapse', h('p', { class: 'overlay-title' }, message), h('div', { class: 'row center' }, keep, end));
      return;
    }
    const target = rule.target || { screen: this.i };
    const ok = button('Continue', 'btn primary big');
    ok.addEventListener('click', go(() => this.run(target.screen, target.sub)));
    showOverlay('lapse', h('p', { class: 'overlay-title' }, message), ok);
  }

  /** The pause screen shows only 'Paused' with 'Resume' and 'Back'. */
  pause() {
    if (clock.paused) return;
    clock.pause();
    const resume = button('Resume', 'btn primary big');
    const back = button('Back', 'btn ghost');
    resume.addEventListener('click', () => { hideOverlay(); clock.resume(); this.pauseBtn.focus(); });
    back.addEventListener('click', () => { hideOverlay(); this.leave(); location.hash = '#/'; });
    showOverlay('paused', h('p', { class: 'overlay-title' }, 'Paused'), h('div', { class: 'row center' }, resume, back));
  }

  finish() {
    store.markDone(this.def.id);
    this.leave();
    location.hash = '#/';
  }

  leave() {
    this.token?.abort();
    media.stop(); speech.release();
    this.countdown.stop();
    clock.resume();
    this.state = {}; // recordings held in memory are dropped
    runner = null;
    syncPartNav();
    this.hideToast();
  }
}

// ---------- stages screen (the segment menu) ----------
// Left: the segment title, "Your 7 stages" and the list of stages on a grey line, with a green
// line from the heading to the chosen stage and Swiftee sitting on its dot. Right: one large card
// about the chosen stage (title, what happens in it, two counts, Start) with its picture in rings.
// Every stage stays open (the specification asks for a menu of all seven stages): nothing is locked.
let chosenStage = null;
const SVG_NS = 'http://www.w3.org/2000/svg';

function menu() {
  app.dataset.view = 'menu';
  delete app.dataset.stage;
  const prog = STAGES.map((def) => store.stage(def.id));
  const nextIdx = prog.findIndex((p) => !p.done);
  let chosen = STAGES.findIndex((d) => d.id === chosenStage);
  if (chosen < 0) chosen = nextIdx < 0 ? 0 : nextIdx;
  const stateOf = (i) => (prog[i].done ? 'done' : i === nextIdx ? 'next' : 'open');

  // --- left: the titles and the list of stages ---
  const count = h('h2', { class: 'path-count' }, `Your ${STAGES.length} stages`);
  const head = h('header', { class: 'path-head' },
    h('p', { class: 'path-segment' }, 'Segment 7'),
    h('h1', { class: 'path-title' }, 'Asking a Stranger for Help'),
    h('p', { class: 'path-lede' }, 'Ananya asks the way to Room 12.'));
  const stops = STAGES.map((def, i) => {
    const look = stateOf(i), info = PATH[def.id];
    const stop = h('button', { type: 'button', class: `stop ${look}`, dataset: { stage: def.id }, 'aria-label': `Stage ${i + 1}, ${def.title}${prog[i].done ? ', done' : look === 'next' ? ', up next' : ''}` },
      h('span', { class: 'stop-no', 'aria-hidden': 'true' }, String(i + 1)),
      h('span', { class: 'stop-dot', 'aria-hidden': 'true' }, prog[i].done ? icon('check') : null),
      h('span', { class: 'stop-text', 'aria-hidden': 'true' },
        h('span', { class: 'stop-name' }, def.title),
        h('span', { class: 'stop-time' }, `${info.kind} · ${def.time}`, look === 'next' ? h('span', { class: 'stop-next' }, ' · Up next') : null)));
    stop.addEventListener('click', () => {
      choose(i);
      // narrow windows: the card is under the list, so bring it into view
      if (window.matchMedia('(max-width: 899px)').matches) card.scrollIntoView({ block: 'nearest', behavior: motionOff(flags) ? 'auto' : 'smooth' });
    });
    return h('li', { class: 'stop-item', dataset: { look } }, stop);
  });
  const rail = h('span', { class: 'route-rail', 'aria-hidden': 'true' }); // the grey line through every dot
  const hook = document.createElementNS(SVG_NS, 'svg');                   // the green line from the heading to the chosen dot
  hook.setAttribute('class', 'route-hook'); hook.setAttribute('aria-hidden', 'true');
  const hookPath = document.createElementNS(SVG_NS, 'path');
  hook.append(hookPath);
  const bird = h('span', { class: 'swiftee', 'aria-hidden': 'true' }, img('swiftee.base', '', 'swiftee-sit'), img('swiftee.fly', '', 'swiftee-fly'));
  const route = h('ol', { class: 'route' }, stops);
  const list = h('nav', { class: 'path-route', 'aria-label': 'Stages' }, count, rail, route, bird);
  route.addEventListener('keydown', (e) => { // arrow keys walk along the stops
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step || !e.target.classList?.contains('stop')) return;
    e.preventDefault();
    const k = Math.max(0, Math.min(STAGES.length - 1, chosen + step));
    choose(k); stops[k].querySelector('.stop').focus();
  });

  // --- right: the overview card of the chosen stage ---
  const card = h('section', { class: 'path-card', 'aria-live': 'polite' });
  function renderCard() {
    const def = STAGES[chosen], p = prog[chosen], info = PATH[def.id];
    const resume = !p.done && p.started && p.screen > 0;
    const go = h('a', { class: 'btn primary path-start', href: `#/stage/${def.id}`, dataset: { stage: def.id } },
      h('span', { class: 'start-disc', 'aria-hidden': 'true' }, icon('play')),
      h('span', { class: 'stage-status' }, p.done ? 'Practise again' : resume ? `Resume at screen ${p.screen + 1} of ${def.screens}` : 'Start'));
    go.addEventListener('click', async (e) => {
      if (flags.fast || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (coverIsUp()) return;
      await raiseCover(go, `Stage ${chosen + 1} of ${STAGES.length} · ${info.kind}`, def.title);
      location.hash = `#/stage/${def.id}`;
    });
    const art = h('span', { class: 'card-tile' }, info.art.img ? img(info.art.img, '', 'card-img') : icon(info.art.icon));
    card.className = `path-card ${stateOf(chosen)}`;
    card.dataset.stage = def.id;
    card.replaceChildren(
      h('div', { class: 'card-main' },
        h('h2', { class: `card-name${def.title.length > 22 ? ' long' : ''}` }, def.title),
        h('p', { class: 'card-about' }, info.about),
        h('ul', { class: 'card-facts' },
          h('li', {}, h('b', {}, String(info.count[0])), h('span', {}, info.count[1])),
          // the same time as the list beside it, not the countdown (review of 14 December 2026)
          h('li', {}, h('b', {}, def.time.replace(/ minutes$/, '')), h('span', {}, 'minutes'))),
        h('div', { class: 'card-actions' }, go)),
      h('div', { class: 'card-art', style: `--stage:${info.colour}`, 'aria-hidden': 'true' }, art));
  }

  // --- under the list: the word cards, the local reset, and the install button where on-device recognition can be installed ---
  const install = speech.caps.stt === 'downloadable' ? button('Install on-device recognition', 'btn link small') : null;
  install?.addEventListener('click', async () => { install.disabled = true; install.textContent = 'Installing…'; await speech.installLocalPack(); menu(); });
  const reset = button('Reset saved progress on this device', 'btn link small');
  reset.addEventListener('click', () => { store.reset(); chosenStage = null; menu(); });
  const words = h('a', { class: 'words-link', href: '#/words' }, icon('book'), h('span', { class: 'words-title' }, 'Word cards'));
  const foot = h('div', { class: 'device-foot' }, words, reset, install);

  /** The grey line runs through every dot; the green line hooks from the heading to the chosen dot, where Swiftee sits. */
  let birdAt = null;
  function place(fly) {
    const box = list.getBoundingClientRect();
    const zz = parseFloat(getComputedStyle(list.closest('.path')).zoom) || 1; // big screens: the screen is zoomed, its drawing is in unzoomed units
    const centre = (el) => { const r = el.getBoundingClientRect(); return { x: (r.left - box.left + r.width / 2) / zz, y: (r.top - box.top + r.height / 2) / zz }; };
    const dots = stops.map((li) => centre(li.querySelector('.stop-dot')));
    const first = dots[0], last = dots[dots.length - 1], at = dots[chosen];
    rail.style.left = `${first.x}px`; rail.style.top = `${first.y}px`; rail.style.height = `${last.y - first.y}px`;
    // the hook: from just left of "Your 7 stages", out to the left, down, and back in to the dot
    const c = count.getBoundingClientRect();
    const no = stops[0].querySelector('.stop-no').getBoundingClientRect();
    const sx = (c.left - box.left) / zz - 10, sy = (c.top - box.top + c.height / 2) / zz, ex = at.x - 16;
    // out to the left of the stage numbers, straight down, and back in to the dot, with round corners
    // (it comes in to Swiftee above the stage number, so the number stays readable)
    const lx = (no.left - box.left) / zz - 12, ey = at.y - 18, r = Math.max(4, Math.min(24, (ey - sy) / 2));
    hook.setAttribute('width', String(box.width / zz)); hook.setAttribute('height', String(box.height / zz));
    const d = `M ${sx} ${sy} Q ${lx} ${sy} ${lx} ${sy + r} L ${lx} ${ey - r} Q ${lx} ${ey} ${ex} ${ey}`;
    if (fly && !motionOff(flags)) hookPath.style.d = `path("${d}")`; else { hookPath.style.transition = 'none'; hookPath.style.d = `path("${d}")`; void hookPath.getBoundingClientRect(); hookPath.style.transition = ''; }
    hookPath.setAttribute('d', d); // for browsers without the CSS d property
    if (fly && birdAt && !motionOff(flags) && (birdAt.x !== at.x || birdAt.y !== at.y)) {
      bird.classList.add('flying');
      window.gsap.killTweensOf(bird);
      window.gsap.fromTo(bird, { '--bx': `${birdAt.x}px`, '--by': `${birdAt.y}px` }, {
        '--bx': `${at.x}px`, '--by': `${at.y}px`, duration: 0.7, ease: 'power2.inOut',
        onComplete: () => bird.classList.remove('flying'),
      });
    } else {
      window.gsap?.killTweensOf(bird);
      bird.classList.remove('flying');
      bird.style.setProperty('--bx', `${at.x}px`); bird.style.setProperty('--by', `${at.y}px`);
    }
    birdAt = at;
  }
  function choose(i) {
    const moved = i !== chosen;
    chosen = i; chosenStage = STAGES[i].id;
    stops.forEach((li, k) => li.classList.toggle('chosen', k === i));
    renderCard();
    if (moved) rise(card.querySelectorAll('.card-name, .card-about, .card-facts > li, .card-actions, .card-art'));
    place(moved);
  }

  list.prepend(hook);
  const panel = h('main', { class: 'panel path-panel' }, fullScreenButton('round-btn fs-btn fs-home'), h('div', { class: 'path' }, h('div', { class: 'path-left' }, head, list, foot), h('div', { class: 'path-side' }, card)));
  clear(app).append(panel);
  document.title = 'Segment 7: Asking a Stranger for Help';
  choose(chosen);
  const ro = new ResizeObserver(() => place(false));
  ro.observe(list);
  menuAbort = () => ro.disconnect();
}

function wordsView() {
  app.dataset.view = 'words';
  delete app.dataset.stage;
  const main = h('main', { class: 'stage standalone', id: 'stage' });
  clear(app).append(stagePanel(topBar({ title: h('h1', { class: 'place-name' }, 'Word cards'), mark: stageMark('7.4') }), main));
  const ac = new AbortController();
  viewAbort = ac;
  wordCards({
    root: main, signal: ac.signal, clock, media, flags,
    play: (id) => media.play(id, { signal: ac.signal }),
    wait: (ms) => clock.wait(ms, ac.signal),
  }, { standalone: true }).catch(() => {});
}

// ---------- routing ----------
let viewAbort = null;
let menuAbort = null;
async function route() {
  runner?.leave();
  viewAbort?.abort(); viewAbort = null;
  menuAbort?.(); menuAbort = null;
  media.stop();
  hideOverlay();
  const m = location.hash.match(/^#\/stage\/(7\.[1-7])$/);
  if (m) {
    const def = STAGES.find((s) => s.id === m[1]);
    const p = store.stage(def.id);
    const mine = runner = new Runner(def);
    chosenStage = def.id;
    document.title = `${def.id} ${def.title}`;
    starting = true;
    await liftCover(); // the stage is drawn under the cover; it starts when the cover has lifted
    if (runner === mine) {
      const asked = jumpTo?.stage === def.id ? jumpTo.screen : null; // the latest jump from the development tool
      jumpTo = null; starting = false;
      mine.start(asked ?? (p.done ? 0 : p.screen || 0));
    }
  } else {
    jumpTo = null; starting = false;
    runner = null;
    liftCover();
    if (location.hash === '#/words') wordsView();
    else menu();
    syncPartNav();
    placeChanged();
  }
}

/** Fetches the local pictures one by one in the background, so later screens appear complete at once. */
function warmImages() {
  const paths = Object.values(getManifest().images || {}).filter((i) => i.type !== 'video').map((i) => i.path).filter(Boolean);
  let i = 0;
  const next = () => {
    if (i >= paths.length) return;
    const pic = new Image();
    pic.onload = pic.onerror = () => setTimeout(next, 30);
    pic.src = paths[i++];
  };
  setTimeout(next, 400);
}

// ----- going straight to a page (used by the testing menu in dev-menu/ and by the browser tests) -----
let jumpTo = null, starting = false;
/** Tells whoever listens (the testing menu) that the page has changed. */
function placeChanged() { window.dispatchEvent(new Event('seg7:place')); }
/** Goes straight to one screen of one stage, whatever has been seen or finished. */
function jump(stageId, screen) {
  hideOverlay();
  if (clock.paused) clock.resume();
  if (starting && runner?.def.id === stageId) { jumpTo = { stage: stageId, screen }; placeChanged(); return; } // that stage is still opening: it will start here
  if (runner && runner.def.id === stageId && location.hash === `#/stage/${stageId}`) { runner.maxSeen = Math.max(runner.maxSeen, screen); runner.run(screen); return; }
  jumpTo = { stage: stageId, screen };
  if (location.hash === `#/stage/${stageId}`) route(); else location.hash = `#/stage/${stageId}`;
}
/** { stage, screen } of the page on show, or null on the learning path. */
const where = () => jumpTo || (runner && location.hash.startsWith('#/stage/') ? { stage: runner.def.id, screen: runner.i ?? 0 } : null);

async function boot() {
  try {
    await loadManifest();
  } catch (e) {
    clear(app).append(h('p', { class: 'feedback tone-better', role: 'alert' }, 'The asset manifest could not be loaded. Open this page through the local server (see README), not as a file.'));
    return;
  }
  await speech.detect();
  warmImages();
  window.addEventListener('hashchange', route);
  // Leaving the page: stop sound and release the microphone.
  window.addEventListener('pagehide', () => { media.stop(); speech.release(); });
  route();
}

// Exposed for the automated browser tests and the testing menu only (no behaviour depends on it).
window.__seg7 = { clock, media, speech, store, flags, stages: STAGES, jump, where, get runner() { return runner; } };
boot();
