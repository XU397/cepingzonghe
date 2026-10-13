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
 * FAIL-CLOSED CONTRACT (r3/S1, senior final review): the pre-r3 driver
 * logged a lock-wait timeout and CONTINUED with the remaining clicks --
 * inside the lock window those clicks are silently swallowed, so a broken
 * lock could again masquerade as a successful reset/re-run rerun (F-S1
 * shape). Now:
 *   1. waitForHoneyLockOpen THROWS on timeout -- no caller can proceed
 *      past a lock that never reopened;
 *   2. every required control (run/reset/increase buttons) must exist or
 *      the scenario throws BEFORE any interaction;
 *   3. callers must let the throw propagate to a non-zero process exit
 *      (cp14-run-honey.mjs outer catch sets process.exitCode=1).
 *
 * Usage: imported by scripts/integration/cp14-run-honey.mjs; fail-closed
 * behaviour proven by scripts/integration/cp14-r3-scenario-fail-closed-probe.mjs.
 */
import { sleep } from './cp12-playwright-lib.mjs';

/**
 * Poll the honey fall-lock shell until interactions are open again.
 * Throws on timeout (fail-closed, r3/S1) -- never returns false.
 */
export async function waitForHoneyLockOpen(page, { timeoutMs = 45000 } = {}) {
  const lock = page.locator('[data-honey-experiment-runlock]').first();
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const state = await lock.getAttribute('data-honey-experiment-runlock').catch(() => null);
    if (state === 'open') return true;
    if (Date.now() >= deadline) {
      throw new Error(
        '[honey-reset-scenario] fall-lock did not reopen within ' + timeoutMs +
        'ms (last observed state=' + JSON.stringify(state) + '); aborting before any further ' +
        'action -- clicks inside the lock window are silently swallowed (F-S1/S1 fail-closed)'
      );
    }
    await sleep(500);
  }
}

/** Required control: fail immediately (throw) when a locator is absent. */
async function requireControl(locator, label) {
  if (!(await locator.count())) {
    throw new Error('[honey-reset-scenario] required control missing: ' + label);
  }
  return locator;
}

/**
 * Honey 1.09 (page_08_simulation_explore) reset/re-run scenario driver.
 * Emits: EXECUTE_EXP(run_seq=1, 25℃) / SET_EXP_PARAM(25→30) /
 * EXECUTE_EXP(run_seq=2, 30℃) / RESET_EXP(reset_count=1, keeps 30℃) /
 * EXECUTE_EXP(run_seq=3 re-run, 30℃).
 *
 * Throws (aborting the run with a non-zero exit via the caller's catch)
 * when a required control is missing or any lock window never reopens.
 * lockTimeoutMs is injectable for the fail-closed probe / slow machines.
 */
export async function runHoneyResetRerunScenario(page, log, { lockTimeoutMs = 45000 } = {}) {
  const runBtn = page.locator('button:has-text("计时开始")').first();
  const resetBtn = page.locator('button:has-text("重置")').first();
  const inc = page.locator('button[aria-label="增加温度"]').first();

  await runBtn.waitFor({ state: 'visible', timeout: 15000 });
  await requireControl(runBtn, 'run button (计时开始)');
  await requireControl(resetBtn, 'reset button (重置)');
  await requireControl(inc, 'increase-temperature button (aria-label 增加温度)');

  // Round 1: initial 25℃ run -- fall lock ≈ 16.5s (15% water content beaker).
  await runBtn.click();
  await sleep(1500); // let the lock attribute flip to "locked" before polling
  await waitForHoneyLockOpen(page, { timeoutMs: lockTimeoutMs });
  log && log('honey-exp', 'round1 run@25C lock-open=true');

  // Round 2: raise 25→30℃ (SET_EXP_PARAM), run again -- fall lock ≈ 8.6s.
  await inc.click();
  await sleep(400);
  await runBtn.click();
  await sleep(1500);
  await waitForHoneyLockOpen(page, { timeoutMs: lockTimeoutMs });
  log && log('honey-exp', 'round2 run@30C lock-open=true');

  // Reset (RESET_EXP, params preserved at 30℃ per honey semantics) + re-run
  // (EXECUTE_EXP run_seq=3 -- reset clears the run debounce window).
  await resetBtn.click();
  await sleep(800);
  await runBtn.click();
  await sleep(1500);
  await waitForHoneyLockOpen(page, { timeoutMs: lockTimeoutMs });
  log && log('honey-exp', 'round3 re-run@30C after reset lock-open=true');
  return true;
}
