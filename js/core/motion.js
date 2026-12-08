// GSAP (stored locally in js/vendor) drives the narrator's context screen. Motion is optional:
// with ?fast=1, with reduced motion, or if the library did not load, states change at once.
export const gsap = (typeof window !== 'undefined' && window.gsap) || null;

export function motionOff(flags) {
  return !gsap || !!flags?.fast || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
