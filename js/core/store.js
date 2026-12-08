// Local-only progress. No scores, no grades, nothing leaves the device.
const KEY = 'segment7.progress.v1';
const REPLIES = 'segment7.replies.v1';

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
}
function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode: progress is simply not kept */ }
}

export const store = {
  stage(id) { return read(KEY)[id] || { screen: 0, done: false, started: false }; },
  setScreen(id, screen) {
    const all = read(KEY);
    all[id] = { ...(all[id] || { done: false }), screen, started: true };
    write(KEY, all);
  },
  markDone(id) {
    const all = read(KEY);
    all[id] = { ...(all[id] || {}), done: true, screen: 0, started: true };
    write(KEY, all);
  },
  // 7.7: typed replies are kept on the device only, and survive a timer lapse or a reload.
  replies() { return read(REPLIES); },
  saveReply(id, data) { const all = read(REPLIES); all[id] = data; write(REPLIES, all); },
  clearReplies() { try { localStorage.removeItem(REPLIES); } catch { /* ignore */ } },
  /** Local reset: progress, typed replies and any recordings held in memory (caller drops those). */
  reset() {
    try { localStorage.removeItem(KEY); localStorage.removeItem(REPLIES); } catch { /* ignore */ }
  },
};
