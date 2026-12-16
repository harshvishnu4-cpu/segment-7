// Media controller: one audio channel, serialized playback, pause-aware, error-tolerant.
// - Starting a clip stops the previous one, so two voices never overlap.
// - Pausing the shared clock pauses the audio; resuming continues from the same position.
// - If a file is missing or fails, a local device voice is tried, then a silent timed wait,
//   so a playback error never traps the learner.
import { abortError } from './clock.js';
import { audioEntry } from './assets.js';
import { CLIPS } from '../content/clips.js';

export class Media {
  constructor(clock, flags = {}) {
    this.clock = clock;
    this.flags = flags;
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.current = null; // { finish(reason) }
    this.clipId = null; // semantic ID for audio-clock driven narrator mouth cues
    this.blobUrl = null;
    this.onLocked = null; // async () => void : ask the learner for a tap, then resolve
    this.log = []; // ids played, newest last (used by tests and for debugging)
    this.muted = false; // sound off (the button at the bottom left): the voices play silently, so everything else keeps its timing
    clock.onChange((paused) => {
      if (!this.current) return;
      if (paused) { this.audio.pause(); globalThis.speechSynthesis?.pause?.(); } else if (this.current.kind === 'audio') this.audio.play().catch(() => {}); else globalThis.speechSynthesis?.resume?.();
    });
  }

  /** Sound off or on: the audio element is muted, and the device voice speaks at volume 0. */
  setMuted(on) {
    this.muted = !!on;
    this.audio.muted = this.muted;
  }

  /** Stops whatever is playing. The interrupted play() resolves with 'stopped'. */
  stop() {
    const cur = this.current;
    this.current = null;
    this.clipId = null;
    this.audio.pause();
    globalThis.speechSynthesis?.cancel?.();
    if (this.blobUrl) { URL.revokeObjectURL(this.blobUrl); this.blobUrl = null; }
    cur?.finish('stopped');
  }

  duration(id) { return audioEntry(id)?.duration ?? estimate(CLIPS[id]?.text); }

  /** Plays a clip by semantic ID. Resolves 'ended' | 'stopped' | 'fallback'. */
  async play(id, { signal } = {}) {
    if (signal?.aborted) throw abortError();
    this.stop();
    this.clipId = id;
    this.log.push(id);
    const entry = audioEntry(id);
    const text = CLIPS[id]?.text || '';
    if (this.flags.fast) { await this.clock.wait(25, signal); return 'ended'; }
    if (!entry) return this.speakFallback(text, signal);
    const result = await this.playUrl(entry.path, signal);
    return result === 'error' ? this.speakFallback(text, signal) : result;
  }

  /** Plays a recording made on this device (never uploaded). */
  async playBlob(blob, { signal } = {}) {
    if (signal?.aborted) throw abortError();
    this.stop();
    this.log.push('blob');
    if (this.flags.fast) { await this.clock.wait(25, signal); return 'ended'; }
    const url = URL.createObjectURL(blob);
    this.blobUrl = url; // revoked by the next stop()
    return this.playUrl(url, signal);
  }

  playUrl(url, signal) {
    return new Promise((resolve, reject) => {
      const a = this.audio;
      const cleanup = () => {
        a.removeEventListener('ended', onEnd); a.removeEventListener('error', onErr);
        signal?.removeEventListener('abort', onAbort);
      };
      const me = { kind: 'audio', finish: (reason) => { cleanup(); resolve(reason); } };
      const onEnd = () => { if (this.current === me) this.current = null; me.finish('ended'); };
      const onErr = () => { if (this.current === me) this.current = null; me.finish('error'); };
      const onAbort = () => { if (this.current === me) { this.current = null; a.pause(); } cleanup(); reject(abortError()); };
      this.current = me;
      a.addEventListener('ended', onEnd); a.addEventListener('error', onErr);
      signal?.addEventListener('abort', onAbort, { once: true });
      a.src = url;
      a.currentTime = 0;
      const start = () => a.play().catch(async (err) => {
        if (this.current !== me) return;
        if (err?.name === 'NotAllowedError' && this.onLocked) {
          // Autoplay is locked until the learner taps something.
          await this.onLocked();
          if (this.current === me) start();
        } else if (err?.name !== 'AbortError') onErr();
      });
      if (this.clock.paused) this.clock.whenRunning(signal).then(() => { if (this.current === me) start(); }).catch(() => {});
      else start();
    });
  }

  /** Local device voice (never a network voice). Used only when an audio file cannot play. */
  speakFallback(text, signal) {
    const synth = globalThis.speechSynthesis;
    const voices = (synth?.getVoices?.() || []).filter((v) => v.localService);
    const voice = voices.find((v) => /en[-_]IN/i.test(v.lang)) || voices.find((v) => /^en/i.test(v.lang));
    if (!synth || !voice || !text) return this.clock.wait(estimate(text) * 1000, signal).then(() => 'fallback');
    return new Promise((resolve, reject) => {
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.volume = this.muted ? 0 : 1;
      const me = { kind: 'tts', finish: (reason) => { signal?.removeEventListener('abort', onAbort); resolve(reason); } };
      const onAbort = () => { if (this.current === me) { this.current = null; synth.cancel(); } reject(abortError()); };
      u.onend = u.onerror = () => { if (this.current === me) { this.current = null; me.finish('fallback'); } };
      this.current = me;
      signal?.addEventListener('abort', onAbort, { once: true });
      synth.speak(u);
    });
  }
}

/** Rough speaking time for a line (seconds), used only when no audio can play. */
export function estimate(text = '') {
  return Math.min(20, Math.max(1.2, text.split(/\s+/).length * 0.4));
}
