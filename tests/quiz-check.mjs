// Headless check of the quiz on a phone: plays a whole round against a running dev server (npm run dev -- --port 5174).
// HG_SHOTS=<folder> saves pictures.
import { launch } from './browser.mjs';
const URL = process.env.HG_URL || 'http://localhost:5174/';
const shotDir = process.env.HG_SHOTS;
const browser = await launch();
const errors = [];
let fail = 0;
const check = (ok, msg) => { if (!ok) fail++; console.log(ok ? 'PASS' : 'FAIL', msg); };
const W = 390, H = 800;

const page = await browser.newPage({ viewport: { width: W, height: H }, hasTouch: true, isMobile: true });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(URL + '#1250/40,45,2.6');
await page.waitForFunction(() => window.hg?.globe.map.loaded());

const shot = (name) => shotDir && page.screenshot({ path: `${shotDir}/quiz-${name}.png` });
/** Not page.tap(): it waits for still frames, which take long while the map draws in software. */
const press = (sel) => page.evaluate((s) => document.querySelector(s).click(), sel);
const shown = (sel) => page.evaluate((s) => document.querySelector(s).offsetHeight > 0, sel);
const settled = () => page.waitForFunction(() => window.hg.quizReady() && !window.hg.globe.map.isMoving()).then(() => page.waitForTimeout(400));
const view = () => page.evaluate(() => {
  const m = window.hg.globe.map, c = m.getCenter();
  return {
    date: document.getElementById('date-input').value, file: window.hg.pick().file, at: [c.lng, c.lat].map((x) => x.toFixed(2)).join(), zoom: m.getZoom().toFixed(2),
    names: m.getLayoutProperty('labels', 'visibility') !== 'none', capitals: m.getLayoutProperty('capitals', 'visibility') !== 'none',
    pins: m.getSource('tour-places').serialize().data.features.length, outline: window.hg.globe.hlIds.length, events: JSON.stringify(m.getFilter('events')),
    padding: JSON.stringify(m.getPadding()), hash: location.hash.split('/')[0], proj: m.getProjection()?.type ?? 'globe',
  };
});
/** Every button of this kind can be reached by a thumb: in the lower half, big enough, not covered. */
const thumb = (sel) => page.evaluate(([s, h]) => [...document.querySelectorAll(s)].every((b) => {
  const r = b.getBoundingClientRect();
  return r.top > h / 2 && r.bottom <= h && r.left >= 0 && r.right <= innerWidth && r.height >= 48 && b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
}), [sel, H]);

await page.waitForFunction(() => JSON.stringify(window.hg.globe.map.getFilter('events')) !== '["boolean",false]');
const before = await view();
await press('#quiz-btn');
await page.waitForFunction(() => window.hg.quiz());

let right = 0;
for (let i = 0; i < 5; i++) {
  await settled();
  const q = await page.evaluate(() => window.hg.quiz());
  const v = await view();
  check(q.index === i && q.asking && q.options.length === 4 && q.options.includes(q.answer), `question ${i + 1}: four answers, one of them right`);
  check(!v.names && !v.capitals && v.pins === 1 && !v.outline && v.events === '["boolean",false]', `question ${i + 1}: a pin, and nothing on the map that tells`);
  check(await thumb('.quiz-options button'), `question ${i + 1}: every answer is under the thumb`);
  if (!i) {
    await shot('question');
    await page.touchscreen.tap(W / 2, 240);
    await page.waitForTimeout(500);
    check((await shown('#view-quiz')) && !(await shown('#panel-body')), 'tapping the map does not tell who it is');
    check(!(await shown('.timebar')) && !(await shown('.top-actions')), 'the date bar and the top buttons are away');
  }
  const wrong = i % 2 === 1;
  const pick = q.options.findIndex((o) => (o === q.answer) !== wrong);
  await press(`[data-option="${pick}"]`);
  await settled();
  const text = await page.evaluate(() => document.querySelector('.quiz-body').innerText);
  const w = await view();
  check(text.includes(q.answer) && w.names && w.outline === 1, `answer ${i + 1}: says ${q.answer}, with the names and its outline`);
  if (wrong) check(text.includes(`Not ${q.options[pick]}`) && /nearest land was about|ruled here (later|earlier)/.test(text), `answer ${i + 1}: explains the wrong one (${text.split('\n').filter(Boolean)[1]})`);
  else right++;
  check(await thumb('.quiz-nav button'), `answer ${i + 1}: Next is under the thumb`);
  if (i < 2) await shot(wrong ? 'wrong' : 'right');
  if (i === 1) {
    // Look around: the date bar is there, moves time, and the strip leads back to the answer.
    await press('[data-do=look]');
    await page.waitForTimeout(600);
    check((await shown('.timebar')) && (await shown('#quiz-reopen')) && !(await shown('#panel')), 'looking around has the date bar and a way back');
    await shot('look');
    const was = (await view()).date;
    await press('#next');
    await page.waitForFunction((d) => document.getElementById('date-input').value !== d, was);
    await press('#quiz-reopen');
    await page.waitForFunction((d) => document.getElementById('date-input').value === d && window.hg.globe.hlIds.length === 1, was);
    check((await shown('.quiz-nav')) && !(await shown('.timebar')), 'back to the quiz: the same answer, on its own date');
  }
  await press('[data-do=next]');
}
const score = await page.evaluate(() => document.querySelector('.quiz-body h2').textContent);
check(score === `${right} of 5 right`, `the score is right (${score})`);
check(await page.evaluate((n) => JSON.parse(localStorage.getItem('hg-quiz')).best === n, right), 'the best score is kept on the device');
await page.waitForTimeout(500);
await shot('score');
await press('[data-do=again]');
await settled();
check((await page.evaluate(() => window.hg.quiz())).index === 0, 'another round starts');

// Out in the middle of a question: everything as it was.
await press('#panel-close');
await page.waitForFunction(() => !window.hg.quiz() && !window.hg.globe.map.isMoving());
await page.waitForTimeout(1200);
const after = await view();
check(JSON.stringify(after) === JSON.stringify(before), `leaving puts the map back as it was${JSON.stringify(after) === JSON.stringify(before) ? '' : `\n  ${JSON.stringify(before)}\n  ${JSON.stringify(after)}`}`);
check((await shown('.timebar')) && (await shown('.top-actions')) && !(await shown('#panel')), 'and the controls');

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
console.log(fail ? `${fail} FAILED` : 'ALL PASS');
process.exit(fail ? 1 : 0);
