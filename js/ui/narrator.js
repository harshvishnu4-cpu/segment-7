// The narrator, as in Segment 6 and Segment 5 (segment-6.vercel.app, js/narrator.js there): the same
// course narrator, from the same files.
// - Chrome, Edge and Firefox: a short video of her talking with her hands (assets/vid/narrator-v3.webm,
//   transparent background). It plays while her voice sounds and holds on a frame with her mouth
//   closed in the pauses, so her mouth opens and closes with the voice. Segment 6 listens to the
//   loudness; here the pauses come from the clip's phonetic timing (assets/lipsync/narrator.json),
//   read at the audio's own clock, so pause, seeking and replay stay in step.
// - Safari cannot show a transparent video, so there (and with ?narrator=sheet) she is drawn from
//   Segment 6's sprite sheet (assets/img/narrator-sheet.webp): eight mouth shapes chosen from the same
//   timing, blinks, and the gestures wave, point and open palm.
// - A narrator line with no timing data (the device voice) simply plays the talking.
// Her still picture (the video's first frame) shows until the video can play.
import { h } from '../core/dom.js';
import { motionOff } from '../core/motion.js';
import { CLIPS } from '../content/clips.js';
import { loadLipsync, mouthAt, talkPattern, OPENNESS } from '../core/lipsync.js';

const asset = (path) => new URL(`../../${path}`, import.meta.url).href;
const VIDEO = 'assets/vid/narrator-v3.webm', STILL = 'assets/img/narrator-rest.png', SHEET = 'assets/img/narrator-sheet.webp';
/** narrator-v3.webm, one digit per frame (24 fps): 1 = her mouth is closed in that frame (measured from the video by Segment 6). */
const VIDEO_CLOSED = '111111111111111111111111100000000000001110000001000000000000000000011000000001111111110000001111000000000000000000000000000000000000000000000000000110000000000011111111111000011100000000000000';
export const VIDEO_SIZE = { width: 772, height: 672 };
/** The sprite sheet: 4 × 4 frames of 373 × 560, all lined up on the same body. */
const FW = 373, FH = 560, COLS = 4;
export const SHEET_SIZE = { width: FW, height: FH };
const F = { idle: 0, blinkHalf: 1, blink: 2, smile: 3, M: 4, E: 5, A: 6, O: 7, F: 8, EE: 9, UH: 10, L: 11, wave: 12, point: 13, palm: 14, nod: 15 };
/** Rhubarb's mouth shapes on the sheet's frames. */
const SHAPE_FRAME = { A: F.M, B: F.EE, C: F.E, D: F.A, E: F.UH, F: F.O, G: F.F, H: F.L, X: F.idle };
const FRAME_OPEN = { [F.A]: 1, [F.O]: 0.7, [F.EE]: 0.6, [F.E]: 0.45, [F.UH]: 0.35, [F.L]: 0.35, [F.F]: 0.25 };

/** A transparent WebM shows in Chrome, Edge and Firefox; Safari shows its background, so it gets the sheet. */
export function videoWorks() {
  const ua = navigator.userAgent;
  const safari = /Safari\//.test(ua) && !/(Chrome|Chromium|Edg|OPR|Brave|Firefox)\//.test(ua);
  return !safari && document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== '';
}

let sheetImage = null;
function loadSheet() {
  if (!sheetImage) {
    sheetImage = new Image();
    sheetImage.decoding = 'async';
    sheetImage.ready = new Promise((resolve, reject) => { sheetImage.onload = resolve; sheetImage.onerror = reject; });
    sheetImage.src = asset(SHEET);
  }
  return sheetImage.ready.then(() => sheetImage);
}

/** What the narrator is doing this frame: speaking (her line is playing) and the mouth shape at the audio's clock. */
function voiceState(ctx, cues, talk, now) {
  const media = ctx.media, audio = media.audio, cur = media.current, id = media.clipId;
  if (!cur || CLIPS[id]?.who !== 'narrator' || media.clock?.paused) return { speaking: false, shape: 'X', timed: false };
  if (cur.kind === 'audio') {
    const speaking = !audio.paused && !audio.ended && audio.readyState >= 3;
    const c = cues?.[id];
    if (c) return { speaking, shape: mouthAt(c, audio.currentTime, speaking), timed: true };
    return { speaking, shape: speaking ? talk(now) : 'X', timed: false };
  }
  return { speaking: true, shape: talk(now), timed: false }; // the device voice
}

/**
 * The narrator figure. `ctx` gives media, flags and the abort signal of the screen. The figure has
 * `gesture(name, ms)` (wave, point, palm, nod), which only the drawn narrator can do: the video's
 * gestures are in the video.
 */
export function narratorFigure(ctx, { sheet = null } = {}) {
  const useSheet = sheet ?? (new URLSearchParams(location.search).get('narrator') === 'sheet' || !videoWorks());
  const figure = h('figure', { class: 'narrator-figure', dataset: { kind: useSheet ? 'sheet' : 'video', mouth: 'closed', speaking: 'false' }, 'aria-hidden': 'true' });
  const calm = motionOff(ctx.flags);
  if (calm) figure.classList.add('calm');
  let raf = 0, disposed = false, cues = null;
  const stop = () => { disposed = true; cancelAnimationFrame(raf); figure.dataset.speaking = 'false'; ctx.signal?.removeEventListener('abort', stop); };
  ctx.signal?.addEventListener('abort', stop, { once: true });
  loadLipsync().then((t) => { cues = Object.fromEntries(Object.entries(t.clips).map(([id, c]) => [id, c.mouthCues])); }).catch(() => { cues = {}; });
  let talkSeed = 0, talkShape = 'X', talkUntil = 0;
  const talk = (now) => { if (now >= talkUntil) { const t = talkPattern(talkSeed++); talkShape = t.shape; talkUntil = now + t.hold; } return talkShape; };
  // runs `frame(now)` every frame while the figure is on screen; stops when it is removed (or never shown)
  const loop = (frame) => {
    let seen = false, waited = 0;
    const tick = (now) => {
      if (disposed) return;
      if (!figure.isConnected) { if (seen || ++waited > 600) { stop(); return; } raf = requestAnimationFrame(tick); return; }
      seen = true; frame(now); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  };

  if (!useSheet) {
    // ---------- the video ----------
    const v = h('video', { class: 'narrator-media', src: asset(VIDEO), poster: asset(STILL), muted: true, playsinline: true, preload: 'auto', disablepictureinpicture: true });
    v.muted = true; v.loop = true; v.playsInline = true;
    figure.append(h('span', { class: 'narrator-bob' }, v));
    figure.gesture = () => {};
    v.addEventListener('loadeddata', () => { try { v.currentTime = 0; } catch { /* not seekable yet */ } figure.dataset.lipsync = 'ready'; }, { once: true });
    v.addEventListener('error', () => { figure.dataset.lipsync = 'unavailable'; }, { once: true });
    const closedAt = (t) => VIDEO_CLOSED[Math.min(VIDEO_CLOSED.length - 1, Math.max(0, Math.floor(t * 24)))] === '1';
    let was = false, quietAt = 0;
    loop((now) => {
      const { speaking, shape, timed } = voiceState(ctx, cues, talk, now);
      if (speaking && !was) { quietAt = 0; v.playbackRate = 1; v.play().catch(() => {}); }
      if (!speaking && was) { v.pause(); try { v.currentTime = 0; } catch { /* none */ } }
      if (speaking) {
        // her voice sounds (any shape but rest): the video plays, a little faster on open sounds;
        // in a pause it runs on to the next frame with her mouth closed (at most a quarter second) and holds
        const voiced = !timed || shape !== 'X';
        if (voiced) {
          quietAt = 0;
          v.playbackRate = 0.9 + 0.25 * (OPENNESS[shape] ?? 0.5);
          if (v.paused) v.play().catch(() => {});
        } else {
          if (!quietAt) quietAt = now;
          if (!v.paused && now - quietAt > 90 && (closedAt(v.currentTime) || now - quietAt > 260)) v.pause();
        }
      }
      was = speaking;
      figure.dataset.speaking = String(speaking);
      figure.dataset.mouth = speaking && !closedAt(v.currentTime) ? 'open' : 'closed';
    });
    const end = () => { try { v.pause(); v.removeAttribute('src'); v.load(); } catch { /* none */ } };
    ctx.signal?.addEventListener('abort', end, { once: true });
    return figure;
  }

  // ---------- the drawn narrator (Safari, or ?narrator=sheet) ----------
  const canvas = h('canvas', { class: 'narrator-media', width: FW, height: FH });
  const bob = h('span', { class: 'narrator-bob' }, canvas);
  figure.append(h('span', { class: 'narrator-breathe' }, bob));
  const cx = canvas.getContext('2d');
  let gest = null;
  figure.gesture = (name, ms = 1100) => { if (F[name] !== undefined) gest = { f: F[name], until: performance.now() + ms }; };
  loadSheet().then((sheetImg) => {
    if (disposed) return;
    figure.dataset.lipsync = 'ready';
    let frameShown = -1, bobY = 0, last = performance.now();
    let nextBlink = performance.now() + 2000 + Math.random() * 2000, blinkAt = -1;
    const draw = (f) => {
      if (f === frameShown) return;
      frameShown = f;
      cx.clearRect(0, 0, FW, FH);
      cx.drawImage(sheetImg, (f % COLS) * FW, Math.floor(f / COLS) * FH, FW, FH, 0, 0, FW, FH);
    };
    draw(F.idle);
    loop((now) => {
      const dt = Math.min(80, now - last); last = now;
      const { speaking, shape } = voiceState(ctx, cues, talk, now);
      let f = F.idle;
      if (gest && now < gest.until) f = gest.f;
      else {
        gest = null;
        if (speaking) f = SHAPE_FRAME[shape] ?? F.idle;
        // blink every 3–5.5 s, preferably in a pause in her voice: half, closed, half (200 ms)
        if (!ctx.flags?.fast) {
          if (blinkAt < 0 && now >= nextBlink && (!speaking || f === F.M || f === F.idle || now - nextBlink > 900)) blinkAt = now;
          if (blinkAt >= 0) {
            const e = now - blinkAt;
            if (e < 60) f = F.blinkHalf; else if (e < 140) f = F.blink; else if (e < 200) f = F.blinkHalf;
            else { blinkAt = -1; nextBlink = now + 3000 + Math.random() * 2500; }
          }
        }
      }
      draw(f);
      if (!calm) { // her head lifts a little on open sounds
        const target = speaking ? -0.45 * (FRAME_OPEN[f] || 0) : 0;
        bobY += (target - bobY) * (1 - Math.exp(-dt / 90));
        bob.style.transform = `translateY(${bobY.toFixed(3)}%)`;
      }
      figure.dataset.speaking = String(speaking);
      figure.dataset.mouth = speaking && f !== F.idle && f !== F.M && !(f >= F.blinkHalf && f <= F.smile) ? 'open' : 'closed';
      figure.dataset.frame = String(f);
    });
  }).catch(() => { if (!disposed) figure.dataset.lipsync = 'unavailable'; });
  return figure;
}
