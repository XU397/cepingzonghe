/**
 * HCI-CP-14 shared run helpers (bun plan_table verification + honey reset/
 * re-run scenario coverage).
 *
 * Built on the committed CP-12/CP-13 driver libraries (cp12-playwright-lib
 * login/submit machinery + cp13-run-lib generic page actions); adds the
 * honey fall-lock-aware experiment driver:
 *
 * - waitForHoneyLockOpen: the honey experiment shell exposes
 *   [data-honey-experiment-runlock="locked"|"open"]; during the ball-fall
 *   animation (duration = longest fall time of the run, 16.5s at 25℃ for
 *   the 15% water beaker) every panel click is intercepted in the capture
 *   phase -- Playwright clicks "succeed" but no React handler fires. This
 *   is the exact F-S1 mechanism that swallowed the CP-13 reset/re-run
 *   actions (DB fact: EXECUTE_EXP=1 / RESET_EXP=0 / SET_EXP_PARAM=0).
 * - runHoneyResetRerunScenario: run(25℃) -> wait unlock -> +5℃ (SET_EXP_PARAM)
 *   -> run(30℃) -> wait unlock -> reset (RESET_EXP, honey keeps the chosen
 *   temperature) -> re-run (EXECUTE_EXP run_seq=3; reset clears the debounce
 *   window so the same-parameter re-run still emits) -> wait unlock.
 *
 * Usage: imported by scripts/integration/cp14-run-honey.mjs.
 */
import { sleep } from './cp12-playwright-lib.mjs';

/** Poll the honey fall-lock shell until interactions are open again. */
export async function waitForHoneyLockOpen(page, { timeoutMs = 45000 } = {}) {
  const lock = page.locator('[data-honey-experiment-runlock]').first();
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await lock.getAttribute('data-honey-experiment-runlock').catch(() => null);
    if (state === 'open') return true;
    await sleep(500);
  }
  return false;
}

/**
 * Honey 1.09 (page_08_simulation_explore) reset/re-run scenario driver.
 * Emits: EXECUTE_EXP(run_seq=1, 25℃) / SET_EXP_PARAM(25→30) /
 * EXECUTE_EXP(run_seq=2, 30℃) / RESET_EXP(reset_count=1, keeps 30℃) /
 * EXECUTE_EXP(run_seq=3 re-run, 30℃).
 */
export async function runHoneyResetRerunScenario(page, log) {
  const runBtn = page.locator('button:has-text("计时开始")').first();
  const resetBtn = page.locator('button:has-text("重置")').first();
  const inc = page.locator('button[aria-label="增加温度"]').first();

  await runBtn.waitFor({ state: 'visible', timeout: 15000 });

  // Round 1: initial 25℃ run -- fall lock ≈ 16.5s (15% water content beaker).
  await runBtn.click();
  await sleep(1500); // let the lock attribute flip to "locked" before polling
  let open = await waitForHoneyLockOpen(page);
  log && log('honey-exp', 'round1 run@25C lock-open=', String(open));

  // Round 2: raise 25→30℃ (SET_EXP_PARAM), run again -- fall lock ≈ 8.6s.
  if (await inc.count()) {
    await inc.click();
    await sleep(400);
  }
  await runBtn.click();
  await sleep(1500);
  open = await waitForHoneyLockOpen(page);
  log && log('honey-exp', 'round2 run@30C lock-open=', String(open));

  // Reset (RESET_EXP, params preserved at 30℃ per honey semantics) + re-run
  // (EXECUTE_EXP run_seq=3 -- reset clears the run debounce window).
  if (await resetBtn.count()) {
    await resetBtn.click();
    await sleep(800);
  }
  await runBtn.click();
  await sleep(1500);
  open = await waitForHoneyLockOpen(page);
  log && log('honey-exp', 'round3 re-run@30C after reset lock-open=', String(open));
  return open;
}
