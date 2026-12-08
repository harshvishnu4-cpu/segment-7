// Explicit, DOM-free state machines. The UI only renders what these return, so every rule
// (hints, retries, silence, expiry) can be unit-tested without a browser.

// ---------- Hint rule for tap/choice tasks ----------
// first attempt: no hint · first wrong: hint · second wrong: answer revealed, learner moves on.
export const newHint = () => ({ wrong: 0, done: false });
export function hintStep(state, correct) {
  if (state.done) return { state, outcome: 'ignored' };
  if (correct) return { state: { ...state, done: true }, outcome: 'right' };
  if (state.wrong === 0) return { state: { wrong: 1, done: false }, outcome: 'hint' };
  return { state: { wrong: state.wrong + 1, done: true }, outcome: 'reveal' };
}

// ---------- Speaking turn ----------
// phases: ready -> listening -> feedback -> done
// Silence retries are counted separately from the one 'Try again' after feedback.
export const newSpeak = (opts = {}) => ({
  phase: 'ready', silences: 0, attempts: 0, retriesLeft: opts.retries ?? 1, outcome: null, busy: false,
});
export function speakStep(s, ev) {
  switch (ev.type) {
    case 'open':
      return s.phase === 'ready' ? { ...s, phase: 'listening' } : s;
    case 'aborted': // pause or navigation while the mic was open: not an attempt
      return s.phase === 'listening' ? { ...s, phase: 'ready' } : s;
    case 'heard':
      if (s.phase !== 'listening') return s;
      return { ...s, phase: 'feedback', attempts: s.attempts + 1 };
    case 'silent': {
      if (s.phase !== 'listening') return s;
      const silences = s.silences + 1;
      // second silence: the model plays and the learner moves on
      return silences >= 2 ? { ...s, silences, phase: 'model', outcome: 'silent' } : { ...s, silences, phase: 'ready' };
    }
    case 'retry':
      if (s.phase !== 'feedback' || s.retriesLeft < 1) return s;
      return { ...s, phase: 'ready', retriesLeft: s.retriesLeft - 1 };
    case 'continue':
      if (s.phase !== 'feedback' && s.phase !== 'model') return s;
      return { ...s, phase: 'done', outcome: s.outcome || 'spoken' };
    case 'skip':
      if (s.phase === 'done') return s;
      return { ...s, phase: 'done', outcome: 'skipped' };
    default:
      return s;
  }
}
export const canRetry = (s) => s.phase === 'feedback' && s.retriesLeft > 0;

// ---------- 7.6 Task 1: find the joining words ----------
// selected / targets are token indexes. First incomplete check: hint (sentences glow).
// Second incomplete check: the missed words are highlighted for the learner.
export const newFind = () => ({ checks: 0, done: false, found: [] });
export function findStep(state, selected, targets) {
  const sel = new Set(selected);
  const found = targets.filter((t) => sel.has(t));
  const missing = targets.filter((t) => !sel.has(t));
  const extra = [...sel].filter((t) => !targets.includes(t));
  if (!missing.length) return { state: { ...state, done: true, found: [...targets] }, outcome: 'all', found, missing, extra };
  if (state.checks === 0) return { state: { checks: 1, done: false, found }, outcome: 'hint', found, missing, extra };
  return { state: { checks: state.checks + 1, done: true, found: [...targets] }, outcome: 'reveal', found, missing, extra };
}

// ---------- 7.7 typed reply ----------
// first send with a ✗: reasons + glow, learner edits · second send with a ✗: model + reason.
export const newReply = () => ({ sends: 0, done: false });
export function replyStep(state, allChecksOk) {
  if (state.done) return { state, outcome: 'ignored' };
  const sends = state.sends + 1;
  if (allChecksOk) return { state: { sends, done: true }, outcome: 'pass' };
  if (sends === 1) return { state: { sends, done: false }, outcome: 'revise' };
  return { state: { sends, done: true }, outcome: 'model' };
}

// ---------- Countdown ----------
// Pure description of a countdown on a monotonic, pausable clock (see core/clock.js).
export function newCountdown(limitSec, nowMs) {
  return { limitMs: limitSec * 1000, startedAt: nowMs, expired: false };
}
export function countdownRemaining(c, nowMs) {
  return Math.max(0, c.limitMs - (nowMs - c.startedAt));
}
export function countdownTick(c, nowMs) {
  if (c.expired) return { c, justExpired: false };
  const expired = countdownRemaining(c, nowMs) <= 0;
  return { c: expired ? { ...c, expired: true } : c, justExpired: expired };
}
export const formatClock = (ms) => {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
};
