// 7.1 "video": DEVELOPMENT FALLBACK.
// The ~60 s animated video was not supplied. This player sequences the supplied story stills
// with the dialogue audio and subtitles, and freezes at Ananya's lines exactly where the video
// would stop. It is a storyboard, not the required video, and is labelled as such on screen.
import { h } from '../core/dom.js';
import { img, cssUrl } from '../core/assets.js';
import { subtitleBar, learnerLine } from './common.js';
import { gsap, motionOff } from '../core/motion.js';

export function createStoryboard(ctx, segments) {
  const frame = h('div', { class: 'story-frame' });
  const bar = subtitleBar();
  const note = h('p', { class: 'story-note' });
  const el = h('div', { class: 'storyboard' },
    h('div', { class: 'story-stage' }, frame,
      h('span', { class: 'dev-tag', title: 'The animated video was not supplied. These are the supplied story pictures in sequence.' }, 'Development storyboard (video not supplied)')),
    bar.el, note);
  const byId = Object.fromEntries(segments.map((s) => [s.id, s]));
  let shown = null;
  let turn = 0;

  // Each picture is a layer: the whole picture on a blurred copy of itself. A new picture
  // dissolves in over the one before it, so the change is never a hard cut or an empty frame.
  function show(id) {
    const seg = byId[id];
    if (shown !== seg.image) {
      shown = seg.image;
      const mine = ++turn;
      const pic = img(seg.image, seg.caption || 'Story picture', 'story-img');
      const layer = h('div', { class: 'story-layer', style: `--pic:${cssUrl(seg.image)}` }, pic);
      const settle = () => { for (const old of [...frame.children]) if (old !== layer) old.remove(); };
      if (!frame.firstChild || motionOff(ctx.flags)) { frame.append(layer); settle(); return seg; }
      // Wait until the picture can be drawn, then dissolve. A picture that was replaced
      // before it was ready (a skipped line) is never shown.
      (pic.decode ? pic.decode().catch(() => {}) : Promise.resolve()).then(() => {
        if (mine !== turn || ctx.signal.aborted) return;
        frame.append(layer);
        gsap.fromTo(layer, { opacity: 0 }, { opacity: 1, duration: 0.55, ease: 'power1.inOut', onComplete: () => { if (layer.isConnected) settle(); } });
      });
    }
    return seg;
  }

  const api = {
    el, bar,
    show(id) { show(id); bar.clear(); note.textContent = byId[id].caption || ''; },
    /** Frozen at a stop: the picture holds still and the learner speaks. */
    freeze(on = true) { el.classList.toggle('frozen', on); if (on) { bar.clear(); } },
    /**
     * Plays segments in order.
     * ananya: 'voice' (her recorded line) | 'skip' (stop points handled by the caller) |
     *         'learner' (the learner's own turns, from `turns`)
     */
    async play(ids, { ananya = 'voice', turns = [] } = {}) {
      api.freeze(false);
      el.classList.add('playing');
      try {
        for (const id of ids) {
          const seg = show(id);
          note.textContent = seg.caption || '';
          if (seg.ananya !== undefined) {
            if (ananya === 'skip') continue;
            if (ananya === 'learner') { await learnerLine(ctx, turns[seg.ananya], bar); continue; }
            bar.set('Ananya', ctx.subtitle(seg.clip));
            await ctx.play(seg.clip);
          } else if (seg.clip) {
            bar.set(seg.speaker, ctx.subtitle(seg.clip));
            await ctx.play(seg.clip);
          } else {
            bar.clear();
            await ctx.wait(seg.hold * 1000);
          }
          await ctx.wait(250);
        }
      } finally { el.classList.remove('playing'); }
    },
  };
  return api;
}
