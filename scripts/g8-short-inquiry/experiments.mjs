import assert from 'node:assert/strict';
import { openShortFlow } from './flow-fixture.mjs';

// Independent expected readings from the original assessment tables.
const cases = {
  drone: [100, 200, 300].flatMap((height, row) => [8, 24, 50].map((focalLength, col) => ({
    params: { height, focalLength },
    result: { gsd: [[3.01, 1, 0.48], [6.03, 2.01, 0.96], [9.04, 3.01, 1.45]][row][col] },
  }))),
  mikania: [
    [0, 45, 68, 72, 75, 78, 78],
    [0, 15, 30, 40, 50, 55, 60],
    [0, 10, 22, 35, 45, 50, 55],
  ].flatMap((values, row) => values.map((rate, col) => ({
    params: { concentration: row * 5, days: col + 1 },
    result: { germinationRate: rate, sproutedCount: rate },
  }))),
  pv: [[20, 2.09, 2.37], [50, 2.25, 2.62], [100, 1.66, 2.77]].map(([height, withPanel, noPanel]) => ({
    params: { height }, result: { withPanel, noPanel },
  })),
};

async function change(page, id, target) {
  const control = '[data-experiment-param="' + id + '"]';
  for (let i = 0; i < 8; i++) {
    const current = await page.evaluate(selector => {
      const el = document.querySelector(selector);
      return { value: Number(el.dataset.paramValue), buttons: !!el.querySelector('[data-value]') };
    }, control);
    if (current.value === target) return;
    const selector = current.buttons ? '[data-value="' + target + '"]'
      : '[data-action="' + (target > current.value ? 'increase' : 'decrease') + '"]';
    await page.click(control + ' ' + selector);
  }
  assert.fail('Parameter could not be set: ' + id);
}

const next = '[data-testid="frame-next-button"]';
const run = '[data-action="run"]';
const phase = (page, renderer) =>
  page.waitForSelector('[data-phase="' + renderer + '"]', { state: 'visible', timeout: 12000 });

async function measure(page, sample, count, loseContext) {
  for (const [id, value] of Object.entries(sample.params)) await change(page, id, value);
  await page.click(run);
  if (loseContext) {
    await page.evaluate(() => {
      const canvas = document.querySelector('[data-renderer="3d"] canvas');
      const ext = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();
      else canvas.dispatchEvent(new Event('webglcontextlost'));
    });
    await phase(page, 'svg');
  }
  await page.waitForSelector('[data-run-count="' + count + '"][data-busy="false"]', { timeout: 8000 });
  const reading = await page.evaluate(() => document.querySelector('[data-experiment-result]').innerText);
  const values = (reading.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  const expected = sample.result;
  assert.deepEqual(values, 'germinationRate' in expected ? [expected.germinationRate] : Object.values(expected));
  if ('gsd' in expected) assert.ok(reading.includes(expected.gsd.toFixed(2)));
  return reading;
}

export async function checkExperiment(page, name, { renderer, subPage = 4, loseContext = false, all = false }) {
  await openShortFlow(page, { order: [name], page: subPage, renderer });
  await phase(page, renderer);
  if (name !== 'mikania') assert.equal(await page.evaluate(sel => document.querySelector(sel).disabled, run), true);
  const samples = all ? cases[name] : [cases[name][name === 'drone' ? 1 : name === 'mikania' ? 3 : 0]];
  const readings = [];
  for (const [i, sample] of samples.entries()) {
    if (i && name === 'drone') await page.waitForTimeout(550); // respect the click debounce
    readings.push(await measure(page, sample, i + 1, loseContext && i === 0));
    assert.equal(await page.evaluate(() => document.querySelector('[data-renderer]').dataset.renderer),
      loseContext ? 'svg' : renderer);
  }
  if (subPage !== 4) await page.click('input[type="radio"][value="A"]');
  await page.click(next);
  await page.waitForSelector('[data-sub-page="' + (subPage + 1) + '"]', { timeout: 10000 });
  const { errors, marks } = await page.evaluate(() => window.shortTest);
  assert.deepEqual(errors, []);
  assert.equal(marks.length, 1);
  assert.equal(marks[0].credentials, 'include');
  const mark = JSON.parse(marks[0].mark);
  assert.equal(mark.pageNumber, '1.0' + subPage);
  const runs = mark.operationList.filter(op => op.eventType === 'EXECUTE_EXP');
  assert.equal(runs.length, samples.length);
  for (const [i, op] of runs.entries()) {
    const meta = op.value.metadata;
    assert.equal(meta.run_seq, i + 1);
    assert.deepEqual(meta.param_snapshot, samples[i].params);
    assert.deepEqual(meta.result_snapshot, samples[i].result);
  }
  return {
    readings,
    events: mark.operationList.map(op => op.eventType).filter(type =>
      ['SET_EXP_PARAM', 'EXECUTE_EXP', 'RESET_EXP', 'SELECT_ANSWER', 'SUBMIT_ATTEMPT'].includes(type)),
    answers: mark.answerList.map(a => ({ ...a, value: a.value.replace(/"timestamp":"[^"]+"/g, '"timestamp":"time"') })),
  };
}
