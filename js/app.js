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
import { subtitleFor } from './content/clips.js';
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

// ---------- shell (DESIGN.md: black page, top bar, light panel, 16:9 stage frame) ----------
/** Top bar: Back at the left, the place pill in the middle, the status pill at the right. */
function topBar({ place, back = true, status = null }) {
  return h('header', { class: 'bar' },
    h('div', { class: 'bar-side' }, back ? h('a', { class: 'back-btn', href: '#/', 'aria-label': 'Back to the learning path' }, icon('back'), h('span', { class: 'back-word', 'aria-hidden': 'true' }, 'Back')) : null),
    h('div', { class: 'place-pill' }, place),
    h('div', { class: 'bar-side bar-tools' }, status));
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
  overlay.replaceChildren(h('div', { class: 'overlay-card' }, kids));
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
    this.i = 0; this.sub = undefined; this.maxSeen = 0; this.token = null;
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
    this.pauseBtn = h('button', { type: 'button', class: 'round-btn pause-btn', 'aria-label': 'Pause', onclick: () => this.pause() }, icon('pause'));
    this.main = h('main', { class: 'stage', id: 'stage', tabindex: '-1' });
    clear(app).append(
      topBar({
        place: [icon('chat', 'place-icon'), h('h1', { class: 'place-name' }, h('span', { class: 'stage-no' }, this.def.id), ' ', this.def.title)],
        status: h('span', { class: 'status-pill' },
          this.def.practice ? [h('span', { class: 'tag-practice' }, 'Practice'), h('span', { class: 'status-sep', 'aria-hidden': 'true' }, '·')] : null,
          this.timer),
      }),
      h('div', { class: 'panel' }, h('div', { class: 'frame' }, this.dots, this.pauseBtn, this.main)));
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
    this.timer.classList.toggle('low', ms <= 60000);
  }

  start(screen = 0) {
    this.countdown.start();
    return this.run(Math.min(screen, this.impl.screens.length - 1));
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
    store.setScreen(this.def.id, i);
    this.renderDots();
    clear(this.main);
    this.main.dataset.screen = String(i + 1);
    placeChanged();
    this.main.scrollTop = 0;
    const ctx = {
      root: this.main, signal: ac.signal, clock, media, speech, flags, store, stage: this.def, state: this.state,
      play: (id) => media.play(id, { signal: ac.signal }),
      wait: (ms) => clock.wait(flags.fast ? Math.min(ms, 20) : ms, ac.signal),
      subtitle: subtitleFor,
      setSub: (s) => { this.sub = s; },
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
  }
}

// ---------- learning path (the segment menu) ----------
// Layout from DESIGN.md section 7. Every stage stays open (the specification asks for a menu of
// all seven stages), so stops use the design's 'done', 'next' and 'open' looks: nothing is locked.
const SWING = [-55, 55, -8]; // each stop's distance from the route's centre line
let chosenStage = null;

function menu() {
  app.dataset.view = 'menu';
  delete app.dataset.stage;
  const prog = STAGES.map((def) => store.stage(def.id));
  const doneCount = prog.filter((p) => p.done).length;
  const nextIdx = prog.findIndex((p) => !p.done);
  let chosen = STAGES.findIndex((d) => d.id === chosenStage);
  if (chosen < 0) chosen = nextIdx < 0 ? 0 : nextIdx;

  // --- dark header card: segment, title, progress pips, word cards ---
  const header = h('header', { class: 'path-header' },
    h('p', { class: 'path-segment' }, 'Segment 7'),
    h('h1', { class: 'path-title' }, 'Asking a Stranger for Help'),
    h('p', { class: 'path-lede' }, 'The room list told Ananya where Room 12 is, but not how to get there. Asking someone directly is the natural next step.'),
    h('div', { class: 'path-progress' },
      h('span', { class: 'pips', 'aria-hidden': 'true' }, prog.map((p, i) => h('i', { class: p.done ? 'pip done' : i === nextIdx ? 'pip next' : 'pip' }))),
      h('span', { class: 'pip-count' }, `${doneCount} of ${STAGES.length} stages done`)),
    h('a', { class: 'words-link', href: '#/words' }, icon('book'), h('span', { class: 'words-title' }, 'Word cards')));

  // --- white card about the chosen stage ---
  const card = h('section', { class: 'path-card', 'aria-live': 'polite' });
  function renderCard() {
    const def = STAGES[chosen], p = prog[chosen];
    const resume = !p.done && p.started && p.screen > 0;
    const state = p.done ? 'Done' : chosen === nextIdx ? 'Up next' : resume ? 'Started' : 'Open';
    const go = h('a', { class: 'btn primary path-start', href: `#/stage/${def.id}`, dataset: { stage: def.id } },
      h('span', { class: 'stage-status' }, p.done ? 'Practise again' : resume ? `Resume at screen ${p.screen + 1} of ${def.screens}` : 'Start'));
    go.addEventListener('click', async (e) => {
      if (flags.fast || e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      if (coverIsUp()) return;
      await raiseCover(go, `Stage ${def.id}`, def.title);
      location.hash = `#/stage/${def.id}`;
    });
    card.className = `path-card ${p.done ? 'done' : chosen === nextIdx ? 'next' : 'open'}`;
    card.dataset.stage = def.id;
    card.replaceChildren(
      h('p', { class: 'card-labels' }, h('span', {}, `Stage ${def.id}`), h('span', { class: 'card-state' }, state)),
      h('h2', { class: 'card-name' }, def.title),
      h('ul', { class: 'card-facts' }, h('li', {}, def.time), h('li', {}, `${def.screens} screens`), def.practice ? h('li', {}, 'Practice') : null),
      h('div', { class: 'card-actions' }, go));
  }

  // --- the route: a winding line of round stops ---
  const stops = STAGES.map((def, i) => {
    const p = prog[i];
    const look = p.done ? 'done' : i === nextIdx ? 'next' : 'open';
    const dx = SWING[i % 3];
    const stop = h('button', { type: 'button', class: `stop ${look}`, dataset: { stage: def.id }, 'aria-label': `Stage ${def.id}, ${def.title}${p.done ? ', done' : ''}` },
      h('span', { class: 'stop-no', 'aria-hidden': 'true' }, String(i + 1)),
      p.done ? h('span', { class: 'stop-tick', 'aria-hidden': 'true' }, icon('check')) : null);
    stop.addEventListener('click', () => choose(i, { toggle: true }));
    return h('li', { class: `stop-item ${dx > 0 ? 'label-left' : 'label-right'}`, style: `--i:${i};--dx:${dx}`, dataset: { look } },
      look === 'next' ? h('span', { class: 'start-flag', 'aria-hidden': 'true' }, 'Start') : null,
      stop,
      h('div', { class: 'stop-label', 'aria-hidden': 'true' }, h('span', { class: 'stop-stage' }, `Stage ${def.id}`), h('span', { class: 'stop-name' }, def.title), h('span', { class: 'stop-time' }, def.time)));
  });
  const trail = h('div', { class: 'trail', 'aria-hidden': 'true' });
  const cardSlot = h('li', { class: 'card-slot' }); // phones: the card opens under the chosen stop
  const route = h('ol', { class: 'route', style: `--n:${STAGES.length}` }, stops, cardSlot);
  route.prepend(trail);
  route.addEventListener('keydown', (e) => { // arrow keys walk along the stops
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step || !e.target.classList?.contains('stop')) return;
    e.preventDefault();
    const k = Math.max(0, Math.min(STAGES.length - 1, chosen + step));
    choose(k); stops[k].querySelector('.stop').focus();
  });

  // --- this device: the local reset, and the install button where on-device recognition can be installed ---
  // (How the learner will answer is said at each speaking turn, next to the mic or the typing box.)
  const install = speech.caps.stt === 'downloadable' ? button('Install on-device recognition', 'btn link small') : null;
  install?.addEventListener('click', async () => { install.disabled = true; install.textContent = 'Installing…'; await speech.installLocalPack(); menu(); });
  const reset = button('Reset saved progress on this device', 'btn link small');
  reset.addEventListener('click', () => { store.reset(); chosenStage = null; menu(); });
  const device = h('div', { class: 'device-foot' }, reset, install);

  const side = h('div', { class: 'path-side' }, header, card, device);
  const narrow = window.matchMedia('(max-width: 899px)');
  let cardOpen = true;

  /** Dotted trail through the centres of the stops; green as far as the next stage. */
  function drawTrail() {
    const pts = stops.map((li) => { const b = li.querySelector('.stop'); return [li.offsetLeft + b.offsetLeft + b.offsetWidth / 2, li.offsetTop + b.offsetTop + b.offsetWidth / 2]; });
    const seg = (a, b) => `C${a[0]},${(a[1] + b[1]) / 2} ${b[0]},${(a[1] + b[1]) / 2} ${b[0]},${b[1]}`;
    const path = (list) => (list.length < 2 ? '' : `M${list[0][0]},${list[0][1]} ` + list.slice(1).map((pt, k) => seg(list[k], pt)).join(' '));
    const greenTo = nextIdx < 0 ? pts.length : nextIdx + 1;
    trail.innerHTML = `<svg width="${route.offsetWidth}" height="${route.offsetHeight}"><path class="trail-all" d="${path(pts)}"/><path class="trail-done" d="${path(pts.slice(0, greenTo))}"/></svg>`;
  }
  function place() {
    if (narrow.matches) {
      cardSlot.style.setProperty('--at', String(chosen + 1));
      cardSlot.hidden = !cardOpen;
      if (cardOpen && card.parentElement !== cardSlot) cardSlot.append(card);
      route.style.setProperty('--card-h', cardOpen ? `${cardSlot.offsetHeight + 40}px` : '0px');
      stops.forEach((li, i) => li.classList.toggle('pushed', cardOpen && i > chosen));
    } else {
      cardSlot.hidden = true;
      route.style.setProperty('--card-h', '0px');
      stops.forEach((li) => li.classList.remove('pushed'));
      if (card.parentElement !== side) header.after(card);
    }
    drawTrail();
  }
  function choose(i, { toggle = false } = {}) {
    if (toggle && narrow.matches && i === chosen) cardOpen = !cardOpen; // phones: a second tap closes the card
    else cardOpen = true;
    chosen = i; chosenStage = STAGES[i].id;
    stops.forEach((li, k) => li.classList.toggle('chosen', k === i));
    renderCard();
    card.classList.remove('arrive'); void card.offsetWidth; card.classList.add('arrive');
    place();
  }

  const panel = h('main', { class: 'panel path-panel' }, h('div', { class: 'path' }, h('nav', { class: 'path-route', 'aria-label': 'Stages' }, route), side));
  clear(app).append(topBar({ place: h('span', { class: 'place-name' }, 'Learning path'), back: false }), panel);
  document.title = 'Segment 7: Asking a Stranger for Help';
  choose(chosen);
  const ro = new ResizeObserver(place);
  ro.observe(route); ro.observe(card);
  menuAbort = () => ro.disconnect();
  stops[chosen].querySelector('.stop').focus({ preventScroll: true });
}

function wordsView() {
  app.dataset.view = 'words';
  delete app.dataset.stage;
  const main = h('main', { class: 'stage standalone', id: 'stage' });
  clear(app).append(
    topBar({ place: [icon('book', 'place-icon'), h('h1', { class: 'place-name' }, 'Word cards')] }),
    h('div', { class: 'panel' }, h('div', { class: 'frame' }, main)));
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
    placeChanged();
  }
}

/** Fetches the local pictures one by one in the background, so later screens appear complete at once. */
function warmImages() {
  const paths = Object.values(getManifest().images || {}).map((i) => i.path).filter(Boolean);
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
