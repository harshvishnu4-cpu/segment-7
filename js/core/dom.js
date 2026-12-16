// Tiny DOM helpers.
import { abortError } from './clock.js';

/** h('button', { class: 'btn', onclick: fn, 'aria-label': 'Pause' }, 'text', childEl) */
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v === null || v === undefined) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  append(el, kids);
  return el;
}
export function append(el, kids) {
  for (const kid of kids.flat(Infinity)) {
    if (kid === null || kid === undefined || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
export const clear = (el) => { el.replaceChildren(); return el; };

/** Promise for the next event of a type; rejects with AbortError if the signal aborts. */
export function once(el, type, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const on = (e) => { signal?.removeEventListener('abort', off); resolve(e); };
    const off = () => { el.removeEventListener(type, on); reject(abortError()); };
    el.addEventListener(type, on, { once: true });
    signal?.addEventListener('abort', off, { once: true });
  });
}

/** Resolves with the key of whichever button is clicked first: firstClick({retry: btnA, next: btnB}, signal) */
export function firstClick(buttons, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const ac = new AbortController();
    const done = (key) => { ac.abort(); signal?.removeEventListener('abort', stop); resolve(key); };
    const stop = () => { ac.abort(); reject(abortError()); };
    for (const [key, btn] of Object.entries(buttons)) {
      if (btn) btn.addEventListener('click', () => { if (!btn.disabled) done(key); }, { signal: ac.signal });
    }
    signal?.addEventListener('abort', stop, { once: true });
  });
}

export const button = (label, cls = 'btn', attrs = {}) => h('button', { type: 'button', class: cls, ...attrs }, label);

/** Inline UI icons (interface glyphs only; never a replacement for supplied illustrations). */
const ICONS = {
  chat: '<path d="M5 4h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H10.5L5.8 20.6c-.7.5-1.6 0-1.6-.8V17A3 3 0 0 1 2 14V7a3 3 0 0 1 3-3Z"/>',
  retry: '<path d="M18.2 8.2A7.2 7.2 0 1 0 19.2 12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M19.9 3.6v5.6h-5.6Z"/>',
  bulb: '<path d="M9 18.5h6M10 21h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2v.5h5v-.5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3Z"/>',
  info: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.4"/><circle cx="12" cy="7.9" r="1.4"/><path d="M12 11.3v5.3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  book: '<path d="M6.5 3.5h11.2v14.2H6.9a2.1 2.1 0 0 0 0 4.2h10.8M6.5 3.5a2 2 0 0 0-2 2v14M9.5 8h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/>',
  mic: '<path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.5 3.5 0 0 0 12 15Z"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  speaker: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z"/><path d="M15 9a4 4 0 0 1 0 6M17.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  pause: '<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>',
  play: '<path d="M8 5.5v13l11-6.5-11-6.5Z"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
  cross: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>',
  tickBubble: '<path d="M4 5.5h16a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-8l-4.5 3.5V17.5H4A1.5 1.5 0 0 1 2.5 16V7A1.5 1.5 0 0 1 4 5.5Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="m8 11.5 2.8 2.8L16 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>',
  question: '<path d="M8.5 9a3.5 3.5 0 1 1 5.3 3c-1.1.7-1.8 1.4-1.8 2.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="18.6" r="1.6"/>',
  ear: '<path d="M7 10a5 5 0 0 1 10 0c0 3-2.5 3.6-2.5 6a3 3 0 0 1-5.6 1.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M10 10.5a2 2 0 0 1 4 0c0 1.2-1.2 1.6-1.6 2.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  person: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0Z"/>',
  phone: '<path d="M6.6 3.5 9 3l1.8 4.3-1.9 1.4a11 11 0 0 0 6.4 6.4l1.4-1.9L21 15l-.5 2.4a2.5 2.5 0 0 1-2.7 2A15.5 15.5 0 0 1 4.6 6.2a2.5 2.5 0 0 1 2-2.7Z"/>',
  micOff: '<path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.5 3.5 0 0 0 12 15Z"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
  send: '<path d="M3.5 20.5 21 12 3.5 3.5l2.8 7.2L14 12l-7.7 1.3-2.8 7.2Z"/>',
  fsIn: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  fsOut: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
  soundOff: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4Z"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  back: '<path d="M14.5 5.5 8 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
  tortoise: '<path d="M5 15a7 7 0 0 1 14 0Z"/><circle cx="20.5" cy="13" r="2"/><path d="M7 15v2.5M16.5 15v2.5M3 15h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
};
export function icon(name, cls = 'icon') {
  const span = h('span', { class: cls, 'aria-hidden': 'true' });
  span.innerHTML = `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor">${ICONS[name] || ''}</svg>`;
  return span;
}
