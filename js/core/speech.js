// Recording + speech-to-text adapter.
//
// By default everything stays on the device. The one exception is the optional speech check:
// when the local server has been given a speech-service key (see tools/serve.mjs and README), a
// finished recording is sent to that server, which passes it to Azure Speech and returns the
// words that were heard. The learner is told so next to the mic. Typed replies are never sent.
//
// Rules implemented here:
//  - Recording uses MediaRecorder; the audio lives in memory only (a Blob) for local replay.
//  - Speech recognition is used ONLY when the browser reports a verified on-device engine
//    (SpeechRecognition.available({ processLocally: true }) === 'available') and the
//    recogniser is started with processLocally = true. The ordinary Web Speech recogniser is
//    never used as a fallback, because it can send audio to a server.
//  - If on-device recognition is unavailable, the learner gets a clearly labelled local typed
//    rehearsal instead. It is not presented as speech recognition.
//  - Microphone tracks are stopped as soon as a capture ends, on pause and on navigation.
//  - Without the speech check this module sends nothing. With it, only POST api/speech-check
//    (the recording, as WAV) on this app's own server. The key is never in the browser.
import { CONFIG } from '../config.js';
import { toWav16k } from './wav.js';

const SR = () => globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition || null;
const SILENCE_RMS = 0.012;

export class Speech {
  constructor(clock, flags = {}) {
    this.clock = clock;
    this.flags = flags;
    this.caps = { mic: 'unknown', stt: 'unavailable', lang: null, cloud: false };
    this.active = null; // current capture, if any
    clock.onChange((paused) => { if (paused) this.active?.finish('aborted'); });
  }

  /** Feature-detects the microphone and on-device recognition separately. */
  async detect() {
    const md = globalThis.navigator?.mediaDevices;
    if (!md?.getUserMedia || typeof MediaRecorder === 'undefined' || !globalThis.isSecureContext) {
      this.caps.mic = 'unsupported';
    } else {
      try {
        const p = await navigator.permissions?.query({ name: 'microphone' });
        if (p?.state === 'denied') this.caps.mic = 'denied';
        else if (p?.state === 'granted') this.caps.mic = 'granted';
      } catch { /* permission query not supported: stay 'unknown' until first use */ }
    }
    this.caps.stt = 'unavailable';
    const Rec = SR();
    if (Rec && typeof Rec.available === 'function' && 'processLocally' in Rec.prototype) {
      for (const lang of CONFIG.speechLangs) {
        try {
          const state = await Rec.available({ langs: [lang], processLocally: true });
          if (state === 'available') { this.caps.stt = 'available'; this.caps.lang = lang; break; }
          if ((state === 'downloadable' || state === 'downloading') && this.caps.stt === 'unavailable') {
            this.caps.stt = 'downloadable'; this.caps.lang = lang;
          }
        } catch { /* treat as unavailable */ }
      }
    }
    // Has the local server been given a speech-service key? (A request to this app's own server.)
    this.caps.cloud = false;
    try {
      const r = await fetch('api/speech-status', { cache: 'no-store' });
      this.caps.cloud = r.ok && (await r.json()).cloud === true;
    } catch { /* static hosting or offline: no speech check */ }
    return this.caps;
  }

  /** Asks the browser to install its on-device language pack (a download; no audio is sent). */
  async installLocalPack() {
    const Rec = SR();
    if (!Rec?.install || !this.caps.lang) return false;
    try {
      const ok = await Rec.install({ langs: [this.caps.lang], processLocally: true });
      await this.detect();
      return ok && this.caps.stt === 'available';
    } catch { return false; }
  }

  /**
   * 'cloud'  microphone + the speech check: the recording is sent to be written down and checked
   * 'stt'    microphone + on-device recognition
   * 'record' microphone only: voice is recorded for replay, the learner types what was said
   * 'typed'  no microphone: local typed rehearsal
   */
  mode() {
    if (this.flags.speech === 'typed') return 'typed';
    if (this.caps.mic === 'unsupported' || this.caps.mic === 'denied') return 'typed';
    if (this.flags.speech === 'record') return 'record';
    if (this.caps.cloud && this.flags.speech !== 'local') return 'cloud';
    return this.caps.stt === 'available' ? 'stt' : 'record';
  }

  /**
   * Sends one finished recording to the speech check.
   * Resolves { status: 'heard', text, words } | { status: 'silent' } | { status: 'aborted' } | { status: 'error' }.
   */
  async check(blob, signal) {
    const stop = new AbortController();
    const onAbort = () => stop.abort();
    signal?.addEventListener('abort', onAbort, { once: true });
    const timer = setTimeout(() => stop.abort(), 25000);
    try {
      const wav = await toWav16k(blob);
      if (signal?.aborted) return { status: 'aborted' };
      const r = await fetch('api/speech-check', { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: wav, signal: stop.signal, cache: 'no-store' });
      if (!r.ok) return { status: 'error' };
      const out = await r.json();
      return out.status === 'heard' && out.text ? { status: 'heard', text: out.text, words: out.words || [] } : out.status === 'silent' ? { status: 'silent' } : { status: 'error' };
    } catch {
      return { status: signal?.aborted ? 'aborted' : 'error' };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  /** Ends the open capture early (the learner tapped the mic again). */
  finishEarly() { this.active?.finish('done'); }
  /** Stops the microphone immediately (pause, navigation). */
  release() { this.active?.finish('aborted'); }

  /**
   * Opens the microphone for up to maxMs of un-paused time.
   * Resolves { status: 'heard'|'silent'|'aborted'|'denied'|'error', transcript, blob, needsTyping, needsCheck }.
   */
  async capture({ maxMs, signal, onInterim, onProgress } = {}) {
    if (this.active) this.active.finish('aborted');
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      this.caps.mic = err?.name === 'NotAllowedError' || err?.name === 'SecurityError' ? 'denied' : 'unsupported';
      return { status: 'denied' };
    }
    this.caps.mic = 'granted';
    if (signal?.aborted || this.clock.paused) { stream.getTracks().forEach((t) => t.stop()); return { status: 'aborted' }; }

    const mode = this.mode();
    const useStt = mode === 'stt';
    return new Promise((resolve) => {
      const chunks = [];
      let transcript = '', interim = '', peak = 0, settled = false, lastSpeechAt = null, recog = null, ac = null, raf = 0;
      const startedAt = this.clock.now();
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };

      // Input level: used to tell "nothing heard" from speech when there is no transcript.
      try {
        ac = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
        const analyser = ac.createAnalyser();
        analyser.fftSize = 1024;
        ac.createMediaStreamSource(stream).connect(analyser);
        const buf = new Float32Array(analyser.fftSize);
        const tick = () => {
          if (settled) return;
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (const v of buf) sum += v * v;
          const rms = Math.sqrt(sum / buf.length);
          if (rms > peak) peak = rms;
          const elapsed = this.clock.now() - startedAt;
          onProgress?.(elapsed, rms);
          if (elapsed >= maxMs) return finish('done');
          // on-device recognition: stop soon after the learner stops speaking
          if (useStt && transcript && lastSpeechAt !== null && this.clock.now() - lastSpeechAt > 1400) return finish('done');
          raf = setTimeout(tick, 60);
        };
        raf = setTimeout(tick, 60);
      } catch { /* no level meter: the max-time guard below still ends the capture */ }
      const guard = setInterval(() => { if (this.clock.now() - startedAt >= maxMs) finish('done'); }, 100);

      if (useStt) {
        try {
          const Rec = SR();
          recog = new Rec();
          recog.lang = this.caps.lang;
          recog.processLocally = true; // on-device only; never the cloud recogniser
          recog.interimResults = true;
          recog.continuous = true;
          recog.onresult = (e) => {
            let fin = '';
            interim = '';
            for (const r of e.results) { if (r.isFinal) fin += r[0].transcript + ' '; else interim += r[0].transcript; }
            transcript = fin.trim();
            lastSpeechAt = this.clock.now();
            onInterim?.((transcript + ' ' + interim).trim());
          };
          recog.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'language-not-supported') finish('stt-error'); };
          recog.start();
        } catch { recog = null; }
      }

      const finish = (why) => {
        if (settled) return;
        settled = true;
        clearTimeout(raf); clearInterval(guard);
        signal?.removeEventListener('abort', onAbort);
        if (this.active === handle) this.active = null;
        try { recog?.stop(); } catch { /* already stopped */ }
        const done = () => {
          stream.getTracks().forEach((t) => t.stop()); // release the microphone
          ac?.close?.().catch(() => {});
          if (why === 'aborted') return resolve({ status: 'aborted' });
          const blob = chunks.length ? new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }) : null;
          const said = (transcript || interim).trim();
          if (useStt && recog && why !== 'stt-error') {
            return resolve(said ? { status: 'heard', transcript: said, blob } : { status: 'silent', blob: null });
          }
          // Recording only: the learner types what was said.
          if (peak < SILENCE_RMS) return resolve({ status: 'silent', blob: null });
          // Speech check: the caller sends the recording with check(). Otherwise the learner types what was said.
          resolve(mode === 'cloud' && blob ? { status: 'heard', transcript: '', blob, needsCheck: true } : { status: 'heard', transcript: '', blob, needsTyping: true });
        };
        if (recorder.state !== 'inactive') {
          recorder.onstop = () => setTimeout(done, useStt && recog ? 250 : 0); // let a final result arrive
          recorder.stop();
        } else done();
      };
      const onAbort = () => finish('aborted');
      const handle = { finish };
      this.active = handle;
      signal?.addEventListener('abort', onAbort, { once: true });
      recorder.start();
    });
  }
}
