// The narrator's lip sync in a real browser (js/ui/narrator.js), on narrator-preview.html and in a lesson.
//  - the drawn narrator (Safari): her mouth frame is the one the clip's phonetic timing gives at the audio's clock
//  - the talking video (Chrome): it plays while her voice sounds and holds, mouth closed, in a pause and when she stops
// Start the server first (PORT=8717 node tools/serve.mjs), then: node tests/e2e/lipsync.mjs
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mouthAt } from '../../js/core/lipsync.js';
const base = process.env.SEG7_URL || 'http://localhost:8717';
const data = JSON.parse(readFileSync(new URL('../../assets/lipsync/narrator.json', import.meta.url)));
/** Rhubarb's shapes on the drawn narrator's frames (js/ui/narrator.js, SHAPE_FRAME). */
const SHAPE_FRAME = { A: 4, B: 9, C: 5, D: 6, E: 10, F: 7, G: 8, H: 11, X: 0 };
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
const errors = [];
const sample = (p) => p.evaluate(() => {
  const { audio, figure } = window.narratorPreview, v = figure.querySelector('video');
  return { time: audio.currentTime, frame: Number(figure.dataset.frame), mouth: figure.dataset.mouth, speaking: figure.dataset.speaking, playing: v ? !v.paused : null, vt: v ? v.currentTime : null };
});
try {
  // ---------- the drawn narrator ----------
  const p = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  p.on('pageerror', (e) => errors.push(String(e)));
  await p.goto(base + '/narrator-preview.html?narrator=sheet&still=1');
  await p.waitForSelector('.narrator-figure[data-kind="sheet"][data-lipsync="ready"]');
  await p.evaluate(() => window.narratorPreview.audio.play());
  const cues = data.clips['s71.n.intro'].mouthCues;
  const s1 = [];
  for (let i = 0; i < 30; i++) { await p.waitForTimeout(80); s1.push(await sample(p)); }
  assert.ok(new Set(s1.map((s) => s.frame)).size >= 4, 'several mouth shapes while she speaks');
  const fit = s1.filter((s) => [s.time - 0.04, s.time, s.time + 0.04].some((t) => SHAPE_FRAME[mouthAt(cues, t, true)] === s.frame)).length;
  assert.ok(fit >= 27, `the mouth follows the audio clock (${fit} of 30)`);
  await p.evaluate(() => window.narratorPreview.audio.pause()); await p.waitForTimeout(80);
  let s = await sample(p);
  assert.ok(s.speaking === 'false' && s.frame === 0 && s.mouth === 'closed', 'paused: she rests');
  const cue = cues.find((c) => c.value === 'D' && c.end - c.start > 0.1);
  await p.evaluate((t) => { const a = window.narratorPreview.audio; a.currentTime = t; return a.play(); }, cue.start + 0.02);
  await p.waitForTimeout(40);
  assert.equal((await sample(p)).frame, SHAPE_FRAME.D, 'seeking selects the shape at the new time');
  await p.evaluate(() => { window.narratorPreview.media.clipId = 's71.meera.fast'; }); await p.waitForTimeout(50);
  s = await sample(p);
  assert.ok(s.speaking === 'false' && s.frame === 0, 'another speaker’s line: she stays still');
  await p.evaluate(() => { window.narratorPreview.media.clipId = 's71.n.intro'; window.narratorPreview.audio.pause(); });
  await p.screenshot({ path: 'tests/e2e/screenshots/narrator-preview-drawn.png' });
  await p.close();

  // ---------- the talking video ----------
  const v = await b.newPage({ viewport: { width: 1400, height: 1000 } });
  v.on('pageerror', (e) => errors.push(String(e)));
  await v.goto(base + '/narrator-preview.html');
  await v.waitForSelector('.narrator-figure[data-kind="video"][data-lipsync="ready"]');
  // a line with a pause in the middle (s73.a.g2.m1: 1.26–1.61 s)
  await v.selectOption('#clips', 's73.a.g2.m1');
  await v.evaluate(() => window.narratorPreview.audio.play());
  const cues2 = data.clips['s73.a.g2.m1'].mouthCues;
  const s2 = [];
  for (let i = 0; i < 44; i++) { await v.waitForTimeout(50); s2.push(await sample(v)); }
  const voiced = s2.filter((x) => x.time > 0.15 && mouthAt(cues2, x.time, true) !== 'X' && x.speaking === 'true');
  assert.ok(voiced.length > 8 && voiced.filter((x) => x.playing).length >= voiced.length * 0.85, `the video plays while her voice sounds (${voiced.filter((x) => x.playing).length} of ${voiced.length})`);
  const moved = new Set(s2.filter((x) => x.playing).map((x) => x.vt.toFixed(2))).size;
  assert.ok(moved > 6, 'the video moves on while she speaks: ' + moved);
  const quiet = s2.filter((x) => x.time > 1.26 + 0.35 && x.time < 1.61 - 0.02);
  assert.ok(quiet.every((x) => !x.playing && x.mouth === 'closed'), 'in a pause in her voice the video holds, mouth closed: ' + JSON.stringify(quiet));
  await v.waitForFunction(() => window.narratorPreview.audio.ended, null, { timeout: 5000 });
  await v.waitForTimeout(80);
  s = await sample(v);
  assert.ok(s.speaking === 'false' && !s.playing && s.vt === 0 && s.mouth === 'closed', 'when she stops the video goes back to her rest: ' + JSON.stringify(s));
  await v.screenshot({ path: 'tests/e2e/screenshots/narrator-preview-video.png' });
  for (const viewport of [{ width: 390, height: 844 }, { width: 1440, height: 810 }]) {
    await v.setViewportSize(viewport);
    assert.equal(await v.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'no horizontal overflow at ' + viewport.width);
  }
  await v.close();

  // ---------- no timing data: the video simply plays while she speaks ----------
  const f = await b.newPage();
  f.on('pageerror', (e) => errors.push(String(e)));
  await f.route('**/lipsync/narrator.json', (r) => r.fulfill({ status: 404, body: 'missing' }));
  await f.goto(base + '/narrator-preview.html');
  await f.waitForSelector('.narrator-figure[data-lipsync="ready"]');
  await f.evaluate(() => window.narratorPreview.audio.play());
  await f.waitForFunction(() => { const v = window.narratorPreview.figure.querySelector('video'); return window.narratorPreview.audio.currentTime > 0.5 && !v.paused; }, null, { timeout: 5000 });
  await f.close();

  // ---------- in a lesson, with the real Media controller ----------
  const app = await b.newPage({ viewport: { width: 1440, height: 810 } });
  app.on('pageerror', (e) => errors.push(String(e)));
  await app.goto(base + '/?speech=typed#/stage/7.2');
  await app.waitForSelector('.opening .narrator-figure[data-lipsync="ready"]');
  const speaking = () => app.waitForFunction(() => document.querySelector('.opening .narrator-figure')?.dataset.speaking === 'true');
  const rests = async (why) => {
    await app.waitForTimeout(80);
    const r = await app.evaluate(() => { const f = document.querySelector('.opening .narrator-figure'), v = f.querySelector('video'); return { speaking: f.dataset.speaking, paused: v.paused, at: v.currentTime }; });
    assert.ok(r.speaking === 'false' && r.paused && r.at === 0, `${why}: she rests ` + JSON.stringify(r));
  };
  await speaking();
  await app.waitForFunction(() => Number(getComputedStyle(document.querySelector('.opening .narrator-figure')).opacity) > 0.99);
  await app.waitForTimeout(200);
  await app.screenshot({ path: 'tests/e2e/screenshots/narrator-in-lesson.png' });
  await app.evaluate(() => window.__seg7.media.stop()); await rests('Media.stop');
  await app.evaluate(() => { window.__seg7.media.play('s72.n.intro').catch(() => {}); }); await speaking();
  await app.getByRole('button', { name: 'Pause', exact: true }).click(); await rests('the shared clock paused');
  await app.getByRole('button', { name: 'Resume', exact: true }).click(); await speaking();
  await app.evaluate(() => { window.testAbort = new AbortController(); window.__seg7.media.play('s72.n.intro', { signal: window.testAbort.signal }).catch(() => {}); });
  await speaking();
  await app.evaluate(() => window.testAbort.abort()); await rests('aborted');
  await app.close();
  assert.deepEqual(errors, []);
  console.log('PASS: drawn narrator follows the audio clock (shapes, pause, seeking, other speakers); the video plays with her voice and holds in pauses and at the end; no timing data; Media stop, pause and abort.');
} finally { await b.close(); }
