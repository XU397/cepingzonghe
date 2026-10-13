/**
 * HCI-CP-13 shared run helpers (page-type rename + banana identity re-run).
 *
 * Built on the committed CP-12 driver library (cp12-playwright-lib.mjs --
 * login/upstream observer/submitAndWait machinery unchanged); adds the
 * generic drivers the three science-inquiry modules share after the
 * declarative migration:
 * - runSharedExperiment: drives DeclarativeExperimentPanel (+/- param,
 *   run, reset, run again -- emits SET_EXP_PARAM/EXECUTE_EXP/RESET_EXP);
 * - answerFirstRadioPerGroup / fillAllTextareas: generic science-inquiry
 *   page actions (analysis radios, design/evaluation textareas);
 * - answerLikertGroups: questionnaire Likert tables (one radio per group).
 *
 * Usage: imported by scripts/integration/cp13-run-<module>.mjs.
 */
import fs from 'fs';
import path from 'path';
import { sleep } from './cp12-playwright-lib.mjs';

export async function fillAllTextareas(page, texts) {
  const tas = page.locator('textarea:visible');
  const n = await tas.count();
  for (let i = 0; i < n; i++) {
    await tas.nth(i).click();
    await tas.nth(i).fill(texts[i % texts.length]);
    await tas.nth(i).blur();
  }
  return n;
}

/** First answerable option on an analysis single-choice page.
 * DeclarativeSingleChoice renders a native radio visually restyled (the
 * input itself is often not :visible), so click the visible option label
 * first and fall back to force-clicking the input. */
export async function answerFirstRadio(page) {
  const label = page.locator('ul[class*="optionList"] li label:visible').first();
  if (await label.count()) {
    await label.click();
    await sleep(300);
    return true;
  }
  const radios = page.locator('input[type="radio"]');
  const n = await radios.count();
  for (let i = 0; i < n; i++) {
    if (await radios.nth(i).isEnabled()) {
      await radios.nth(i).click({ force: true });
      await sleep(300);
      return true;
    }
  }
  return false;
}

/**
 * Shared experiment panel driver. Reads the first param label from the DOM,
 * then: round1 run -> increase param twice -> run -> reset -> run.
 * Mirrors the CP-12 honey run shape (SET_EXP_PARAM/EXECUTE_EXP/RESET_EXP chains).
 */
export async function runSharedExperiment(page, { labelFallback = '参数' } = {}) {
  const paramLabel = await page
    .locator('[data-experiment-param] .paramLabel')
    .first()
    .innerText()
    .then(t => t.trim())
    .catch(() => labelFallback);
  const runBtn = page
    .locator(
      'button:has-text("开始实验"), button:has-text("计时开始"), button:has-text("运行"), [data-experiment-run]'
    )
    .first();
  const resetBtn = page.locator('button:has-text("重置")').first();
  const inc = page.locator(`button[aria-label="增加${paramLabel}"]`).first();
  const dec = page.locator(`button[aria-label="减少${paramLabel}"]`).first();

  await runBtn.waitFor({ state: 'visible', timeout: 15000 });
  // round 1: initial params
  await runBtn.click();
  await sleep(4500);
  // round 2: raise the parameter twice, run again
  if (await inc.count()) {
    await inc.click();
    await sleep(400);
    await inc.click();
    await sleep(400);
  }
  await runBtn.click();
  await sleep(4500);
  // reset, then run once more (RESET_EXP + re-run)
  if (await resetBtn.count()) {
    await resetBtn.click();
    await sleep(800);
    await runBtn.click();
    await sleep(4500);
  }
  // also exercise the decrease button once for param boundary coverage
  if (await dec.count()) {
    await dec.click().catch(() => {});
    await sleep(300);
  }
  return paramLabel;
}

/**
 * Questionnaire Likert driver: click one radio per radio-group (name attr),
 * filling any visible textareas afterwards. Handles both the table mode and
 * the card mode of LikertScale.
 */
export async function answerLikertGroups(page, { optionIndex = 1 } = {}) {
  // LikertScale radios are visually restyled (inputs hidden by CSS), so
  // collect group names from ALL radios and force-click the chosen option.
  const names = await page.locator('input[type="radio"]').evaluateAll(radios =>
    [...new Set(radios.map(r => r.name).filter(Boolean))]
  );
  for (const name of names) {
    // click the wrapping label (visible) -- it forwards the click to the
    // hidden radio input naturally; direct input clicks are rejected as
    // "not visible" when the input is display:none.
    const labels = page.locator(`label:has(input[type="radio"][name="${name}"])`);
    const inputs = page.locator(`input[type="radio"][name="${name}"]`);
    const count = await inputs.count();
    const idx = Math.min(optionIndex, count - 1);
    if (count > 0) {
      const labelCount = await labels.count();
      if (labelCount === count) {
        await labels.nth(idx).click();
      } else {
        await inputs.nth(idx).evaluate(el => el.click());
      }
      await sleep(150);
    }
  }
  await fillAllTextareas(page, ['能够独立完成，遇到困难时会先自己尝试再请教同学或老师']);
  return names.length;
}

/** Standard snapshot helper, matching CP-12 scripts. */
export function makeSnap(page, outDir) {
  const pagesDir = path.join(outDir, 'pages');
  return async name => {
    try {
      fs.mkdirSync(pagesDir, { recursive: true });
      fs.writeFileSync(
        path.join(pagesDir, name + '.txt'),
        await page.locator('body').ariaSnapshot(),
        'utf8'
      );
    } catch (e) {
      console.log(`[snap fail] ${name} ${String(e).slice(0, 100)}`);
    }
  };
}
