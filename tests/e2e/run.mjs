// Browser tests for all seven stages. Drives the installed Google Chrome through playwright-core.
// Start the server first:  PORT=8717 node tools/serve.mjs     Then:  node tests/e2e/run.mjs
// Most flows use ?fast=1 (audio and waits are skipped) and the typed rehearsal input, so that
// every path can be walked quickly. Real audio, pause, the fake microphone and a blocked
// microphone are covered by their own scenarios further down.
import { mkdirSync } from 'node:fs';
import { launch, open, step, expect, results, BASE } from './helpers.mjs';
import { S71 } from '../../js/content/s71.js';
import { S72 } from '../../js/content/s72.js';
import { S73 } from '../../js/content/s73.js';
import { S74 } from '../../js/content/s74.js';
import { S75 } from '../../js/content/s75.js';
import { S76 } from '../../js/content/s76.js';
import { S77 } from '../../js/content/s77.js';

const SHOTS = process.env.SEG7_SHOTS || 'tests/e2e/screenshots';

/** Screenshot once every picture on the screen has finished loading, so no frame is half-drawn. */
async function shot(page, name, fullPage = false) {
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {}))).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))).catch(() => {});
  await page.screenshot({ path: `${SHOTS}/${name}`, fullPage });
}
mkdirSync(SHOTS, { recursive: true });
const FAST = '/?fast=1&speech=typed';
const allRequests = [];

// ---------- helpers ----------
const btn = (page, name) => page.getByRole('button', { name, exact: true });
async function click(page, name) { const b = btn(page, name).last(); await b.waitFor({ state: 'visible' }); await expectEnabled(b); await b.click(); }
async function expectEnabled(loc) { for (let i = 0; i < 200; i++) { if (await loc.isEnabled()) return; await new Promise((r) => setTimeout(r, 50)); } throw new Error('button stayed disabled'); }
async function say(page, text) {
  const box = page.locator('.typed-input:visible');
  await box.waitFor({ state: 'visible' });
  await box.fill(text);
  await page.locator('.typed:visible button').click();
}
const marks = async (page, scope = '.heard') => (await page.locator(`${scope} .check`).evaluateAll((els) => els.map((e) => (e.dataset.ok === '1' ? '✓' : '✗')).join('')));
const screenNo = (page) => page.locator('#stage').getAttribute('data-screen');
async function waitScreen(page, n) { await page.waitForFunction((k) => document.querySelector('#stage')?.dataset.screen === String(k), n); }
async function text(page, sel) { return (await page.locator(sel).allInnerTexts()).join(' | '); }
async function enter(browser, id, query = FAST, opts) {
  const s = await open(browser, `${query}#/stage/${id}`, opts);
  await s.page.waitForSelector('#stage');
  return s;
}
/** Opens a stage the way a learner does: choose its stop on the learning path, then use the card's button. */
async function openStage(page, id) {
  await page.waitForSelector('.stop');
  await page.locator(`.stop[data-stage="${id}"]`).click();
  await page.locator(`.path-card[data-stage="${id}"] .path-start`).click();
}
/**
 * The opening scene at the start of every stage (Segment 5): the narrator speaks beside the stage
 * picture; when she has finished, the picture grows and the stage moves on by itself (no button).
 * The stage timer starts then. Resolves when the opening is over.
 */
async function startOpening(page, timeout = 60000) {
  await page.waitForFunction(() => window.__seg7.runner?.countdown.startedAt != null && !document.querySelector('#stage > .opening:not(.leaving)'), null, { timeout });
}
/**
 * The narrator on screen (Segment 5): the talking video loaded and shown whole (not cropped, not
 * stretched), big, standing on the panel's bottom edge, her furthest hand stopping before the picture or the card.
 */
async function narratorShown(page, scope) {
  await page.waitForSelector(`${scope} .narrator-figure[data-lipsync="ready"]`, { timeout: 8000 });
  await page.waitForTimeout(600); // she has stepped in
  return page.locator(`${scope} .narrator-figure`).evaluate((f) => {
    const m = f.querySelector('.narrator-media'), b = m.getBoundingClientRect(), pn = f.closest('.panel').getBoundingClientRect();
    const target = f.parentElement.querySelector('.opening-pic, .closing-card').getBoundingClientRect();
    const natural = m.tagName === 'VIDEO' ? m.videoWidth / m.videoHeight : m.width / m.height;
    return { kind: f.dataset.kind, loaded: m.tagName === 'VIDEO' ? m.readyState >= 2 : true, whole: Math.abs(b.width / b.height - natural) < 0.01,
      clear: b.right <= target.left + 1, onEdge: Math.abs(b.bottom - pn.bottom) < 4, tall: b.height > pn.height * 0.5 };
  });
}
async function done(page, id) {
  await page.waitForSelector('.stop');
  expect(await page.locator(`.stop[data-stage="${id}"].done`).count() === 1, `${id} should be marked done on the learning path`);
}
const finish = async (s) => { allRequests.push(...s.requests); expect(s.errors.length === 0, 'console errors: ' + s.errors.join(' ; ')); await s.context.close(); };

const browser = await launch();
console.log('Segment 7 browser tests against', BASE);

// ---------- menu ----------
await step('menu: seven stages, word cards, local reset, no device card, no scores', async () => {
  const s = await open(browser, FAST);
  await s.page.waitForSelector('.stop');
  expect(await s.page.locator('.stop').count() === 7, 'seven stages on the stages screen');
  expect(await s.page.locator('.stop:disabled').count() === 0, 'every stage is open: nothing is locked');
  expect(await s.page.locator('.path-card .path-start').count() === 1, 'the chosen stage has one card with one action');
  expect(await s.page.locator('.words-link').count() === 1, 'word cards link');
  const body = await s.page.locator('body').innerText();
  expect(await s.page.locator('.device').count() === 0 && !/Speaking on this device|Development build/.test(body), 'no device status card on the menu');
  expect(await btn(s.page, 'Reset saved progress on this device').isVisible(), 'the local reset is still offered');
  expect(!/\b(points?|stars?|badges?|grade|your score|score:)\b/i.test(body), 'no scores, points, stars or badges');
  // the layout of the reference: Swiftee on the chosen dot, a green line from "Your 7 stages" to it, one card about the stage
  const { PATH } = await import('../../js/content/path.js');
  const look = async () => s.page.evaluate(() => {
    const c = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    const chosen = document.querySelector('.stop-item.chosen'), bird = c(document.querySelector('.swiftee')), dot = c(chosen.querySelector('.stop-dot'));
    return { stage: chosen.querySelector('.stop').dataset.stage, birdOnDot: Math.abs(bird.x - dot.x) < 3 && Math.abs(bird.y - dot.y) < 12,
      hook: (document.querySelector('.route-hook path').getAttribute('d') || '').startsWith('M'), heading: document.querySelector('.path-count').textContent,
      about: document.querySelector('.path-card .card-about').textContent, facts: document.querySelectorAll('.path-card .card-facts li').length };
  });
  let l = await look();
  expect(l.stage === '7.1' && l.birdOnDot && l.hook && l.heading === 'Your 7 stages' && l.about === PATH['7.1'].about && l.facts === 2, 'stage 1 chosen, Swiftee on its dot, the green line, the card: ' + JSON.stringify(l));
  await s.page.locator('.stop[data-stage="7.6"]').click();
  l = await look();
  expect(l.stage === '7.6' && l.birdOnDot && l.about === PATH['7.6'].about, 'choosing 7.6 moves Swiftee and the card: ' + JSON.stringify(l));
  await shot(s.page, 'menu-desktop.png');
  await finish(s);
});

// ---------- 7.1 ----------
await step('7.1: three coached turns, teaching card, four uncoached turns with deferred checks, one retry', async () => {
  const s = await enter(browser, '7.1'); const p = s.page;
  expect(await p.locator('.tag-practice').count() === 0, '7.1 is not a practice stage: no Practice tag');
  await startOpening(p);
  expect(await p.locator('.dot').count() === 5, '5 logical screens');
  for (let i = 0; i < 3; i++) {
    await waitScreen(p, i + 1);
    await say(p, S71.stops[i].modelTexts[0]);
    await p.waitForSelector('.heard .checks');
    expect(await marks(p) === '✓✓✓', `stop ${i + 1}: model passes its 3 checks, got ${await marks(p)}`);
    expect((await text(p, '.heard')).includes('Well done. You said all the key parts.'), 'all-ok line');
    expect(await btn(p, 'Try again').count() === 1, 'Try again offered once');
    if (i === 0) {
      await click(p, '▶ Good ways to say it');
      await p.waitForSelector('.models:not([hidden])');
      const m = await text(p, '.models');
      expect(m.includes('Or you can say:') && m.includes('Sorry, where is Room 12?') && m.includes('Your words can be different. Keep the key parts.'), 'two models and the line under them');
      await shot(p, '7.1-stop1-feedback.png');
    }
    await click(p, 'Continue');
  }
  await waitScreen(p, 4);
  expect((await text(p, '.teach-card')).includes('Asking a stranger: three steps'), 'teaching card after the three stops');
  expect(await p.locator('.teach-card .step').count() === 3, '3 numbered steps');
  await shot(p, '7.1-teaching-card.png');
  await click(p, 'Continue');
  await waitScreen(p, 5);
  const turns = ['Excuse me, how do I get to Room 12?', 'Please speak slowly.', 'Past the Reception. Thank you.', 'I am Ravi.'];
  for (let k = 0; k < 4; k++) {
    await p.locator('.typed-input:visible').waitFor();
    expect(await p.locator('.checks').count() === 0, `turn ${k + 1}: no feedback during the run`);
    expect((await text(p, '.panel > .instr .instruction')).includes(S71.run2.turns[k].instruction), `turn ${k + 1} instruction, in the instruction bar on top`);
    await say(p, turns[k]);
  }
  await p.waitForSelector('.results');
  expect(await p.locator('.result-row').count() === 4, '4 result rows');
  expect(await marks(p, '.results') === '✓✓' + '✓✓' + '✓✗' + '✓✗', 'two checks per turn: ' + await marks(p, '.results'));
  expect((await text(p, '.bubble-panel')).includes('Listen to your run. Did you ask, ask again, say the place back and give your name?'), 'results intro');
  expect(await btn(p, '▶ Hear your run').count() === 1 && await btn(p, '▶ One good way (Ananya\'s run)').count() === 1, 'run replay buttons');
  await shot(p, '7.1-run2-results.png');
  expect(await p.locator('.result-row button').count() === 4, 'Try again on each turn');
  await p.locator('.result-row button').nth(3).click();
  await say(p, 'I am Ravi. This is my first day too.');
  await p.waitForSelector('.results');
  expect((await marks(p, '.results')).endsWith('✓✓'), 'turn 4 re-checked after the retry');
  expect(await p.locator('.result-row button').count() === 0, 'only one turn can be redone');
  await click(p, '▶ Hear your run'); await p.waitForTimeout(400);
  await click(p, 'Continue');
  await p.waitForSelector('.closing .narrator-figure .narrator-media');
  const end71 = await narratorShown(p, '.closing');
  expect(end71.loaded && end71.whole && end71.clear && end71.onEdge && end71.tall && (await text(p, '.closing-line')).length > 10, 'the end of the stage: the narrator, whole, big, on the panel edge, beside her link line: ' + JSON.stringify(end71));
  await shot(p, '7.1-closing.png');
  await click(p, 'Continue'); // after the narrator's link line
  await done(p, '7.1');
  await finish(s);
});

await step('7.1: silence, then second silence plays the model and the video goes on; Try again only once', async () => {
  const s = await enter(browser, '7.1'); const p = s.page;
  await startOpening(p);
  await say(p, '');
  await p.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('I did not hear you. Tap the mic and try again.'));
  await say(p, 'Where is Room 12?');
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✗✓✓', 'example "Where is Room 12?"');
  expect((await text(p, '.check.better .check-text')) === 'Start with ‘Excuse me’ as she is a stranger.' && await p.locator('.check.better .check-mark svg').count() === 1 && (await p.locator('.check.better .sr-only').textContent()).includes('To improve'), 'amber line has text and an icon, not colour alone');
  await click(p, 'Try again'); // a silence did not use up the retry
  await say(p, 'Excuse me, where is Room 12?');
  await p.waitForSelector('.heard .checks');
  expect(await btn(p, 'Try again').count() === 0, 'no second Try again');
  await click(p, 'Continue');
  await waitScreen(p, 2);
  await say(p, ''); await p.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('I did not hear you'));
  await say(p, '');
  await waitScreen(p, 3); // never trapped: the model played and the flow moved on
  const log = await p.evaluate(() => window.__seg7.media.log);
  expect(log.includes('s71.ananya.2') && log.includes('s71.alt.2') && log.includes('common.or'), 'both model lines played after the second silence');
  await finish(s);
});

// ---------- 7.2 ----------
await step('7.2: fast audio once (no replay), skip still unlocks slow, hint rule on answer cards, silence path', async () => {
  const s = await enter(browser, '7.2'); const p = s.page;
  expect(await p.locator('.tag-practice').innerText() === 'Practice', 'Practice tag');
  await startOpening(p);
  await waitScreen(p, 2);
  await p.locator('.typed-input:visible').waitFor();
  expect(await p.locator('.audio-chip.spent').isDisabled(), 'fast audio cannot be replayed');
  expect((await p.locator('.audio-chip').innerText()).trim() === 'fast', 'small "fast" label');
  await say(p, 'Slowly, please.');
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✓✓✗', 'example "Slowly, please."');
  await shot(p, '7.2-sceneA-ask.png');
  await click(p, 'Continue');
  await waitScreen(p, 3);
  expect((await text(p, '.bubble-panel')).includes('Good. You asked, and now you will hear it slowly.'), 'then-line');
  expect(await p.locator('.audio-chip.slow').isEnabled(), 'slow version can be replayed');
  expect((await p.locator('.options .option-text').allTextContents()).join('|') === 'three|five|seven', 'answer cards in words');
  await p.locator('.card-option[data-key="three"]').click();
  await p.waitForSelector('.feedback.tone-better');
  expect((await text(p, '.toast:not([hidden]) .choice-feedback')).includes('Listen to the slow version again. Count the days.'), 'hint after first wrong, in the feedback sheet at the bottom');
  expect(await p.locator('.hint-pill').isVisible(), 'the Hint pill shows after a wrong try');
  expect(await btn(p, 'Continue').count() === 0, 'not finished after one wrong');
  await p.locator('.card-option[data-key="seven"]').click();
  await p.waitForFunction(() => document.querySelector('.choice-feedback')?.textContent.includes('It is five. He said, ‘For five days.’'));
  await shot(p, '7.2-sceneA-answer.png');
  await click(p, 'Continue');
  await waitScreen(p, 4);
  const card = await text(p, '.teach-card');
  expect(card.includes('Three ways to ask') && card.includes('You did this.') && card.includes('Sorry, how many days?'), 'teaching card after Scene A');
  await shot(p, '7.2-teaching-card.png');
  await click(p, 'Continue');
  await waitScreen(p, 5);
  // B: Skip
  await p.locator('.typed-input:visible').waitFor();
  await click(p, 'Skip');
  await p.waitForSelector('.question');
  expect((await text(p, '.bubble-panel')).includes('Guessing is risky. Try asking.'), 'skip line');
  expect(await p.locator('.audio-chip.slow').isEnabled(), 'slow version still unlocks on Skip');
  const log1 = await p.evaluate(() => window.__seg7.media.log);
  expect(log1.includes('s72.b.slow'), 'slow version still plays on Skip');
  expect(log1.filter((x) => x === 's72.a.fast').length === 1 && log1.filter((x) => x === 's72.b.fast').length === 1, 'each fast clip played exactly once');
  await p.locator('.card-option[data-key="12"]').click();
  await p.waitForFunction(() => document.querySelector('.choice-feedback')?.textContent.includes('Not 12. The numbers are swapped. Listen again.'));
  await p.locator('.card-option[data-key="21"]').click();
  await p.waitForFunction(() => document.querySelector('.choice-feedback')?.textContent.includes('Yes, bus 21.'));
  await click(p, 'Continue');
  // C: model
  await say(p, S72.scenes.C.modelTexts[1]);
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✓✓✓', 'scene C model 2');
  await click(p, 'Continue');
  await p.locator('.card-option[data-key="four"]').click();
  await click(p, 'Continue');
  // D: two silences
  await say(p, ''); await p.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('I did not hear you'));
  await say(p, '');
  await p.waitForSelector('.question');
  const log2 = await p.evaluate(() => window.__seg7.media.log);
  expect(log2.includes('s72.d.m1') && log2.includes('s72.d.m2') && log2.includes('s72.d.slow'), 'second silence: model plays, slow unlocks');
  await p.locator('.card-option[data-key="four"]').click();
  await p.waitForFunction(() => document.querySelector('.choice-feedback')?.textContent.includes('Four-forty is the time. Which platform?'));
  await p.locator('.card-option[data-key="three"]').click();
  await click(p, 'Continue');
  await click(p, 'Continue'); // narrator bridge
  await done(p, '7.2');
  await finish(s);
});

// ---------- 7.3 ----------
await step('7.3: six gaps across three calls, teaching card after Call A, optional call replay', async () => {
  const s = await enter(browser, '7.3'); const p = s.page;
  expect(await p.locator('.dot').count() === 6, '6 logical screens');
  // (with ?fast=1 her line ends at once and she steps away: her placement is checked at normal speed in the pause test)
  const open73 = await p.evaluate(() => ({ pic: !!document.querySelector('.opening .opening-img'), words: document.querySelector('.opening-caption')?.textContent || '', narrator: !!document.querySelector('.opening .narrator-figure .narrator-media') }));
  expect(open73.pic && open73.words.length > 5 && open73.narrator, 'the opening scene: the narrator, the stage picture and her words: ' + JSON.stringify(open73));
  await startOpening(p);
  let gaps = 0;
  const gap = async (callKey, g, textToSay, expected) => {
    await say(p, textToSay ?? S73.calls[callKey].gaps[g].modelTexts[0]);
    await p.waitForSelector('.heard .checks');
    const got = await marks(p);
    expect(got === (expected ?? got.replace(/✗/g, '✓')), `call ${callKey} gap ${g + 1}: ${got}`);
    expect(!got.includes('✗') || expected, `call ${callKey} gap ${g + 1} model should pass: ${got}`);
    gaps++;
    await click(p, 'Continue the call');
  };
  await waitScreen(p, 2);
  expect((await text(p, '.call-name')) === 'City Clinic', 'call screen');
  await gap('A', 0, 'Sorry, what time?', '✓✗✓');
  await waitScreen(p, 3);
  await gap('A', 1);
  await p.waitForSelector('text=Listen to your call, if you like. Then go on.');
  await click(p, '▶ Listen to your call');
  await p.waitForFunction(() => window.__seg7.media.log.slice(-1)[0] === 's73.a.3' && !document.querySelector('.bubble-panel button:disabled'));
  await shot(p, '7.3-callA-after.png');
  await click(p, 'Continue');
  await waitScreen(p, 4);
  expect((await text(p, '.teach-card')).includes('Ask, listen, repeat to confirm'), 'teaching card after Call A');
  await click(p, 'Continue');
  await waitScreen(p, 5);
  await gap('B', 0); await gap('B', 1);
  await click(p, 'Continue');
  await waitScreen(p, 6);
  expect((await text(p, '.subtitles')).includes('[scooter horn]') && !(await text(p, '.subtitles')).includes('temple, across'), 'the horn hides "the temple" in the subtitle');
  await gap('C', 0, 'Sorry, could you please repeat that?', '✗✓');
  await shot(p, '7.3-callC-gap.png');
  await gap('C', 1);
  await click(p, 'Continue');
  await p.waitForSelector('.closing .narrator-figure');
  await click(p, 'Continue'); // after the narrator's link line
  expect(gaps === 6, 'six gaps in total');
  await done(p, '7.3');
  await finish(s);
});

// ---------- 7.4 ----------
await step('7.4: five questions with highlight + hint rule, pop-up after Sentence 1, ten flip cards', async () => {
  const s = await enter(browser, '7.4'); const p = s.page;
  expect(await p.locator('.dot').count() === 7, 'seven progress dots');
  await startOpening(p);
  await p.waitForSelector('.card-option');
  // keyboard highlight
  await p.locator('.sentence .word').nth(0).focus(); await p.keyboard.press('Enter');
  expect(await p.locator('.sentence .word.marked').count() === 1, 'keyboard highlight');
  // pointer drag across words
  const a = await p.locator('.sentence .word').nth(7).boundingBox(), b = await p.locator('.sentence .word').nth(9).boundingBox();
  await p.mouse.move(a.x + 4, a.y + a.height / 2); await p.mouse.down();
  await p.mouse.move(b.x + b.width - 4, b.y + b.height / 2, { steps: 8 }); await p.mouse.up();
  expect(await p.locator('.sentence .word.marked').count() >= 3, 'drag highlights several words');
  expect((await text(p, '.panel > .instr .question')) === 'Find the clue words. What does ‘corridor’ mean?' && await p.locator('.sentence-card .question, .sentence-card .help').count() === 0, 'the question is in the instruction bar on top; the box with the sentence holds only the sentence');
  const sides = await p.evaluate(() => ({ sentence: document.querySelector('.sentence-card').getBoundingClientRect().left, answers: document.querySelector('.pane-panel .options').getBoundingClientRect().left }));
  expect(sides.sentence < sides.answers, 'the sentence is in the box on the left, the answers on the right (Segment 5): ' + JSON.stringify(sides));
  expect((await p.locator('.option-key').allTextContents()).join('') === 'ABC', 'options labelled A, B and C');
  await p.locator('.card-option[data-key="a"]').click();
  await p.waitForSelector('.sentence.glow-clues');
  expect((await text(p, '.choice-feedback')).includes('Look at the glowing words: ‘walk down’, ‘door’.'), 'hint + glow after first wrong');
  await shot(p, '7.4-sentence1-hint.png');
  await p.locator('.card-option[data-key="c"]').click();
  await p.waitForFunction(() => document.querySelector('.choice-feedback')?.textContent.includes('It is B: a long passage inside a building.'));
  await click(p, 'Next');
  await waitScreen(p, 2);
  await p.waitForSelector('.clue-picture img');
  const pop = await p.evaluate(() => {
    const pic = document.querySelector('.clue-picture').getBoundingClientRect(), card = document.querySelector('.teach-card').getBoundingClientRect(), img = document.querySelector('.clue-picture img');
    const inside = (el) => { const r = el.getBoundingClientRect(); return r.left >= pic.left - 1 && r.right <= pic.right + 1 && r.top >= pic.top - 1 && r.bottom <= pic.bottom + 1; };
    const tags = [...document.querySelectorAll('.pic-tag')];
    return {
      title: document.querySelector('.teach-card h2').textContent, share: Math.round(pic.width / card.width * 100),
      whole: Math.abs(pic.width / pic.height - img.naturalWidth / img.naturalHeight) < 0.02,
      tags: tags.map((t) => t.textContent).join('|'), allInside: tags.every(inside), route: !!document.querySelector('.pic-route .route-line'),
      words: [...document.querySelectorAll('.clue-sentence .clue-walk')].map((w) => w.textContent).join(' ') + '|' + [...document.querySelectorAll('.clue-sentence .clue-door')].map((w) => w.textContent).join(' '),
    };
  });
  expect(pop.title === 'Use the words around the word.' && pop.share >= 55 && pop.whole && pop.tags === 'corridor' && pop.allInside && pop.route && pop.words === 'Walk down|door',
    'teaching pop-up: a large, whole picture; only ‘corridor’ is written on it, the clue words are marked in the sentence: ' + JSON.stringify(pop));
  await shot(p, '7.4-teaching-popup.png');
  await click(p, 'Next');
  for (let n = 3; n <= 6; n++) {
    await waitScreen(p, n);
    await p.locator(`.card-option[data-key="${S74.sentences[n - 2].correct}"]`).click();
    await p.waitForSelector('.feedback.tone-ok');
    expect(await p.locator('.sentence.show-clues').count() === 1, 'clue words shown after the answer');
    await click(p, 'Next');
  }
  await waitScreen(p, 7);
  expect(await p.locator('.flip').count() === 10, 'ten flip cards');
  expect((await text(p, '.card-counter')) === 'Cards opened: 0 of 10', 'counter starts at 0');
  for (const i of [0, 4, 9]) await p.locator('.flip').nth(i).click();
  await p.locator('.flip').nth(0).click(); // turn it back: still counted once
  expect((await text(p, '.card-counter')) === 'Cards opened: 3 of 10', 'distinct cards opened');
  const log = await p.evaluate(() => window.__seg7.media.log.filter((x) => x.startsWith('s74.word')));
  expect(log.length === 4 && log[0] === 's74.word.excuse-me' && log[3] === 's74.word.excuse-me', 'the word is read on every turn, also when turning back');
  expect(await p.locator('.flip').nth(4).getAttribute('aria-pressed') === 'true', 'card state exposed');
  await shot(p, '7.4-word-cards.png');
  await click(p, 'Continue');
  await done(p, '7.4');
  await p.locator('.words-link').click();
  await p.waitForSelector('.flip');
  expect(await p.locator('.flip').count() === 10, 'word cards stay available from the segment menu');
  await finish(s);
});

// ---------- 7.5 ----------
await step('7.5: branching call with conditional faces, checklist, map relations in Parts B and C', async () => {
  const s = await enter(browser, '7.5'); const p = s.page;
  await startOpening(p);
  await p.waitForSelector('.card-option');
  expect((await text(p, '.gap-sentence')).startsWith('“The vegetable market. My house is') && (await p.locator('.pane-panel .options .option-text').allTextContents()).join('|') === 'across from|just past|behind', 'the reply once, with a gap, and the three place words to pick from');
  expect(await p.locator('.situation').count() === 0, 'no card at the top');
  expect((await p.locator('.call-face img').getAttribute('src')).includes('happy') && (await text(p, '.panel > .instr .instruction')).includes('Look at the map'), 'a normal face, and the instruction (in the bar on top), before the learner answers');
  await p.locator('.card-option[data-key="a"]').click();
  await p.waitForSelector('text=Try again');
  expect((await text(p, '.choice-feedback')).includes('Your house is not across from the temple. Look at the map again.'), 'hint names the tapped place word');
  expect(await p.locator('.pane-panel .instruction').count() === 0, 'after answering, the instruction is gone');
  expect((await p.locator('.call-face img').getAttribute('src')).includes('confused'), 'wrong reply: confused face');
  expect((await p.evaluate(() => window.__seg7.media.log)).includes('s75.a.wrong.across'), 'his wrong reply uses the tapped place word');
  await shot(p, '7.5-partA-wrong.png');
  await click(p, 'Try again');
  await p.locator('.card-option[data-key="b"]').click();
  await p.waitForFunction(() => document.querySelector('.choice-feedback')?.textContent.includes('Yes. Your house is just past the temple.'));
  expect((await text(p, '.gap-word')) === 'just past', 'the right word fills the gap');
  await btn(p, 'Continue').waitFor();
  expect((await p.locator('.call-face img').getAttribute('src')).includes('happy'), 'right reply: happy face');
  await click(p, 'Continue');
  await waitScreen(p, 2);
  expect(await p.locator('.check-rows li').count() === 5, 'checklist: 5 lines');
  expect((await text(p, '.check-rows')).includes('(‘vegetable market’)'), 'example beside line 2');
  await shot(p, '7.5-checklist.png');
  await click(p, 'Next');
  await waitScreen(p, 3);
  await p.locator('.typed-input:visible').waitFor();
  await shot(p, '7.5-partB.png');
  await say(p, 'The phone charger in front of the counter.');
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✓✗✗', 'part B: contradiction flagged');
  expect(await p.locator('.heard .checks.checklist .box-mark').count() === 3 && (await p.locator('.heard .check-text').allTextContents()).join('|') === S75.partB.check('').map((l) => l.label).join('|'), 'a checklist: three named parts with boxes');
  expect((await text(p, '.heard')).includes('Look again: it is behind the counter, in front of the red box.') && (await text(p, '.heard')).includes('Try again. Use the tip.'), 'one tip for the empty line + retry line');
  expect(await p.locator('.heard .feedback.tone-better').count() === 1, 'one tip only, for the first empty line');
  await click(p, 'Try again');
  await say(p, S75.partB.modelTexts[1]);
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✓✓✓' && (await text(p, '.heard')).includes('Well done. You said it another way.'), 'part B model passes');
  expect(await btn(p, 'Try again').count() === 0, 'one retry only');
  await click(p, 'Next'); await click(p, 'Next');
  await waitScreen(p, 4);
  await say(p, 'Gandhi Hospital.');
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✓✗✗', 'part C first try');
  await click(p, 'Try again');
  await say(p, 'Gandhi Hospital, near the bus stand.');
  await p.waitForSelector('.heard .checks');
  expect((await text(p, '.heard')).includes('Listen to two good ways to say it. Your words can be different.'), 'after-retry line');
  await shot(p, '7.5-partC.png');
  await click(p, 'Next'); await click(p, 'Continue');
  await done(p, '7.5');
  await finish(s);
});

// ---------- 7.6 ----------
await step('7.6: find 4 joining words (hint, then reveal), tag each occurrence on its own, three spoken answers', async () => {
  const s = await enter(browser, '7.6'); const p = s.page;
  await startOpening(p);
  await btn(p, 'Check').waitFor();
  const word = (t, n = 0) => p.locator('.sana-script .word', { hasText: new RegExp(`^${t}[,.!]?$`) }).nth(n);
  await word('but').click({ force: true }); await p.keyboard.press('Escape');
  // pointer taps toggle through pointerdown; use the keyboard path for the next one
  await word('and', 0).focus(); await p.keyboard.press('Enter');
  await word('auto').focus(); await p.keyboard.press('Enter'); // not a joining word
  await click(p, 'Check');
  await p.waitForSelector('.sana-sentence.glow');
  expect((await text(p, '.choice-feedback')).includes('There is one more. Look at the glowing sentence.'), 'hint: one more');
  expect(await p.locator('.sana-script .word.found').count() === 2 && await word('auto').getAttribute('aria-pressed') === 'false', 'found kept, wrong highlight cleared');
  await shot(p, '7.6-task1-hint.png');
  await click(p, 'Check');
  await p.waitForSelector('.tag-row');
  expect((await text(p, '.choice-feedback')).includes('Here it is: ‘because’. It joins two ideas.'), 'second time: highlighted for the learner');
  expect(await p.locator('.tag-row').count() === 4, 'four occurrences, each with its own tags');
  const tag = (row, name) => p.locator('.tag-row').nth(row).locator(`.tag-btn[data-tag="${name}"]`).click();
  await tag(0, 'different');
  expect((await p.locator('.tag-row').nth(0).innerText()).includes('Yes. Different: the bus was late.'), 'but = different');
  await tag(1, 'reason');
  expect((await p.locator('.tag-row').nth(1).innerText()).includes('Is it one more thing, a different idea or a reason?'), 'tag hint');
  expect(await p.locator('.tag-row.done').count() === 1, 'occurrences are independent');
  await tag(1, 'add');
  await tag(2, 'add'); await tag(2, 'different');
  expect((await p.locator('.tag-row').nth(2).innerText()).includes('It is ‘reason’. Reason: she did not want to be late.'), 'second wrong: answer + reason');
  expect(await btn(p, 'Continue').count() === 0, 'the 4th occurrence still needs its own tag');
  await tag(3, 'add');
  await shot(p, '7.6-task1-tags.png');
  await click(p, 'Continue');
  await waitScreen(p, 2);
  expect(await p.locator('.join-row').count() === 3 && await p.locator('.teach-card img').count() === 0 && (await p.locator('.join-sign').allTextContents()).join(' ') === '+ ↔ Why?', 'teaching pop-up: and, but, because, each row starting with its sign; no picture above');
  await shot(p, '7.6-teaching-popup.png');
  await click(p, 'Continue');
  for (let k = 0; k < 3; k++) {
    await waitScreen(p, 3 + k);
    const card = S76.task2.cards[k];
    expect(await p.locator('.idea-card').count() === 2, 'two idea cards, no joining word given');
    if (k === 0) {
      await say(p, 'I went to Room number 2, and it was the wrong room.');
      await p.waitForSelector('.heard .checks');
      expect(await marks(p) === '✗✓' && (await text(p, '.heard')).includes('‘and’ does not fit.'), 'wrong joining word explained');
      await click(p, 'Try again');
      await say(p, 'I went to Room number 2, and it was the wrong room.');
      await p.waitForSelector('.heard .checks');
      expect((await text(p, '.heard')).includes('‘But’ fits: you went to the room, but it was the wrong one.'), 'reason after the retry');
      await shot(p, '7.6-task2-card1.png');
    } else {
      await say(p, card.modelTexts[0]);
      await p.waitForSelector('.heard .checks');
      expect(await marks(p) === '✓✓', `card ${k + 1} model`);
      expect(await btn(p, '▶ Hear what you said').count() === 1, 'Hear what you said');
    }
    await click(p, 'Next');
  }
  await waitScreen(p, 6);
  await btn(p, 'Continue').waitFor();
  expect((await p.locator('.subtitles').first().textContent()).includes('I am so happy for you!'), 'Sana\'s last line as a subtitle');
  expect(await p.locator('.closing .narrator-figure').count() === 1, 'then the narrator with her link line');
  await click(p, 'Continue');
  await done(p, '7.6');
  await finish(s);
});

// ---------- 7.7 ----------
await step('7.7: Send only with a joining word, all four replies checked, edit-and-resend, no Compare screen', async () => {
  const s = await enter(browser, '7.7'); const p = s.page;
  const box = p.locator('.compose-input'), send = p.locator('.send');
  await startOpening(p);
  await box.waitFor();
  expect((await text(p, '.pane-panel .reply-task')).length > 10 && (await text(p, '.panel > .instr .instruction')).includes(S77.instruction), 'the two ideas in the answer box and the instruction in the bar on top (reply 1)');
  expect(await p.locator('.dot').count() === 5, '5 screens');
  await box.fill('I want to come.');
  expect(await send.getAttribute('aria-disabled') === 'true', 'Send disabled without a joining word');
  expect(await p.locator('.live.on').count() === 2, 'capital letter and full stop circles fill in');
  await send.click({ force: true }); // aria-disabled, but still tappable so that the reason can be shown
  expect((await text(p, '.send-msg')) === 'Join your two ideas with ‘and’, ‘but’ or ‘because’.', 'message when Send is tapped while disabled');
  expect(await p.locator('.msg.me').count() === 0, 'nothing sent');
  await box.fill('I want to come, but I am busy until 5pm.');
  expect(await send.getAttribute('aria-disabled') === 'false' && await p.locator('.live.on').count() === 3, 'Send active, 3 circles');
  await send.click();
  await p.waitForSelector('.check-panel .checks');
  expect(await marks(p, '.check-panel') === '✓✓✓', 'reply 1 passes (5pm accepted)');
  const panel1 = await text(p, '.check-panel');
  expect(panel1.includes('You wrote:') && panel1.includes('One good way to write it:') && panel1.includes('I want to come, but I am busy until 5 P.M.') && panel1.includes('Your reply can be different.'), 'check panel content');
  await btn(p, 'Continue').waitFor();
  expect((await text(p, '.msg.sana .msg-bubble')).includes('Oh, okay!'), 'Sana answers');
  await shot(p, '7.7-reply1.png');
  await click(p, 'Continue');
  await waitScreen(p, 2);
  expect(await p.locator('.msg.me').count() === 1, 'earlier reply stays in the chat');
  await box.fill('yes, please buy a notebook but a pen');
  await send.click();
  await p.waitForSelector('.check-panel .checks');
  expect(await marks(p, '.check-panel') === '✗✓✗✗', 'reply 2 first try: ' + await marks(p, '.check-panel'));
  expect(await p.locator('.compose-input.glow').count() === 1 && await p.locator('.live.glow').count() === 3, 'wrong parts glow');
  expect(await btn(p, 'Continue').count() === 0 && !(await text(p, '.check-panel')).includes('Yes, please buy a notebook and a pen.'), 'no model on the first try');
  await shot(p, '7.7-reply2-first-try.png');
  await box.fill('Yes, please buy a notebook but a pen.');
  await send.click();
  await p.waitForFunction(() => document.querySelector('.check-panel')?.textContent.includes('Here is one good way to write it:'));
  const panel2 = await text(p, '.check-panel');
  expect(panel2.includes('Yes, please buy a notebook and a pen.') && panel2.includes('‘And’ fits: the pen is one more thing.'), 'second try with ✗: model + reason');
  expect(await p.locator('.msg.me').count() === 2, 'edited reply replaced the first one');
  await click(p, 'Continue');
  for (const k of [2, 3]) {
    await waitScreen(p, k + 1);
    await box.fill(S77.replies[k].model);
    await send.click();
    await p.waitForSelector('.check-panel .checks');
    expect(await marks(p, '.check-panel') === '✓✓✓', `reply ${k + 1} model passes`);
    await click(p, 'Continue');
  }
  await waitScreen(p, 5);
  const end = await text(p, '.end-card');
  expect(end.includes('Ananya and Meera found Room 12. Next, they have to submit their forms.') && end.includes('Next: Filling the Form'), 'end card');
  expect(!(await p.locator('body').innerText()).includes('Compare'), 'no Compare screen');
  await shot(p, '7.7-end-card.png');
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('segment7.replies.v1')));
  expect(Object.keys(saved).length === 4, 'four replies stored on the device');
  await click(p, 'Continue');
  await done(p, '7.7');
  await finish(s);
});

// ---------- timer expiry ----------
await step('expiry: 7.2 restarts that scene only and gives a usable timer', async () => {
  const s = await enter(browser, '7.2', '/?fast=1&speech=typed&limit=4'); const p = s.page;
  await startOpening(p);
  await waitScreen(p, 2);
  await say(p, 'Sorry, could you please speak a bit slowly?');
  await click(p, 'Continue');
  await waitScreen(p, 3);
  await p.waitForSelector('.overlay.lapse', { timeout: 8000 });
  expect((await text(p, '.overlay-title')) === 'Time is up. This scene starts again.', 'lapse notice');
  await click(p, 'Continue');
  await waitScreen(p, 2); // Scene A starts again from its ask step
  const t = await text(p, '.timer');
  expect(/^0:0[2-4]$/.test(t), 'timer restarted: ' + t);
  await finish(s);
});
await step('expiry: 7.7 keeps the replies already sent and lets the learner go on or finish', async () => {
  const s = await enter(browser, '7.7', '/?fast=1&speech=typed&limit=4'); const p = s.page;
  await startOpening(p);
  await p.locator('.compose-input').fill(S77.replies[0].model);
  await p.locator('.send').click();
  await p.waitForSelector('.overlay.lapse', { timeout: 8000 });
  expect((await text(p, '.overlay-title')) === 'Time is up. Your replies are saved.', '7.7 lapse notice');
  await click(p, 'Keep writing');
  expect(await p.locator('.msg.me').count() === 1 && await screenNo(p) === '1', 'same screen, reply kept');
  await p.waitForSelector('.overlay.lapse', { timeout: 8000 });
  await click(p, 'Finish');
  await waitScreen(p, 5);
  expect((await p.evaluate(() => JSON.parse(localStorage.getItem('segment7.replies.v1')).reply1.text)) === S77.replies[0].model, 'reply preserved after expiry');
  await finish(s);
});

// ---------- pause, real audio, navigation ----------
await step('pause: real audio and the timer freeze; only Paused / Resume / Back; Resume continues without replaying', async () => {
  const s = await enter(browser, '7.2', '/?speech=typed'); const p = s.page;
  await p.waitForFunction(() => { const a = window.__seg7.media.audio; return !a.paused && a.currentTime > 0.6; }, null, { timeout: 15000 });
  // the opening scene: the narrator on the left; the stage picture, whole, with her words under it
  const op = await p.evaluate(async () => {
    const i = document.querySelector('.opening .opening-img'); await i.decode().catch(() => {});
    const pic = document.querySelector('.opening-pic').getBoundingClientRect(), frame = document.querySelector('.frame').getBoundingClientRect();
    return { loaded: i.naturalWidth > 0, whole: getComputedStyle(i).objectFit === 'contain',
      inside: pic.top >= frame.top - 1 && pic.bottom <= frame.bottom + 1 && pic.left >= frame.left - 1 && pic.right <= frame.right + 1,
      words: document.querySelector('.opening-caption').textContent, button: !!document.querySelector('.opening button') };
  });
  const fig = await narratorShown(p, '.opening');
  expect(op.loaded && op.whole && op.inside, 'the stage picture is shown whole inside the frame: ' + JSON.stringify(op));
  expect(fig.kind === 'video' && fig.loaded && fig.whole && fig.clear && fig.onEdge && fig.tall, 'the narrator (the talking video) stands big beside it on the panel edge, whole, her hand short of the picture: ' + JSON.stringify(fig));
  // lip sync: the video plays while her voice sounds (by the clip's timing at the audio's clock); her words are lit as she says them
  const sync = await p.evaluate(async () => {
    const timings = await (await fetch('/assets/lipsync/narrator.json')).json();
    const cues = timings.clips['s72.n.intro'].mouthCues, f = document.querySelector('.opening .narrator-figure'), a = window.__seg7.media.audio, v = f.querySelector('video');
    const at = (t) => cues.find((c) => t >= c.start && t < c.end)?.value || 'X';
    let voiced = 0, playing = 0; const times = new Set(), lit = new Set();
    for (let k = 0; k < 40; k++) {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (at(a.currentTime) !== 'X') { voiced++; if (!v.paused) playing++; }
      times.add(v.currentTime.toFixed(2)); lit.add(document.querySelector('.opening-caption .w.on')?.textContent);
    }
    return { voiced, playing, moved: times.size, words: lit.size, speaking: f.dataset.speaking };
  });
  expect(sync.voiced > 20 && sync.playing >= sync.voiced * 0.9 && sync.moved > 10 && sync.words >= 3 && sync.speaking === 'true', 'the video talks while her voice sounds, and her words are lit one by one: ' + JSON.stringify(sync));
  await shot(p, '7.2-opening-narrator.png');
  expect(op.words.length > 5 && !op.button, 'her words are under the picture; there is no button (the stage moves on by itself): ' + JSON.stringify(op));
  expect((await text(p, '.bar .place-name')).includes('Ask Before You Guess'), 'the stage title is in the header');
  const full = await text(p, '.timer');
  await p.getByRole('button', { name: 'Pause' }).click();
  const t0 = await p.evaluate(() => ({ t: window.__seg7.media.audio.currentTime, paused: window.__seg7.media.audio.paused, timer: document.querySelector('.timer').textContent }));
  const overlay = (await p.locator('.overlay-card').innerText()).split('\n').map((x) => x.trim()).filter(Boolean);
  expect(JSON.stringify(overlay) === JSON.stringify(['Paused', 'Resume', 'Back']), 'pause screen shows only Paused / Resume / Back: ' + overlay);
  await p.waitForTimeout(300); // the sheet fades in over 0.2 s
  await shot(p, 'paused.png');
  await p.waitForTimeout(2300);
  const t1 = await p.evaluate(() => ({ t: window.__seg7.media.audio.currentTime, paused: window.__seg7.media.audio.paused, timer: document.querySelector('.timer').textContent }));
  expect(t0.paused && t1.paused && Math.abs(t1.t - t0.t) < 0.05, 'audio frozen while paused');
  const rest = await p.evaluate(() => { const f = document.querySelector('.opening .narrator-figure'); return { mouth: f.dataset.mouth, speaking: f.dataset.speaking, video: f.querySelector('video').paused }; });
  expect(rest.mouth === 'closed' && rest.speaking === 'false' && rest.video, 'paused: she rests: ' + JSON.stringify(rest));
  expect(t0.timer === full && t1.timer === full, 'the timer does not run during the opening scene: ' + JSON.stringify([full, t0.timer, t1.timer]));
  await click(p, 'Resume');
  await p.waitForFunction((from) => { const a = window.__seg7.media.audio; return !a.paused && a.currentTime > from + 0.3; }, t1.t);
  expect((await p.evaluate(() => window.__seg7.media.log)).filter((x) => x === 's72.n.intro').length === 1, 'resume does not replay the line');
  await p.waitForSelector('.opening.grow', { timeout: 40000 }); // she has finished
  await p.waitForTimeout(1200); // she steps away and the picture grows (1 s)
  const grown = await p.evaluate(() => {
    const pic = document.querySelector('.opening-pic').getBoundingClientRect(), frame = document.querySelector('.frame').getBoundingClientRect();
    const fig = document.querySelector('.opening .narrator-figure'), full = Math.min(frame.width, frame.height * 16 / 9);
    return { grow: document.querySelector('.opening').classList.contains('grow'), width: Math.round(pic.width - full), centred: Math.round(pic.left + pic.width / 2 - (frame.left + frame.width / 2)),
      goneNarrator: getComputedStyle(fig).opacity === '0', mouth: fig.dataset.mouth, timer: !!window.__seg7.runner.countdown.startedAt };
  });
  expect(grown.grow && Math.abs(grown.width) <= 1 && Math.abs(grown.centred) <= 1 && grown.goneNarrator && grown.mouth === 'closed' && grown.timer,
    'when she has finished she steps away, the picture grows to its full size and the stage time starts: ' + JSON.stringify(grown));
  await shot(p, '7.2-opening-grown.png');
  // Change of screen (by itself, a moment later): the old screen stays underneath while the new one
  // fades in, so the frame is never left showing its dark background between two pictures.
  const gap = await p.evaluate(() => new Promise((resolve) => {
    let t0 = 0, worst = 0, sawGhost = false, frames = 0; const begin = performance.now();
    const tick = () => {
      const ghost = document.querySelector('.stage-ghost');
      if (!t0 && (ghost || document.querySelector('#stage').dataset.screen === '2')) t0 = performance.now();
      if (t0) {
        const next = document.querySelector('#stage > *');
        const under = ghost ? Number(getComputedStyle(ghost).opacity) : 0;
        const over = next ? Number(getComputedStyle(next).opacity) : 0;
        sawGhost ||= !!ghost; frames++;
        worst = Math.max(worst, (1 - under) * (1 - over));
      }
      if ((t0 && performance.now() - t0 >= 900) || performance.now() - begin > 6000) resolve({ worst: Math.round(worst * 100) / 100, sawGhost, frames, left: !!document.querySelector('.stage-ghost'), screen: document.querySelector('#stage').dataset.screen });
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  expect(gap.screen === '2' && gap.sawGhost && !gap.left && gap.frames > 10 && gap.worst < 0.15, 'no dark gap between two screens: ' + JSON.stringify(gap));
  await p.waitForFunction((t) => document.querySelector('.timer').textContent !== t, full, { timeout: 5000 }); // the timer runs once the opening is over
  await p.getByRole('button', { name: 'Pause' }).click();
  const c0 = await text(p, '.timer'); await p.waitForTimeout(1500);
  expect(c0 === await text(p, '.timer'), 'countdown frozen while paused');
  await click(p, 'Back');
  await p.waitForSelector('.stop');
  expect(await p.evaluate(() => window.__seg7.media.audio.paused), 'old media stopped on navigation');
  await finish(s);
});

await step('7.1 at normal speed: one story picture dissolves into the next, with no empty frame', async () => {
  const s = await enter(browser, '7.1', '/?speech=typed');
  const p = s.page;
  await startOpening(p);
  await p.waitForSelector('.story-layer');
  const first = await p.locator('.story-img').getAttribute('src');
  await p.waitForFunction(() => document.querySelectorAll('.story-layer').length === 2, null, { timeout: 40000 }); // both pictures, mid-dissolve
  const mid = await p.evaluate(() => { const l = [...document.querySelectorAll('.story-layer')]; return { under: getComputedStyle(l[0]).opacity, over: Number(getComputedStyle(l[1]).opacity) }; });
  expect(mid.under === '1' && mid.over < 1, 'the old picture stays whole underneath while the new one fades in: ' + JSON.stringify(mid));
  await p.waitForFunction(() => document.querySelectorAll('.story-layer').length === 1);
  const after = await p.evaluate(() => ({ src: document.querySelector('.story-img').getAttribute('src'), opacity: getComputedStyle(document.querySelector('.story-layer')).opacity }));
  expect(after.src !== first && after.opacity === '1', 'the new picture is left on its own, fully shown: ' + JSON.stringify(after));
  await finish(s);
});

await step('missing media: a clip that cannot load does not trap the learner', async () => {
  const s = await open(browser, '/?speech=typed');
  await s.page.route('**/assets/audio/s72.a.fast.mp3', (r) => r.abort());
  await s.page.route('**/assets/audio/s72.n.intro.mp3', (r) => r.abort());
  await openStage(s.page, '7.2'); // from the learning path, through the launch cover
  await s.page.waitForSelector('#stage');
  await startOpening(s.page); // her clip cannot load: Start still opens
  await waitScreen(s.page, 2);
  await s.page.locator('.typed-input:visible').waitFor({ timeout: 30000 }); // fallback wait, then the turn opens
  s.errors.length = 0; // the two blocked requests are expected
  await finish(s);
});

await step('header (Segment 5): back, dots, title with Practice, pause, listen, full screen and the half-ring timer in one row inside the stage panel; Listen plays the last line again', async () => {
  const s = await enter(browser, '7.3', '/?speech=typed'); const p = s.page;
  await p.waitForFunction(() => window.__seg7.media.log.includes('s73.n.intro') && !window.__seg7.media.current, null, { timeout: 40000 });
  const before = await p.evaluate(() => window.__seg7.media.log.filter((x) => x === 's73.n.intro').length);
  await p.locator('.listen-btn').click();
  await p.waitForFunction((n) => window.__seg7.media.log.filter((x) => x === 's73.n.intro').length === n + 1, before);
  await startOpening(p);
  const bar = await p.evaluate(() => {
    const b = document.querySelector('.bar');
    const r = ['.back-btn', '.dots', '.place-name', '.pause-btn', '.listen-btn', '.fs-btn', '.timer-ring'].map((q) => b.querySelector(q)?.getBoundingClientRect());
    const mid = (x) => x.top + x.height / 2;
    return { sizes: r.map((x) => x && Math.round(x.width)), inPanel: !!b.closest('.panel'), all: r.every((x) => x && x.width > 0), oneRow: r.every((x) => x && Math.abs(mid(x) - mid(r[0])) < 12), inOrder: r.every((x, i) => i === 0 || (x && r[i - 1] && x.left >= r[i - 1].right - 1)),
      tag: !!b.querySelector('.place-name .tag-practice'), hintHidden: b.querySelector('.hint-pill')?.hidden === true };
  });
  expect(bar.inPanel && bar.all && bar.oneRow && bar.inOrder && bar.tag, 'one header row inside the panel, in the order of Segment 5: ' + JSON.stringify(bar));
  expect(bar.hintHidden, 'the Hint pill waits for a wrong try');
  expect(await p.locator('.frame .dots, .frame .pause-btn').count() === 0, 'no controls left inside the stage frame');
  await p.waitForFunction(() => parseFloat(document.querySelector('.timer-ring').style.getPropertyValue('--used')) > 0, null, { timeout: 5000 });
  const used = await p.evaluate(() => parseFloat(document.querySelector('.timer-ring').style.getPropertyValue('--used')));
  expect(used > 0 && used < 100, 'after the opening the half ring has started to fill: ' + used);
  await finish(s);
});

await step('navigation: dots go back to seen screens, progress resumes after reload, local reset', async () => {
  const s = await enter(browser, '7.4'); const p = s.page;
  await startOpening(p);
  await p.locator('.card-option[data-key="b"]').click(); await click(p, 'Next');
  await waitScreen(p, 2); await click(p, 'Next'); await waitScreen(p, 3);
  expect(await p.locator('.dot').nth(4).isDisabled(), 'cannot jump ahead');
  await p.locator('.dot').nth(0).click();
  await waitScreen(p, 1);
  await p.locator('.dot').nth(2).click();
  await waitScreen(p, 3);
  await p.goto(BASE + FAST + '#/');
  await p.waitForSelector('.stop');
  await p.locator('.stop[data-stage="7.4"]').click();
  expect((await p.locator('.path-card[data-stage="7.4"] .stage-status').innerText()).includes('Resume at screen 3 of 7'), 'resume offered');
  await p.locator('.path-card[data-stage="7.4"] .path-start').click();
  await waitScreen(p, 3);
  await p.goto(BASE + FAST + '#/');
  await click(p, 'Reset saved progress on this device');
  await p.locator('.stop[data-stage="7.4"]').click();
  expect((await p.locator('.path-card[data-stage="7.4"] .stage-status').innerText()).trim() === 'Start', 'local reset clears progress');
  await finish(s);
});

// ---------- microphone paths ----------
await step('calls: the phone rings on a handset, the call screen fills the pane, the mic stands in the centre of the picture', async () => {
  // 7.5 at normal speed with typed input: after the opening scene the handset is shown, and it rings
  const a = await enter(browser, '7.5', '/?speech=typed'); const p = a.page;
  await startOpening(p);
  await p.waitForSelector('.incoming:not([hidden]) .phone');
  expect((await text(p, '.phone-name')) === 'Delivery person', 'the handset names the caller');
  await p.waitForSelector('.call.ringing', { timeout: 60000 });
  const ring = await p.evaluate(() => ({
    buzz: getComputedStyle(document.querySelector('.phone')).animationName,
    pulse: getComputedStyle(document.querySelector('.ring-pulse')).animationName,
    accept: getComputedStyle(document.querySelector('.phone-btn.accept')).animationName,
  }));
  expect(ring.buzz === 'phone-buzz' && ring.pulse === 'ring-pulse' && ring.accept === 'accept-call', 'the handset buzzes, rings pulse and the green button moves: ' + JSON.stringify(ring));
  await p.waitForSelector('.call.connected', { timeout: 30000 });
  await p.waitForSelector('.incoming', { state: 'hidden' });
  const fill = await p.evaluate(() => {
    const c = document.querySelector('.call.full').getBoundingClientRect(), v = document.querySelector('.pane-visual').getBoundingClientRect();
    const sp = document.querySelector('.split'), f = sp.getBoundingClientRect(), cs = getComputedStyle(sp), px = (k) => parseFloat(cs[k]);
    const inner = { w: f.width - px('paddingLeft') - px('paddingRight'), h: f.height - px('paddingTop') - px('paddingBottom') };
    return { call: Math.abs(c.width - v.width) <= 1 && Math.abs(c.height - v.height) <= 1, frame: Math.abs(v.width - inner.w) <= 1 && Math.abs(v.height - inner.h) <= 1 };
  });
  expect(fill.call && fill.frame, 'the call screen covers the whole picture card, which has the frame to itself: ' + JSON.stringify(fill));
  await finish(a);

  // 7.3 with the fake microphone: the mic is on the picture, in its centre, not in the side panel
  const b = await enter(browser, '7.3', '/?fast=1', { permissions: ['microphone'] }); const q = b.page;
  if ((await q.evaluate(() => window.__seg7.speech.mode())) === 'record') {
    await startOpening(q);
    await q.waitForSelector('.mic.listening');
    const at = await q.evaluate(() => {
      const m = document.querySelector('.mic').getBoundingClientRect(), v = document.querySelector('.pane-visual').getBoundingClientRect();
      const pic = document.querySelector('.call-face').getBoundingClientRect();
      return {
        onPicture: !!document.querySelector('.pane-visual > .mic-stage .mic'), inPanel: !!document.querySelector('.pane-panel .mic'),
        dx: Math.round(m.left + m.width / 2 - (v.left + v.width / 2)), dy: Math.round(m.top + m.height / 2 - (v.top + v.height / 2)),
        covers: Math.abs(pic.width - v.width) <= 1 && Math.abs(pic.height - v.height) <= 1,
        status: document.querySelector('.mic-stage .mic-status').textContent,
      };
    });
    expect(at.onPicture && !at.inPanel && Math.abs(at.dx) <= 3 && Math.abs(at.dy) <= 40 && at.covers && at.status.startsWith('Listening'), 'mic in the centre of the picture: ' + JSON.stringify(at));
    await q.waitForTimeout(1500); // long enough to count as speech from the fake microphone
    await q.locator('.mic-done').click();
    await q.waitForFunction(() => document.querySelector('.pane-panel .mic-status')?.textContent.includes('Now type what you said'));
    expect(await q.locator('.mic-stage').isHidden(), 'the mic leaves the picture when the learner types');
  }
  await finish(b);
});

await step('testing menu (dev-menu folder): hamburger in the bottom left corner, marks the page you are on, jumps to any page, closes on a choice or an outside click', async () => {
  // without the folder (its script answered with an empty file) the app has no menu and no errors
  const none = await open(browser, '/?fast=1'); await none.page.waitForSelector('.stop');
  expect(await none.page.locator('.dev-menu').count() === 0, 'no testing menu without the dev-menu folder');
  await finish(none);

  const a = await open(browser, '/?fast=1', { devMenu: true }); const p = a.page;
  await p.waitForSelector('.stop');
  const burger = p.locator('.dev-menu-button'), panel = p.locator('.dev-menu-panel');
  await burger.waitFor({ state: 'visible' });
  const box = await burger.boundingBox();
  const vh = await p.evaluate(() => window.innerHeight);
  expect(box.x < 40 && box.y + box.height >= vh - 40 && box.y + box.height <= vh, 'the button is in the bottom left corner: ' + JSON.stringify(box));
  expect(!(await panel.isVisible()) && await burger.getAttribute('aria-expanded') === 'false', 'closed to begin with');
  await burger.click();
  expect(await panel.isVisible() && await burger.getAttribute('aria-expanded') === 'true', 'the button opens the menu');
  expect(await p.locator('.dev-menu-item').count() === 39, 'the learning path and one item per page of the seven stages');
  const active = () => p.locator('.dev-menu-item.active').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label') || e.textContent.trim()));
  expect((await active()).join() === 'Learning path' && await p.locator('.dev-menu-item[aria-current="page"]').count() === 1, 'the page you are on is marked: ' + await active());
  // choose a page of a stage never opened: the app goes there and the menu closes
  await p.locator('.dev-menu-stage[data-stage="7.5"] .dev-menu-item').nth(2).click();
  await waitScreen(p, 3);
  expect((await p.evaluate(() => location.hash)) === '#/stage/7.5', 'jumped to stage 7.5');
  await p.waitForSelector('.diagram.shop');
  expect(!(await panel.isVisible()), 'choosing a page closes the menu');
  const back = await p.locator('.back-btn').boundingBox(), b2 = await burger.boundingBox();
  expect(b2.y >= back.y + back.height, 'the button does not cover "Back": ' + JSON.stringify([b2, back]));
  await burger.click();
  expect((await active()).join() === '7.5, page 3: Part B: charger', 'the new page is marked: ' + await active());
  expect(await p.locator('.dev-menu-stage.active').getAttribute('data-stage') === '7.5', 'and so is its stage');
  // a click outside closes it, and so does Esc
  await p.mouse.click(900, 500);
  expect(!(await panel.isVisible()), 'a click outside closes the menu');
  await burger.click(); await p.keyboard.press('Escape');
  expect(!(await panel.isVisible()), 'Esc closes the menu');
  await burger.click(); await burger.click();
  expect(!(await panel.isVisible()), 'the button closes it too');
  // inside the same stage, then one page at a time across stages
  await burger.click();
  await p.locator('.dev-menu-stage[data-stage="7.5"] .dev-menu-item').nth(0).click();
  await waitScreen(p, 1);
  await p.keyboard.press('Alt+ArrowLeft'); // one page back: the last page of 7.4
  await p.waitForFunction(() => location.hash === '#/stage/7.4' && document.querySelector('#stage')?.dataset.screen === '7');
  await p.keyboard.press('Alt+ArrowRight'); await p.keyboard.press('Alt+ArrowRight');
  await p.waitForFunction(() => location.hash === '#/stage/7.5' && document.querySelector('#stage')?.dataset.screen === '2');
  await burger.click();
  await p.locator('.dev-menu-home').click();
  await p.waitForSelector('.stop');
  expect((await p.evaluate(() => location.hash)) === '#/' && !(await panel.isVisible()), '"Learning path" goes back to the path');
  await finish(a);

  // a phone: the button, "Back" and the list all fit
  const m = await open(browser, '/?fast=1#/stage/7.2', { devMenu: true, viewport: { width: 390, height: 844 } }); const q = m.page;
  await q.waitForSelector('#stage'); await q.locator('.dev-menu-button').waitFor({ state: 'visible' });
  const mb = await q.locator('.dev-menu-button').boundingBox(), mback = await q.locator('.back-btn').boundingBox();
  expect(mb.y >= mback.y + mback.height, 'phone: the button does not cover "Back"');
  await q.locator('.dev-menu-button').click();
  const mp = await q.locator('.dev-menu-panel').boundingBox();
  expect(mp.x >= 0 && mp.x + mp.width <= 390 && mp.y + mp.height <= 844, 'phone: the list fits the screen: ' + JSON.stringify(mp));
  expect(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'phone: no sideways scrolling');
  await shot(q, 'dev-menu-phone.png');
  await finish(m);
});

await step('microphone (fake device), no on-device recognition: records locally, learner types, Hear yourself plays the recording', async () => {
  const s = await enter(browser, '7.5', '/?fast=1', { permissions: ['microphone'] }); const p = s.page;
  const caps = await p.evaluate(() => ({ ...window.__seg7.speech.caps, mode: window.__seg7.speech.mode() }));
  expect(caps.stt !== 'available' ? caps.mode === 'record' : caps.mode === 'stt', 'mode follows the capability check: ' + JSON.stringify(caps));
  if (caps.mode !== 'record') return;
  await startOpening(p);
  await p.locator('.card-option[data-key="b"]').click(); await click(p, 'Continue'); await click(p, 'Next');
  await waitScreen(p, 3);
  const mic = p.locator('.mic');
  await mic.waitFor({ state: 'visible' });
  const spot = await p.evaluate(() => {
    const m = document.querySelector('.mic').getBoundingClientRect(), v = document.querySelector('.pane-visual').getBoundingClientRect(), d = document.querySelector('.diagram').getBoundingClientRect();
    return { inPanel: !!document.querySelector('.pane-panel .mic'), dx: Math.round(m.left + m.width / 2 - (v.left + v.width / 2)), clearOfDiagram: m.top >= d.bottom };
  });
  expect(!spot.inPanel && Math.abs(spot.dx) <= 3 && spot.clearOfDiagram, 'the mic is centred under the diagram, not in the side panel and not over the diagram: ' + JSON.stringify(spot));
  expect((await text(p, '.mode-note')).includes('On-device speech recognition is not available'), 'typed step is labelled, not passed off as speech recognition');
  await mic.click();
  await p.waitForSelector('.mic.listening');
  await p.waitForTimeout(1500);
  await mic.click(); // finish early
  await p.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('Now type what you said'));
  expect(await p.evaluate(() => window.__seg7.speech.active === null), 'microphone released after the capture');
  await say(p, S75.partB.modelTexts[0]);
  await p.waitForSelector('.heard .checks');
  expect(await btn(p, '▶ Hear yourself').isEnabled(), 'a local recording exists');
  await click(p, '▶ Hear yourself');
  expect((await p.evaluate(() => window.__seg7.media.log)).includes('blob'), 'recording replayed from memory');
  // pause while the mic is open: the capture is dropped and is not an attempt
  await click(p, 'Try again');
  await mic.click(); await p.waitForSelector('.mic.listening');
  await p.getByRole('button', { name: 'Pause' }).click();
  expect(await p.evaluate(() => window.__seg7.speech.active === null), 'microphone closed on pause');
  await click(p, 'Resume');
  await p.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('Tap the mic and speak.'));
  await finish(s);
});

await step('7.5 offers a typing option next to the mic', async () => {
  const s = await enter(browser, '7.5', '/?fast=1', { permissions: ['microphone'] }); const p = s.page;
  await startOpening(p);
  await p.locator('.card-option[data-key="b"]').click(); await click(p, 'Continue'); await click(p, 'Next');
  await waitScreen(p, 3);
  await click(p, 'Type instead');
  await say(p, S75.partB.modelTexts[0]);
  await p.waitForSelector('.heard .checks');
  expect(await marks(p) === '✓✓✓', 'typed reply is checked the same way');
  await finish(s);
});

await step('7.6 answers: the question card holds the instruction; the mic stands in the visual card under the two ideas', async () => {
  const s = await enter(browser, '7.6', '/?fast=1', { permissions: ['microphone'] }); const p = s.page;
  await p.evaluate(() => window.__seg7.jump('7.6', 2));
  await waitScreen(p, 3);
  const mic = p.locator('.mic');
  await mic.waitFor({ state: 'visible' });
  if (await p.evaluate(() => window.__seg7.speech.mode()) !== 'record') { await finish(s); return; }
  const flat = (t) => t.replace(/[‘’\s]/g, '');
  const ready = await p.evaluate(() => {
    const c = (el) => { const r = el.getBoundingClientRect(); return r.left + r.width / 2; };
    const vis = document.querySelector('.pane-visual'), m = document.querySelector('.mic'), cards = document.querySelector('.idea-cards');
    return {
      dx: Math.round(c(m) - c(vis)), below: m.getBoundingClientRect().top >= cards.getBoundingClientRect().bottom, onPicture: !!document.querySelector('.pane-visual .mic'),
      panel: !document.querySelector('.pane-panel .bubble-panel').hidden, task: document.querySelector('.panel > .instr .answer-task')?.textContent || '',
      chips: [...document.querySelectorAll('.panel > .instr .answer-how .join-chip')].map((e) => e.textContent).join(','),
      ask: document.querySelector('.ask-bubble').textContent, bars: document.querySelectorAll('.pane-visual .subtitles').length,
    };
  });
  expect(Math.abs(ready.dx) <= 3 && ready.below && ready.onPicture, 'the mic is in the centre of the visual card, under the two ideas: ' + JSON.stringify(ready));
  expect(ready.panel && flat(ready.task) === flat(S76.task2.instruction), 'the instruction bar on top holds the instruction, in its words: ' + ready.task);
  expect(ready.chips === 'and,but,because', 'the three joining words are shown as chips: ' + ready.chips);
  expect(ready.ask.includes(S76.task2.cards[0].questionText) && ready.bars === 0, 'Sana’s question is a chat message, not a subtitle bar');
  expect(await p.locator('.idea-card').count() === 2, 'two idea cards');
  expect(await btn(p, 'Type instead').isVisible() && await p.locator('.pane-panel .mode-note').isVisible(), 'Type instead and the recording note are in the question card');
  const before = await mic.boundingBox();
  await mic.click();
  await p.waitForSelector('.mic.listening');
  const during = await mic.boundingBox();
  expect(Math.abs(before.y - during.y) < 1, `the mic does not move when listening starts: ${before.y} → ${during.y}`);
  await p.waitForTimeout(1500);
  await mic.click();
  await p.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('Now type what you said'));
  expect(await p.locator('.pane-panel .typed-input').isVisible() && await p.locator('.pane-panel .mic-status').isVisible(), 'the typing box is in the question card, under the instruction');
  expect(!(await mic.isVisible()), 'the mic leaves while the learner types');
  await say(p, S76.task2.cards[0].modelTexts[0]);
  await p.waitForSelector('.heard .checks');
  expect(!(await marks(p)).includes('✗'), 'a model answer is accepted: ' + await marks(p));
  await click(p, 'Next');
  await waitScreen(p, 4);
  await mic.waitFor({ state: 'visible' });
  expect(!(await p.locator('.pane-panel .typed-input').isVisible()), 'the next answer starts with the mic again');
  await finish(s);
});

let cloudPosts = 0;
await step('speech check (stand-in service): the recording is sent as WAV, comes back as words, and “clear” and “polite” lines are added', async () => {
  const model = S72.scenes.A.modelTexts[0];
  const clear = (t) => t.replace(/[^a-z ]/gi, '').toLowerCase().split(' ').map((word) => ({ word, accuracy: 95, error: 'None' }));
  const answers = [
    { status: 200, json: { status: 'heard', text: model, words: clear(model).map((w) => (w.word === 'slowly' ? { ...w, accuracy: 48, error: 'Mispronunciation' } : w)) } },
    { status: 200, json: { status: 'heard', text: 'Shut up and speak slowly.', words: clear('Shut up and speak slowly') } },
  ];
  const sent = [];
  const service = async (route) => {
    const req = route.request(), body = req.postDataBuffer();
    sent.push({ method: req.method(), type: req.headers()['content-type'], head: body?.subarray(0, 4).toString('latin1'), size: body?.length || 0 });
    cloudPosts++;
    await route.fulfill(answers.shift() || { status: 502, json: { status: 'error' } });
  };
  const s = await enter(browser, '7.2', '/?fast=1', { permissions: ['microphone'], cloud: service }); const p = s.page;
  expect(await p.evaluate(() => window.__seg7.speech.mode()) === 'cloud', 'with a key on the server the mode is the speech check');
  await startOpening(p);
  await waitScreen(p, 2);
  const mic = p.locator('.mic');
  const speak = async () => { await mic.waitFor({ state: 'visible' }); await mic.click(); await p.waitForSelector('.mic.listening'); await p.waitForTimeout(1500); await mic.click(); };
  await mic.waitFor({ state: 'visible' });
  expect((await text(p, '.mode-note')).includes('sent to a speech service (Microsoft Azure)'), 'the learner is told that the voice is sent: ' + await text(p, '.mode-note'));
  expect(sent.length === 0, 'nothing is sent before the learner speaks');
  await speak();
  await p.waitForSelector('.heard .checks');
  expect(sent.length === 1 && sent[0].method === 'POST' && sent[0].head === 'RIFF' && sent[0].size > 16000 && /audio\/wav/.test(sent[0].type), 'one recording was posted as WAV: ' + JSON.stringify(sent));
  expect(!(await p.locator('.typed-input').isVisible()), 'the learner did not have to type what was said');
  expect((await text(p, '.you-said')).includes(model), 'the words that came back are shown: ' + await text(p, '.you-said'));
  expect(await marks(p) === '✓✓✓✗', 'the three checks of the turn, then “clear” (the turn already checks polite words, so that is not said twice): ' + await marks(p));
  const lines1 = await text(p, '.heard .check-text');
  expect(lines1.includes('Not clear: ‘slowly’. Say it again, slowly.') && !lines1.includes('Your words were polite.'), lines1);
  expect(!(await text(p, '.heard')).includes('Well done'), 'no “well done” line beside a ✗');
  expect(!/\d/.test(lines1.split('|').slice(3).join('')), 'no score is shown');
  expect(await btn(p, '▶ Hear yourself').isEnabled(), 'the recording can still be replayed');
  await click(p, 'Try again');
  await speak();
  await p.waitForFunction(() => document.querySelector('.you-said')?.textContent.includes('Shut up'));
  const lines2 = await text(p, '.heard .check-text');
  expect(lines2.includes('You said it clearly.') && lines2.includes('‘Shut up’ is not polite. Say it kindly.'), lines2);
  await finish(s);

  // the service does not answer: the learner types what was said, as without the speech check
  const t = await enter(browser, '7.6', '/?fast=1', { permissions: ['microphone'], cloud: service }); const q = t.page;
  await q.evaluate(() => window.__seg7.jump('7.6', 2));
  await waitScreen(q, 3);
  const mic2 = q.locator('.mic');
  await mic2.waitFor({ state: 'visible' }); await mic2.click(); await q.waitForSelector('.mic.listening'); await q.waitForTimeout(1500); await mic2.click();
  await q.waitForFunction(() => document.querySelector('.mic-status')?.textContent.includes('Now type what you said'));
  expect((await text(q, '.mode-note')).includes('The speech service did not answer'), 'the learner is told why: ' + await text(q, '.mode-note'));
  await say(q, S76.task2.cards[0].modelTexts[0]);
  await q.waitForSelector('.heard .checks');
  expect(!(await marks(q)).includes('✗') && !(await text(q, '.heard .check-text')).includes('clearly'), 'typed words are checked; nothing is said about clarity');
  const real = t.errors.filter((e) => !e.includes('502')); // the browser logs the stand-in's 502 itself
  t.errors.length = 0; t.errors.push(...real);
  await finish(t);
});

const denied = await launch({ mic: 'real' });
await step('microphone blocked: falls back to the labelled typed rehearsal', async () => {
  const s = await open(denied, '/?fast=1#/stage/7.2'); const p = s.page;
  await s.context.clearPermissions();
  await startOpening(p);
  await waitScreen(p, 2);
  await p.locator('.mic, .typed-input').first().waitFor({ state: 'visible' });
  if (await p.locator('.mic').isVisible()) await p.locator('.mic').click();
  await p.locator('.typed-input:visible').waitFor({ timeout: 15000 });
  expect((await text(p, '.mode-note')).includes('microphone is blocked or not available'), 'blocked-mic note: ' + await text(p, '.mode-note'));
  await say(p, 'Sorry, could you please speak a bit slowly?');
  await p.waitForSelector('.heard .checks');
  expect(await btn(p, '▶ Hear yourself').isDisabled(), 'no recording to hear when typed');
  s.errors.length = 0;
  await finish(s);
});
await denied.close();

// ---------- responsive ----------
await step('mobile 390×844: every stage stacks without horizontal overflow, and the frame stays inside the panel', async () => {
  for (const id of ['7.1', '7.2', '7.3', '7.4', '7.5', '7.6', '7.7']) {
    const s = await enter(browser, id, FAST, { viewport: { width: 390, height: 844 } }); const p = s.page;
    await p.waitForTimeout(700);
    const over = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const inside = await p.evaluate(() => { const f = document.querySelector('.frame').getBoundingClientRect(), pn = document.querySelector('.panel').getBoundingClientRect(); return f.left >= pn.left - 1 && f.right <= pn.right + 1; });
    await shot(p, `mobile-${id}.png`);
    expect(over <= 1, `${id}: horizontal overflow of ${over}px`);
    expect(inside, `${id}: the stage frame fits inside the panel (a long title must not widen it)`);
    await finish(s);
  }
  const s = await open(browser, FAST, { viewport: { width: 390, height: 844 } });
  await s.page.waitForSelector('.stop');
  await shot(s.page, 'mobile-menu.png', true);
  await finish(s);
});

// ---------- privacy ----------
await step('privacy: every request goes to the local server; the only one that is not a GET is the recording, and only in the speech-check test', async () => {
  const origin = new URL(BASE).origin;
  const outside = allRequests.filter((r) => !r.url.startsWith(origin) && !r.url.startsWith('blob:') && !r.url.startsWith('data:'));
  const posted = allRequests.filter((r) => r.method === 'POST' && r.url === origin + '/api/speech-check');
  const writes = allRequests.filter((r) => r.method !== 'GET' && !posted.includes(r));
  expect(posted.length === cloudPosts && cloudPosts === 3, `recordings posted: ${posted.length}, in the speech-check test: ${cloudPosts}`);
  expect(allRequests.length > 200, 'requests were recorded: ' + allRequests.length);
  expect(outside.length === 0, 'off-device requests: ' + outside.map((r) => r.url).slice(0, 5).join(', '));
  expect(writes.length === 0, 'non-GET requests: ' + writes.map((r) => r.method + ' ' + r.url).slice(0, 5).join(', '));
});

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
