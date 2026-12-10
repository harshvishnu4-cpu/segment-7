// The speaking panel used by 7.1, 7.2, 7.3, 7.5 and 7.6.
// One instruction, the mic with its ring, then: You said · checks · Hear yourself ·
// Good ways to say it · Try again (once) · Continue. Driven by the speakStep state machine.
import { h, append, button, icon, firstClick, once } from '../core/dom.js';
import { newSpeak, speakStep, canRetry } from '../core/machines.js';
import { allOk } from '../core/checks.js';
import { deliveryLines } from '../core/delivery.js';
import { CONFIG } from '../config.js';
import { checkList, checkBoxes, feedback, panelShown, placeTop } from './common.js';
import { gsap, motionOff } from '../core/motion.js';

const NOTE = {
  typed: 'Local typed rehearsal. On-device speech recognition is not available in this browser, so type what you would say. Nothing leaves this device.',
  typedChosen: 'Typed reply. Type what you would say. Nothing leaves this device.',
  record: 'Your voice is recorded on this device for replay. On-device speech recognition is not available in this browser, so type what you said after you speak.',
  cloud: 'Your voice is sent to a speech service (Microsoft Azure) so that your words can be checked. This app keeps the recording on this device only, for replay.',
  cloudFailed: 'The speech service did not answer, so your voice could not be checked this time. Type what you said.',
  denied: 'The microphone is blocked or not available. Type what you would say (local typed rehearsal). Nothing leaves this device.',
};

/**
 * Runs one speaking turn inside `host` and resolves when the learner moves on.
 * cfg: instruction, maxSec, ringSec, autoOpen, check(text) -> lines, models[], modelTexts[],
 *      orClip, orText, labels{hear,good,retry,next}, allOkText, underModel, silent1, silent2,
 *      summary({lines, ok, attempt, canRetry}) -> string[], skip (bool), offerTyping (bool),
 *      deferFeedback (bool: no feedback now, 7.1 Run 2), retries (default 1),
 *      micOnPicture (true: the mic stands in the centre of the picture beside the panel, on a dimmed
 *      layer · 'below': centred under a diagram or cards on that side, which stay readable),
 *      panelLater (bool, with 'below': the panel `host` stays away until there is typing or feedback),
 *      checklist (bool: the checks as ticked boxes with one tip, see checkBoxes)
 * Returns { outcome: 'spoken'|'silent'|'skipped', text, blob, lines, delivery }.
 * `delivery`: with the speech check on, up to two more lines about how it was said (clear, polite).
 * They are shown under the checks but are not part of `lines`, so they never change what a stage does next.
 */
export async function speakingTurn(ctx, host, cfg) {
  const { speech, media, clock, signal } = ctx;
  const L = { hear: '▶ Hear yourself', good: '▶ Good ways to say it', retry: 'Try again', next: 'Continue', ...(cfg.labels || {}) };
  const maxMs = (cfg.maxSec ?? CONFIG.micRingSec + CONFIG.micGraceSec) * 1000;
  const ringMs = (cfg.ringSec ?? CONFIG.micRingSec) * 1000;

  let state = newSpeak({ retries: cfg.retries ?? 1 });
  let last = { text: '', blob: null, lines: [], delivery: [] };
  let typedChosen = false;
  let autoOpen = !!cfg.autoOpen;

  // ----- static structure -----
  const ring = h('span', { class: 'mic-ring', 'aria-hidden': 'true' });
  ring.innerHTML = '<svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="45"/><circle class="fill" cx="50" cy="50" r="45" pathLength="100"/></svg>';
  const micBtn = h('button', { type: 'button', class: 'mic', 'aria-label': 'Tap the mic and speak' }, ring, icon('mic', 'mic-icon'));
  const doneBtn = button('Done', 'btn ghost mic-done', { hidden: true }); // shown beside the mic while it listens
  const micRow = h('div', { class: 'mic-row' }, micBtn, doneBtn);
  const count = h('span', { class: 'mic-count', 'aria-hidden': 'true' }); // seconds left (not read out each second)
  const status = h('p', { class: 'mic-status', 'aria-live': 'polite' });
  const note = h('p', { class: 'mode-note' });
  const live = h('p', { class: 'live-words', 'aria-live': 'off' });
  const typeBox = h('textarea', { class: 'typed-input', rows: '2', 'aria-label': 'Type what you would say', autocomplete: 'off', spellcheck: 'false' });
  const typeDone = button('Done', 'btn primary small');
  const typeForm = h('div', { class: 'typed', hidden: true }, typeBox, typeDone);
  const typeToggle = button('Type instead', 'btn link');
  const skipBtn = cfg.skip ? button('Skip', 'btn link skip') : null;
  // With `micOnPicture` the mic is not in the panel: it stands in the centre of the picture (or
  // the call screen) beside it, on a dimmed layer, for as long as it is the learner's turn to speak.
  const picture = cfg.micOnPicture ? host.closest('.split')?.querySelector(':scope > .pane-visual') : null;
  const inline = cfg.micOnPicture === 'below'; // under a diagram that must stay readable, not over it
  // `panelLater`: the task has the whole frame while the learner speaks; the panel slides in only
  // when there is something in it to read or do (typing, feedback).
  const later = !!(cfg.panelLater && picture && inline);
  const minor = h('div', { class: 'row minor' }, cfg.offerTyping ? typeToggle : null, skipBtn);
  const micStage = picture ? h('div', { class: `mic-stage ${inline ? 'inline' : 'over'}${later ? ' solo' : ''}`, hidden: true }, micRow) : null;
  const micZone = h('div', { class: `mic-zone${micStage ? ' mic-away' : ''}` }, micStage ? null : micRow, status, live, note, typeForm, minor);
  if (micStage) {
    picture.querySelector(':scope > .mic-stage')?.remove(); // one left in place by an earlier turn
    picture.append(micStage);
    signal.addEventListener('abort', () => micStage.remove(), { once: true });
  }
  /** Mic in use: it is on the picture. Otherwise (typing, feedback) the status line is in the panel. */
  function micOnStage(on) {
    if (!micStage) return;
    const was = !micStage.hidden;
    if (on) micStage.append(status, live, ...(later ? [minor, note] : []));
    else { micZone.prepend(status, live); if (later) { micZone.insertBefore(note, typeForm); micZone.append(minor); } }
    micStage.hidden = !on;
    if (later) panelShown(ctx, host, !on);
    if (on && !was && !inline && !motionOff(ctx.flags)) gsap.fromTo(micStage, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'power1.out', clearProps: 'opacity' });
  }
  const result = h('div', { class: 'heard', hidden: true });
  const root = h('div', { class: 'speak' }, micZone, result);
  host.append(root);
  if (cfg.instruction) { // in the instruction panel on top of the screen, where there is one
    const instruction = h('p', { class: 'instruction' }, cfg.instruction);
    if (!placeTop(root, instruction)) root.prepend(instruction);
  }

  const inputMode = () => (typedChosen ? 'typed' : speech.mode());
  const setRing = (fraction) => ring.style.setProperty('--p', String(Math.max(0, Math.min(1, fraction)) * 100));

  function showReady(message = '') {
    const mode = inputMode();
    result.hidden = true;
    micZone.hidden = false;
    micBtn.hidden = mode === 'typed';
    micBtn.classList.remove('listening', 'grace');
    micBtn.disabled = false;
    setRing(0);
    live.textContent = '';
    micOnStage(mode !== 'typed');
    typeForm.hidden = mode !== 'typed';
    typeBox.value = '';
    typeBox.placeholder = 'Type here';
    note.textContent = mode === 'typed' ? (typedChosen ? NOTE.typedChosen : speech.caps.mic === 'denied' || speech.caps.mic === 'unsupported' ? NOTE.denied : NOTE.typed) : mode === 'record' ? NOTE.record : mode === 'cloud' ? NOTE.cloud : '';
    note.hidden = !note.textContent;
    typeToggle.textContent = typedChosen ? 'Use the mic' : 'Type instead';
    typeToggle.hidden = !cfg.offerTyping || (speech.mode() === 'typed' && !typedChosen);
    status.textContent = message || (mode === 'typed' ? '' : 'Tap the mic and speak.');
    if (mode === 'typed') typeBox.focus({ preventScroll: true });
    arrive(mode === 'typed' ? typeForm : micBtn, [status, note].filter((el) => el.textContent && !el.hidden));
  }

  /** The mic (or the typing box) grows into place, then its lines rise in: it does not just appear. */
  function arrive(main, lines) {
    if (motionOff(ctx.flags)) return;
    gsap.fromTo(main, { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.5, ease: 'back.out(1.8)', clearProps: 'transform,opacity', overwrite: true });
    if (lines.length) gsap.fromTo(lines, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.35, delay: 0.18, stagger: 0.07, ease: 'power2.out', clearProps: 'transform,opacity', overwrite: true });
  }

  /** Waits for the learner to start: mic tap, typed Done, mode toggle or Skip. */
  async function readyAction() {
    for (;;) {
      const mode = inputMode();
      if (mode !== 'typed' && autoOpen && speech.caps.mic === 'granted') {
        // The mic opens by itself, after a short 'Get ready' beat so that the learner sees it arrive first.
        autoOpen = false;
        status.textContent = 'Get ready';
        micBtn.disabled = true;
        try { await ctx.wait(700); } finally { micBtn.disabled = false; }
        return { kind: 'mic' };
      }
      autoOpen = false;
      const key = await firstClick({ mic: micBtn, done: typeDone, toggle: typeToggle, skip: skipBtn }, signal);
      if (key === 'toggle') { typedChosen = !typedChosen; showReady(); continue; }
      if (key === 'skip') return { kind: 'skip' };
      if (key === 'done') return { kind: 'typed', text: typeBox.value.trim() };
      return { kind: 'mic' };
    }
  }

  async function listen() {
    micBtn.classList.add('listening');
    micBtn.setAttribute('aria-label', 'Listening. Tap to finish.');
    count.textContent = '';
    status.replaceChildren('Listening', count);
    typeToggle.hidden = true;
    const early = () => speech.finishEarly();
    micBtn.addEventListener('click', early);
    doneBtn.addEventListener('click', early);
    doneBtn.hidden = false;
    const res = await speech.capture({
      maxMs, signal,
      onInterim: (t) => { live.textContent = t; },
      onProgress: (elapsed) => {
        setRing(elapsed / ringMs);
        const grace = elapsed >= ringMs && ringMs < maxMs;
        if (grace) micBtn.classList.add('grace');
        const left = Math.max(1, Math.ceil(((grace ? maxMs : ringMs) - elapsed) / 1000));
        const label = `${grace ? 'A little more time' : 'Listening'}`;
        if (status.firstChild?.nodeValue !== label) status.replaceChildren(label, count);
        count.textContent = `\u00a0·\u00a0${left}`;
      },
    });
    micBtn.removeEventListener('click', early);
    doneBtn.removeEventListener('click', early);
    doneBtn.hidden = true;
    micBtn.classList.remove('listening', 'grace');
    micBtn.setAttribute('aria-label', 'Tap the mic and speak');
    return res.needsCheck ? checked(res) : res;
  }

  /** Speech check: the recording goes to the speech service, and comes back as words. */
  async function checked(res) {
    micBtn.disabled = true;
    micBtn.classList.add('checking');
    status.textContent = 'Checking what you said…';
    const heard = await speech.check(res.blob, signal);
    micBtn.classList.remove('checking');
    micBtn.disabled = false;
    if (heard.status === 'aborted') return { status: 'aborted' };
    if (heard.status === 'silent') return { status: 'silent', blob: null };
    if (heard.status === 'heard') return { status: 'heard', transcript: heard.text, blob: res.blob, heard };
    note.textContent = NOTE.cloudFailed; // no answer from the service: the learner types what was said, as without it
    note.hidden = false;
    return { status: 'heard', transcript: '', blob: res.blob, needsTyping: true };
  }

  /** Microphone without on-device recognition: the learner types what was said. */
  async function typeWhatYouSaid() {
    micBtn.hidden = true;
    micOnStage(false);
    typeForm.hidden = false;
    typeBox.value = '';
    typeBox.placeholder = 'Type what you said';
    status.textContent = 'Now type what you said, so that it can be checked.';
    typeBox.focus({ preventScroll: true });
    await once(typeDone, 'click', signal);
    return typeBox.value.trim();
  }

  async function playModels() {
    for (let i = 0; i < cfg.models.length; i++) {
      if (i > 0 && cfg.orClip) await ctx.play(cfg.orClip);
      await ctx.play(cfg.models[i]);
    }
  }
  function modelBlock() {
    return h('div', { class: 'models' },
      cfg.modelTexts.map((t, i) => h('p', { class: 'model-line' }, i > 0 ? h('span', { class: 'or' }, (cfg.orText || 'Or you can say:') + ' ') : null, h('span', { class: 'quote' }, `“${t}”`))),
      cfg.underModel ? h('p', { class: 'under-model' }, cfg.underModel) : null);
  }

  function showFeedback() {
    micOnStage(false);
    micZone.hidden = true;
    result.hidden = false;
    result.replaceChildren();
    const ok = allOk(last.lines);
    const hearBtn = button(L.hear, 'btn ghost');
    const goodBtn = button(L.good, 'btn ghost');
    const retryBtn = canRetry(state) ? button(L.retry, 'btn') : null;
    const nextBtn = button(L.next, 'btn primary');
    hearBtn.disabled = !last.blob;
    if (!last.blob) hearBtn.title = 'There is no recording, because this reply was typed.';
    const models = modelBlock();
    models.hidden = true;
    const extra = cfg.summary ? cfg.summary({ lines: last.lines, ok, attempt: state.attempts, canRetry: canRetry(state) }) : (ok && last.delivery.every((l) => l.ok) && cfg.allOkText ? [cfg.allOkText] : []); // no "well done" line next to a ✗
    append(result, [
      h('p', { class: 'you-said' }, 'You said: ', h('q', {}, last.text)),
      cfg.hearFirst ? h('div', { class: 'row' }, hearBtn) : null,
      cfg.checklist ? [checkBoxes(last.lines), last.delivery.length ? checkList(last.delivery) : null] : checkList([...last.lines, ...last.delivery]),
      extra.map((t) => feedback(t, ok ? 'ok' : 'info')),
      h('div', { class: 'row' }, cfg.hearFirst ? null : hearBtn, goodBtn),
      !last.blob ? h('p', { class: 'mode-note' }, 'This reply was typed, so there is no recording to hear.') : null,
      models,
      h('div', { class: 'row end' }, retryBtn, nextBtn)]);
    // Audio buttons: one sound at a time; a second tap while playing is ignored.
    let busy = false;
    const guarded = (btn, fn) => btn.addEventListener('click', async () => {
      if (busy) return;
      busy = true; hearBtn.classList.toggle('playing', btn === hearBtn); goodBtn.classList.toggle('playing', btn === goodBtn);
      try { await fn(); } catch { /* aborted */ } finally { busy = false; hearBtn.classList.remove('playing'); goodBtn.classList.remove('playing'); }
    });
    guarded(hearBtn, () => media.playBlob(last.blob, { signal }));
    guarded(goodBtn, () => { models.hidden = false; return playModels(); });
    nextBtn.focus({ preventScroll: true });
    if (!motionOff(ctx.flags)) gsap.from([...result.children].filter((el) => !el.hidden), { y: 14, opacity: 0, duration: 0.32, stagger: 0.05, ease: 'power2.out', clearProps: 'transform,opacity' });
    return { retry: retryBtn, next: nextBtn };
  }

  // ----- the turn -----
  showReady();
  for (;;) {
    if (state.phase === 'ready') {
      const action = await readyAction();
      if (action.kind === 'skip') { media.stop(); state = speakStep(state, { type: 'skip' }); break; }
      state = speakStep(state, { type: 'open' });
      let res;
      if (action.kind === 'typed') res = action.text ? { status: 'heard', transcript: action.text, blob: null } : { status: 'silent' };
      else {
        res = await listen();
        if (res.status === 'aborted') { // paused or navigated away while the mic was open
          state = speakStep(state, { type: 'aborted' });
          await clock.whenRunning(signal);
          showReady();
          continue;
        }
        if (res.status === 'denied' || res.status === 'error') { // fall back to typing
          state = speakStep(state, { type: 'aborted' });
          showReady();
          continue;
        }
        if (res.needsTyping) {
          const typed = await typeWhatYouSaid();
          res = typed ? { ...res, transcript: typed } : { status: 'silent' };
        }
      }
      if (res.status === 'silent') {
        state = speakStep(state, { type: 'silent' });
        if (state.phase === 'model') {
          // Second silence: the model plays and the learner moves on.
          micOnStage(false);
          micZone.hidden = true; result.hidden = false;
          result.replaceChildren(feedback(cfg.silent2 || 'That is fine. Listen to two good ways to say it.'), modelBlock());
          await playModels();
          state = speakStep(state, { type: 'continue' });
          break;
        }
        showReady(cfg.silent1 || 'I did not hear you. Tap the mic and try again.');
        continue;
      }
      const lines = cfg.check ? cfg.check(res.transcript) : [];
      last = { text: res.transcript, blob: res.blob || null, lines, delivery: res.heard ? deliveryLines(res.heard, lines) : [] };
      state = speakStep(state, { type: 'heard' });
      if (cfg.deferFeedback) { state = speakStep(state, { type: 'continue' }); break; }
    }
    if (state.phase === 'feedback') {
      const btns = showFeedback();
      const key = await firstClick(btns, signal);
      media.stop();
      if (key === 'retry') { state = speakStep(state, { type: 'retry' }); showReady(); continue; }
      state = speakStep(state, { type: 'continue' });
      break;
    }
  }
  speech.release();
  if (inline) micOnStage(false); else micStage?.remove(); // an inline mic keeps its place, so the diagram above does not jump
  return { outcome: state.outcome, text: last.text, blob: last.blob, lines: last.lines, delivery: last.delivery };
}
