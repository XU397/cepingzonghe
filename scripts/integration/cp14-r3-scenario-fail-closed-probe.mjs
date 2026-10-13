/**
 * HCI-CP-14 r3/S1 directed verification: the honey reset/re-run scenario
 * driver must FAIL CLOSED (senior final review S1 -- the pre-r3 driver
 * logged a lock-wait timeout and kept clicking; the locked panel swallows
 * clicks in the capture phase, so the failure masqueraded as success and
 * the run still exited 0, the same shape as CP-13 F-S1).
 *
 * Three controlled-page cases (no DB, no backend, real Chromium):
 *
 *   A. lock never reopens (locked forever):
 *      runHoneyResetRerunScenario must THROW on the FIRST lock wait and
 *      perform ZERO subsequent actions -- page-side click counter must
 *      show exactly 1 click (the initial run) vs the pre-r3 driver's 5
 *      (senior probe run178 observed 5 clicks with three lock-open=false).
 *   B. required control missing (no reset button):
 *      must THROW "required control missing" BEFORE any interaction
 *      (0 clicks).
 *   C. lock reopens 500ms after each run click (healthy path):
 *      the full scenario completes -- 5 clicks (run/inc/run/reset/run),
 *      resolves true.
 *
 * Exit 0 only when all three cases hold.
 *
 * Usage: node scripts/integration/cp14-r3-scenario-fail-closed-probe.mjs
 */
import { chromium } from 'playwright';
import { resolveChrome } from './cp12-playwright-lib.mjs';
import { runHoneyResetRerunScenario } from './cp14-run-lib.mjs';

const SHORT_LOCK_TIMEOUT_MS = 2000;

/** Controlled honey-panel stand-in: lock div + the three controls, each
 * button incrementing a page-side click counter. lockBehavior:
 * 'never-open' | 'open-after-run' (flips to open 500ms after a run click). */
async function mountStandinPage(page, { lockBehavior, includeReset = true }) {
  await page.setContent(`
    <div data-honey-experiment-runlock="open" id="lock"></div>
    <div>
      <button id="run">计时开始</button>
      <button id="inc" aria-label="增加温度">+</button>
      ${includeReset ? '<button id="reset">重置</button>' : ''}
    </div>
    <script>
      window.__clicks = [];
      const lock = document.getElementById('lock');
      for (const id of ['run', 'inc', 'reset']) {
        const el = document.getElementById(id);
        if (!el) continue;
        el.addEventListener('click', () => {
          window.__clicks.push(id);
          if (id === 'run') {
            lock.setAttribute('data-honey-experiment-runlock', 'locked');
            if (${JSON.stringify(lockBehavior)} === 'open-after-run') {
              setTimeout(() => lock.setAttribute('data-honey-experiment-runlock', 'open'), 500);
            }
          }
        });
      }
    </script>
  `);
  return () => page.evaluate(() => window.__clicks.slice());
}

const results = [];
const record = (name, pass, detail) => {
  results.push({ name, pass, detail });
  console.log((pass ? 'PASS' : 'FAIL') + ' | ' + name + ' | ' + detail);
};

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
try {
  // ---- Case A: lock never reopens -> throw on FIRST wait, zero further actions ----
  {
    const page = await browser.newPage();
    const getClicks = await mountStandinPage(page, { lockBehavior: 'never-open' });
    let threw = null;
    try {
      await runHoneyResetRerunScenario(page, null, { lockTimeoutMs: SHORT_LOCK_TIMEOUT_MS });
    } catch (e) {
      threw = String(e.message || e);
    }
    const clicks = await getClicks();
    const threwOnLock = Boolean(threw && threw.includes('did not reopen'));
    const zeroSubsequent = JSON.stringify(clicks) === JSON.stringify(['run']);
    record('A locked-forever: throws on first lock wait', threwOnLock,
      threw ? threw.slice(0, 120) : 'NO THROW (fail-open!)');
    record('A locked-forever: exactly 1 click, zero subsequent actions', zeroSubsequent,
      'clicks=' + JSON.stringify(clicks) + ' (pre-r3 driver did 5)');
    await page.close();
  }

  // ---- Case B: required control missing -> throw BEFORE any interaction ----
  {
    const page = await browser.newPage();
    const getClicks = await mountStandinPage(page, { lockBehavior: 'open-after-run', includeReset: false });
    let threw = null;
    try {
      await runHoneyResetRerunScenario(page, null, { lockTimeoutMs: SHORT_LOCK_TIMEOUT_MS });
    } catch (e) {
      threw = String(e.message || e);
    }
    const clicks = await getClicks();
    const threwMissing = Boolean(threw && threw.includes('required control missing'));
    record('B missing reset button: throws required-control-missing', threwMissing,
      threw ? threw.slice(0, 120) : 'NO THROW');
    record('B missing reset button: zero clicks before failure', clicks.length === 0,
      'clicks=' + JSON.stringify(clicks));
    await page.close();
  }

  // ---- Case C: healthy open-after-run path -> full scenario completes ----
  {
    const page = await browser.newPage();
    const getClicks = await mountStandinPage(page, { lockBehavior: 'open-after-run' });
    let resolved = null;
    let err = null;
    try {
      resolved = await runHoneyResetRerunScenario(page, null, { lockTimeoutMs: SHORT_LOCK_TIMEOUT_MS });
    } catch (e) {
      err = String(e.message || e);
    }
    const clicks = await getClicks();
    const fullChain = JSON.stringify(clicks) === JSON.stringify(['run', 'inc', 'run', 'reset', 'run']);
    record('C healthy path: resolves true', resolved === true, err ? err.slice(0, 120) : 'ok');
    record('C healthy path: full 5-click chain (run/inc/run/reset/run)', fullChain,
      'clicks=' + JSON.stringify(clicks));
    await page.close();
  }
} finally {
  await browser.close();
}

const failed = results.filter(r => !r.pass);
console.log('SUMMARY: ' + (results.length - failed.length) + '/' + results.length + ' assertions passed');
process.exit(failed.length ? 1 : 0);
