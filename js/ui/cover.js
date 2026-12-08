// Launch cover (DESIGN.md, "Launch cover"): a black layer that grows from the button that was
// pressed, names the stage, then lifts into the top bar. It is motion only: nothing depends on
// it, and it is skipped in fast mode and when the device asks for reduced motion.
import { h } from '../core/dom.js';

const kicker = h('p', { class: 'cover-kicker' });
const title = h('p', { class: 'cover-title' });
const cover = h('div', { class: 'cover', hidden: true, 'aria-hidden': 'true' }, kicker, title);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let up = false;

export const coverIsUp = () => up;

/** First half: the black circle grows from `from` and the two lines rise in. */
export async function raiseCover(from, kickerText, titleText) {
  if (calm()) return false;
  if (!cover.isConnected) document.body.append(cover);
  const r = from.getBoundingClientRect();
  cover.style.setProperty('--cx', `${r.left + r.width / 2}px`);
  cover.style.setProperty('--cy', `${r.top + r.height / 2}px`);
  kicker.textContent = kickerText;
  title.textContent = titleText;
  cover.className = 'cover grow';
  cover.hidden = false;
  up = true;
  await sleep(970);
  return true;
}

/** Second half: the words leave and the black lifts until only the top bar's height is left. */
export async function liftCover() {
  if (!up) return;
  cover.className = 'cover lift';
  await sleep(1040);
  cover.hidden = true;
  cover.className = 'cover';
  up = false;
}
