// Asset manifest access. Every picture and audio clip is resolved through assets/manifest.json,
// which maps semantic IDs to verified local files. Nothing is loaded from Google Drive at runtime.
import { h } from './dom.js';

let manifest = { images: {}, audio: {}, missing: {} };

export async function loadManifest(url = 'assets/manifest.json') {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load ${url} (${res.status})`);
  manifest = await res.json();
  return manifest;
}
export const getManifest = () => manifest;
export const imagePath = (id) => manifest.images?.[id]?.path || null;
/** CSS url() for a picture, as an absolute address (a relative one would resolve against the stylesheet's folder). */
export const cssUrl = (id) => `url("${new URL(imagePath(id), document.baseURI).href}")`;
export const audioEntry = (id) => manifest.audio?.[id] || null;

/**
 * <img> for a semantic ID. If the artwork is missing, a clearly marked development placeholder
 * is returned instead, so the screen stays usable and the gap stays visible.
 */
export function img(id, alt, cls = '') {
  const path = imagePath(id);
  if (!path) return placeholder(manifest.missing?.[id]?.label || id, cls);
  return h('img', { src: path, alt: alt ?? manifest.images[id].alt ?? '', class: cls, draggable: 'false', decoding: 'async' });
}

export function placeholder(label, cls = '') {
  return h('div', { class: `placeholder ${cls}`, role: 'img', 'aria-label': `Development placeholder: ${label}` },
    h('span', { class: 'placeholder-tag' }, 'Development placeholder'),
    h('span', { class: 'placeholder-label' }, label));
}
