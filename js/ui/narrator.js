// The narrator, animated the way Segment 6 animates her, from the project's own sprite sheet:
// - lip sync: her mouth is one of nine drawn shapes, chosen from the phonetic timing of the clip
//   (assets/lipsync/narrator.json) at the audio's own clock, so pause, seeking and replay stay in step.
//   A narrator line with no timing data (the device voice) gets a soft talking pattern instead.
// - she blinks every 3–5 s, preferably in a pause in her voice, now and then twice;
// - she breathes (CSS), and her head lifts a little on open sounds;
// - she steps in when her scene opens (CSS); the scenes move her out.
// Her still picture shows until the sprite sheet has loaded, and stays if it cannot load.
import { h } from '../core/dom.js';
import { img } from '../core/assets.js';
import { motionOff } from '../core/motion.js';
import { CLIPS } from '../content/clips.js';
import { loadNarratorRig, mouthAt, talkPattern, MOUTH_SHAPES, OPENNESS } from '../core/lipsync.js';

const pct = (v, of) => `${(v / of) * 100}%`;

export function narratorFigure(ctx) {
  const picture = img('narrator.figure', 'The narrator');
  const rig = h('span', { class: 'narrator-rig' }, picture);
  const bob = h('span', { class: 'narrator-bob' }, rig);
  const figure = h('figure', { class: 'narrator-figure', 'data-mouth': 'X', 'data-blink': 'open' }, h('span', { class: 'narrator-breathe' }, bob));
  const calm = motionOff(ctx.flags); // ?fast=1 or reduced motion: no breathing, no head movement
  const blinks = !ctx.flags?.fast; // tests take still pictures
  if (calm) figure.classList.add('calm');
  let raf = 0, disposed = false;
  const stop = () => {
    disposed = true; cancelAnimationFrame(raf);
    figure.dataset.mouth = 'X'; figure.dataset.blink = 'open'; figure.dataset.speaking = 'false';
    const mouth = rig.querySelector('.narrator-mouth');
    if (mouth) mouth.style.backgroundPosition = '100% 100%';
    ctx.signal?.removeEventListener('abort', stop);
  };
  ctx.signal?.addEventListener('abort', stop, { once: true });

  loadNarratorRig().then(({ timings, sprites, base, atlas, blink }) => {
    if (disposed || ctx.signal?.aborted) return;
    const { width: W, height: H } = sprites, p = sprites.placement;
    const mouth = h('span', { class: 'narrator-mouth', 'aria-hidden': 'true' });
    Object.assign(mouth.style, {
      left: pct(p.x, W), top: pct(p.y, H), width: pct(p.width, W), height: pct(p.height, H),
      backgroundImage: `url("${atlas.src}")`, backgroundSize: '300% 300%', backgroundPosition: '100% 100%',
    });
    rig.append(mouth);
    let lids = null;
    if (blink && sprites.blink) {
      const b = sprites.blink;
      lids = h('span', { class: 'narrator-blink', 'aria-hidden': 'true' });
      Object.assign(lids.style, {
        left: pct(b.x, W), top: pct(b.y, H), width: pct(b.width, W), height: pct(b.height, H),
        backgroundImage: `url("${blink.src}")`, backgroundSize: `100% ${b.frames.length * 100}%`,
      });
      rig.append(lids);
    }
    picture.src = base.src;
    figure.dataset.lipsync = 'ready';

    const frames = sprites.blink?.frames || [];
    let shown = '', lidShown = '', seen = false, waited = 0;
    let talkSeed = 0, talkShape = 'X', talkUntil = 0;
    let nextBlink = performance.now() + 1600 + Math.random() * 2200, blinkAt = -1;
    let bobY = 0, last = performance.now();
    const talk = (now) => {
      if (now >= talkUntil) { const t = talkPattern(talkSeed++); talkShape = t.shape; talkUntil = now + t.hold; }
      return talkShape;
    };
    const tick = (now) => {
      if (disposed) return;
      if (!figure.isConnected) {
        if (seen || ++waited > 600) { stop(); return; } // removed, or never shown
        raf = requestAnimationFrame(tick); return;
      }
      seen = true;
      const dt = Math.min(80, now - last); last = now;
      const media = ctx.media, audio = media.audio, cur = media.current, id = media.clipId;
      let speaking = false, shape = 'X';
      if (cur && CLIPS[id]?.who === 'narrator' && !media.clock?.paused) {
        if (cur.kind === 'audio') {
          speaking = !audio.paused && !audio.ended && audio.readyState >= 3;
          const cues = timings.clips[id]?.mouthCues;
          shape = cues ? mouthAt(cues, audio.currentTime, speaking) : speaking ? talk(now) : 'X';
        } else if (cur.kind === 'tts') { speaking = true; shape = talk(now); }
      }
      if (shape !== shown) {
        const i = MOUTH_SHAPES.indexOf(shape);
        mouth.style.backgroundPosition = `${(i % 3) * 50}% ${Math.floor(i / 3) * 50}%`;
        figure.dataset.mouth = shape; shown = shape;
      }
      // blink: half closed, closed, half closed (200 ms), preferably while her lips are together
      let lid = 'open';
      if (lids && blinks) {
        if (blinkAt < 0 && now >= nextBlink && (!speaking || OPENNESS[shape] < 0.3 || now - nextBlink > 900)) blinkAt = now;
        if (blinkAt >= 0) {
          const e = now - blinkAt;
          if (e < 55) lid = 'half'; else if (e < 145) lid = 'closed'; else if (e < 200) lid = 'half';
          else { blinkAt = -1; nextBlink = now + (Math.random() < 0.15 ? 260 : 2800 + Math.random() * 2600); }
        }
      }
      if (lid !== lidShown) {
        const k = frames.indexOf(lid);
        if (lids && k >= 0) lids.style.backgroundPosition = `0 ${frames.length > 1 ? (k / (frames.length - 1)) * 100 : 0}%`;
        figure.dataset.blink = lid; lidShown = lid;
      }
      // her head lifts a little on open sounds and settles when she stops
      if (!calm) {
        const target = speaking ? -0.45 * (OPENNESS[shape] || 0) : 0;
        const y = bobY + (target - bobY) * (1 - Math.exp(-dt / 90));
        if (Math.abs(y - bobY) > 0.002) { bobY = y; bob.style.transform = `translateY(${bobY.toFixed(3)}%)`; }
      }
      figure.dataset.speaking = String(speaking);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
  }).catch(() => { if (!disposed) figure.dataset.lipsync = 'unavailable'; });
  return figure;
}
