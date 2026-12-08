// A monotonic clock that can be paused. Every timer, wait and countdown in the module reads
// this clock, so "Paused" freezes all of them at once and "Resume" restores the same state.

const monotonic = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export class Clock {
  constructor(source = monotonic) {
    this.source = source;
    this.pausedAt = null;
    this.offset = 0;
    this.listeners = new Set();
  }
  now() { return (this.pausedAt ?? this.source()) - this.offset; }
  get paused() { return this.pausedAt !== null; }
  pause() {
    if (this.paused) return;
    this.pausedAt = this.source();
    this.listeners.forEach((fn) => fn(true));
  }
  resume() {
    if (!this.paused) return;
    this.offset += this.source() - this.pausedAt;
    this.pausedAt = null;
    this.listeners.forEach((fn) => fn(false));
  }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }

  /** Resolves after `ms` of un-paused time. Rejects with AbortError when the signal aborts. */
  wait(ms, signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());
      const end = this.now() + ms;
      const id = setInterval(() => {
        if (signal?.aborted) { clearInterval(id); reject(abortError()); } else if (this.now() >= end) { clearInterval(id); resolve(); }
      }, 40);
      signal?.addEventListener('abort', () => { clearInterval(id); reject(abortError()); }, { once: true });
    });
  }
  /** Resolves as soon as the clock is running (immediately when it is not paused). */
  whenRunning(signal) {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(abortError());
      if (!this.paused) return resolve();
      const off = this.onChange((paused) => { if (!paused) { off(); resolve(); } });
      signal?.addEventListener('abort', () => { off(); reject(abortError()); }, { once: true });
    });
  }
}

export function abortError() {
  const e = new Error('Aborted');
  e.name = 'AbortError';
  return e;
}
export const isAbort = (e) => e && e.name === 'AbortError';

export class Countdown {
  constructor(clock, seconds, { onTick, onExpire } = {}) {
    this.clock = clock; this.onTick = onTick; this.onExpire = onExpire;
    this.limitMs = seconds * 1000; this.startedAt = null; this.expired = false; this.timer = null;
  }
  start() {
    this.startedAt = this.clock.now(); this.expired = false;
    if (!this.timer) {
      this.timer = setInterval(() => this.poll(), 200);
      this.timer.unref?.(); // Node (unit tests): do not keep the process alive
    }
    this.poll();
  }
  restart(seconds) { if (seconds) this.limitMs = seconds * 1000; this.start(); }
  stop() { if (this.timer) clearInterval(this.timer); this.timer = null; this.startedAt = null; }
  remainingMs() {
    if (this.startedAt === null) return this.limitMs;
    return Math.max(0, this.limitMs - (this.clock.now() - this.startedAt));
  }
  poll() {
    if (this.startedAt === null) return;
    const left = this.remainingMs();
    this.onTick?.(left);
    if (left <= 0 && !this.expired) { this.expired = true; this.onExpire?.(); }
  }
}
