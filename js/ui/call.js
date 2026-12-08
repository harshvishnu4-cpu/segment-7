// Phone-call screen (7.3, 7.5 Part A, 7.6).
// A call that rings first shows a phone handset with an incoming-call screen: it buzzes, rings
// pulse around it, and the green button is pressed when the call is answered. The call screen
// itself fills the whole picture pane: a caller with a scene picture is shown whole on a blurred
// copy of the picture, a caller with a round face is shown large on the dark call screen.
// The call buttons are decoration only: the learner never has to work the phone.
import { h, icon } from '../core/dom.js';
import { img, cssUrl } from '../core/assets.js';
import { subtitleBar } from './common.js';
import { gsap, motionOff } from '../core/motion.js';

const isPhoto = (id) => id.startsWith('scene.');

export function createCall(ctx, { name, face, alt, transcript = false, rings = false }) {
  const still = () => motionOff(ctx.flags);
  const faceBox = h('div', { class: 'call-face' });
  const status = h('span', { class: 'call-status' }, '');
  const timer = h('span', { class: 'call-timer', 'aria-label': 'Call time' }, '0:00');
  const wave = h('span', { class: 'wave big', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i'), h('i'), h('i'), h('i'));
  const bar = subtitleBar();
  const body = h('div', { class: 'call-body' }); // optional full transcript (7.6)
  const controls = h('div', { class: 'call-controls', 'aria-hidden': 'true' },
    h('span', { class: 'call-btn' }, icon('micOff')), h('span', { class: 'call-btn' }, icon('speaker')), h('span', { class: 'call-btn end' }, icon('phone')));

  // The handset that is shown while the phone rings.
  const ringPhoto = h('div', { class: 'phone-photo' });
  const ringLabel = h('span', { class: 'phone-label' }, 'Incoming call');
  const phone = h('div', { class: 'phone' },
    h('span', { class: 'phone-ear' }),
    h('div', { class: 'phone-screen' },
      ringLabel, h('span', { class: 'phone-name' }, name), ringPhoto,
      h('div', { class: 'phone-actions' },
        h('span', { class: 'phone-btn decline' }, icon('phone')),
        h('span', { class: 'phone-btn accept' }, icon('phone')))));
  const phoneWrap = h('div', { class: 'phone-wrap' }, h('span', { class: 'ring-pulse' }), h('span', { class: 'ring-pulse' }), h('span', { class: 'ring-pulse' }), phone);
  const incoming = h('div', { class: 'incoming', 'aria-hidden': 'true', hidden: !rings }, phoneWrap);

  const el = h('div', { class: `call idle${transcript ? '' : ' full'}` },
    h('div', { class: 'call-top' }, faceBox, h('div', { class: 'call-id' }, h('span', { class: 'call-name' }, name), h('span', { class: 'call-meta' }, status, timer))),
    wave, transcript ? body : bar.el, controls, incoming);

  const setState = (s) => { el.classList.remove('idle', 'ringing', 'connected'); el.classList.add(s); };

  /** Shows a face. A new face dissolves in over the old one, it does not cut. */
  function paint(id, text) {
    const pic = img(id, text);
    el.classList.toggle('photo', isPhoto(id));
    el.classList.toggle('avatar', !isPhoto(id));
    faceBox.style.setProperty('--pic', cssUrl(id));
    phone.style.setProperty('--pic', cssUrl(id));
    ringPhoto.replaceChildren(img(id, ''));
    const settle = () => { for (const old of [...faceBox.children]) if (old !== pic) old.remove(); };
    faceBox.append(pic);
    if (faceBox.children.length === 1 || still()) return settle();
    gsap.fromTo(pic, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.inOut', onComplete: settle });
  }
  paint(face, alt);

  let startedAt = null, tick = null;
  ctx.signal.addEventListener('abort', () => clearInterval(tick), { once: true });

  const api = {
    el, bar, body,
    setFace(id, newAlt) { paint(id, newAlt ?? alt); },
    /** Incoming call: the handset rings, the call is answered, and the call screen opens out of the phone. */
    async ring() {
      setState('ringing');
      status.textContent = 'Incoming call';
      incoming.hidden = false;
      if (!still()) gsap.fromTo(phoneWrap, { yPercent: 16, scale: 0.92 }, { yPercent: 0, scale: 1, duration: 0.5, ease: 'back.out(1.6)' });
      await ctx.play('sfx.ring');
      incoming.classList.add('answered'); // the green button is pressed
      ringLabel.textContent = 'Connecting';
      await ctx.play('sfx.connect');
      api.connect();
      if (!still()) {
        await new Promise((resolve) => {
          ctx.signal.addEventListener('abort', resolve, { once: true });
          gsap.timeline({ onComplete: resolve })
            .to(phoneWrap, { scale: 2.6, duration: 0.55, ease: 'power2.in' })
            .to(incoming, { opacity: 0, duration: 0.3, ease: 'power1.in' }, 0.25)
            .from([...el.children].filter((c) => c !== incoming), { opacity: 0, duration: 0.3, ease: 'power1.out', clearProps: 'opacity' }, 0.3);
        });
      }
      incoming.hidden = true;
    },
    connect() {
      setState('connected');
      status.textContent = '';
      if (startedAt === null) {
        startedAt = ctx.clock.now();
        tick = setInterval(() => {
          const s = Math.floor((ctx.clock.now() - startedAt) / 1000);
          timer.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
        }, 250);
      }
    },
    speaking(on) { el.classList.toggle('speaking', on); },
    /** The call pauses at a gap: the wave stops and it is the learner's turn. */
    hold(on) { el.classList.toggle('on-hold', on); status.textContent = on ? 'Your turn' : ''; },
    async say(clipId, speaker = name) {
      api.speaking(true);
      try { bar.set(speaker, ctx.subtitle(clipId)); return await ctx.play(clipId); } finally { api.speaking(false); }
    },
    end() { clearInterval(tick); el.classList.add('ended'); status.textContent = 'Call ended'; },
  };
  return api;
}
