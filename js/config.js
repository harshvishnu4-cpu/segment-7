// Stage list and tunable defaults. Nothing here is curriculum copy.

export const STAGES = [
  // 7.1-7.3 and 7.7 have explicit countdowns in the specification.
  { id: '7.1', title: 'Meet Meera', time: '7 ± 2 min', screens: 5, practice: false, limitSec: 9 * 60, thumb: 'story.ananya-waves' },
  { id: '7.2', title: 'Ask Before You Guess', time: '10 ± 2 min', screens: 5, practice: true, limitSec: 11 * 60, thumb: 'scene.chemist' },
  { id: '7.3', title: 'Speak in the Gap', time: '10 ± 2 min', screens: 6, practice: true, limitSec: 11 * 60, thumb: 'scene.clinic-receptionist' },
  // 7.4-7.6: the source gives approximate durations only, so these are configurable defaults.
  { id: '7.4', title: 'Words Around the Word', time: '8 ± 2 min', screens: 7, practice: true, limitSec: 9 * 60, thumb: 'scene.bank-queue' },
  { id: '7.5', title: 'Say It Another Way', time: '8 ± 2 min', screens: 4, practice: true, limitSec: 8 * 60, thumb: 'face.delivery-happy' },
  { id: '7.6', title: 'Join Your Ideas: and, but, because', time: '8 ± 2 min', screens: 6, practice: true, limitSec: 9 * 60, thumb: 'teach.joining-words' },
  { id: '7.7', title: 'Write It Joined', time: '10 ± 2 min', screens: 5, practice: true, limitSec: 10 * 60, thumb: 'scene.room12-end' },
];

export const CONFIG = {
  // Timer a restarted scope gets after a lapse, where the source does not give one.
  lapseRestartSec: 180,
  // Mic windows (seconds)
  micRingSec: 5,
  micGraceSec: 3,
  micLongSec: 15, // 7.5 and 7.6: "up to 15 seconds"
  // Language for on-device speech recognition (tried in order).
  speechLangs: ['en-IN', 'en-US'],
};

/**
 * Development switches read from the page URL (documented in README):
 *   ?fast=1          skip audio playback and waits (used by the automated browser tests)
 *   ?limit=20        override the stage countdown, in seconds
 *   ?speech=typed    force the local typed rehearsal fallback
 *   ?speech=record   force "record + type" (microphone without on-device recognition)
 *   ?speech=local    do not use the speech check even when the server has a key
 */
export function devFlags(search = (typeof location !== 'undefined' ? location.search : '')) {
  const p = new URLSearchParams(search);
  return {
    fast: p.get('fast') === '1',
    limit: p.has('limit') ? Math.max(1, Number(p.get('limit')) || 0) : null,
    speech: p.get('speech'),
  };
}
