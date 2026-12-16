// Speech poses are sampled from the audio clock, never an independent animation timer.
export const MOUTH_SHAPES = ['A','B','C','D','E','F','G','H','X'];
export function mouthAt(cues, time, playing) {
  if (!playing || !Array.isArray(cues) || !Number.isFinite(time)) return 'X';
  let lo=0, hi=cues.length-1;
  while(lo<=hi){
    const mid=(lo+hi)>>1, cue=cues[mid];
    if(time<cue.start) hi=mid-1;
    else if(time>=cue.end) lo=mid+1;
    else return MOUTH_SHAPES.includes(cue.value) ? cue.value : 'X';
  }
  return 'X';
}

/** How far each mouth shape is open (0 closed … 1 wide): moves her head a little on open sounds. */
export const OPENNESS = { A: 0, B: 0.25, C: 0.5, D: 1, E: 0.7, F: 0.35, G: 0.2, H: 0.5, X: 0 };

/**
 * For a narrator line with no timing data (the device voice, or a recording added later without
 * rebuilding the cues): a soft talking pattern. Each shape is held 90–150 ms so it reads as speech,
 * and the lips meet now and then. `seed` is a counter that moves on with each change.
 */
const TALK = ['C','B','D','A','E','C','H','B','D','F','C','A','B','E','D','G'];
export function talkPattern(seed) {
  const n = ((seed * 7919) >>> 0) % 997;
  return { shape: TALK[seed % TALK.length], hold: 90 + (n % 61) };
}

/**
 * When each sentence of a line begins, in seconds: its share of the line's letters, moved to the
 * nearest pause in her voice (a rest in the clip's mouth timing) when there is one close by.
 */
export function sentenceStarts(sentences, duration, cues) {
  const total = sentences.reduce((n, t) => n + t.length, 0) || 1;
  const pauses = (cues || []).filter((c) => c.value === 'X' && c.end - c.start >= 0.16 && c.start > 0.3 && c.end < duration - 0.3).map((c) => (c.start + c.end) / 2);
  let letters = 0, previous = 0;
  return sentences.map((t, k) => {
    if (k === 0) { letters += t.length; return 0; }
    const guess = (letters / total) * duration;
    letters += t.length;
    // each pause is used once, and the sentences stay in order
    const near = pauses.filter((p) => p > previous + 0.3).reduce((best, p) => (Math.abs(p - guess) < Math.abs(best - guess) ? p : best), Infinity);
    previous = Math.abs(near - guess) < 1.4 ? near : Math.max(guess, previous + 0.3);
    return previous;
  });
}

const asset = path => new URL(`../../${path}`, import.meta.url).href;
let rigPromise;
/**
 * Her picture with no mouth, the mouth atlas, the blink and the timing data. The atlas and blink
 * paths come from sprites.json (tools/build-narrator-motion.mjs); an older sprites.json without
 * them still works with the large atlas and no blink.
 */
export function loadNarratorRig() {
  if (!rigPromise) rigPromise = (async () => {
    const json = async path => { const r=await fetch(asset(path)); if(!r.ok) throw new Error(`Missing narrator asset: ${path}`); return r.json(); };
    const picture = async path => { const i=new Image(); i.src=asset(path); await i.decode(); return i; };
    const [timings, sprites] = await Promise.all([json('assets/lipsync/narrator.json'), json('assets/lipsync/sprites.json')]);
    const [base, atlas, blink] = await Promise.all([
      picture('assets/img/narrator-rig-base.png'),
      picture(sprites.atlas?.path || 'assets/img/narrator-mouths.png'),
      sprites.blink ? picture(sprites.blink.path).catch(() => null) : null,
    ]);
    return {timings,sprites,base,atlas,blink};
  })().catch(error => { rigPromise=null; throw error; });
  return rigPromise;
}
