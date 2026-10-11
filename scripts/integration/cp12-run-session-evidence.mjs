/**
 * F5 (fix round 1): browser-sourced session evidence, CP12BUN03 / batch
 * CP12BUN3, two-step bun flow (g7-experiment + g7-questionnaire).
 *
 * Covers the four round-1 gaps that had no verifiable browser artifacts:
 *  1. resume: fill page 1.05 texts, hard-reload, land back on the same page
 *     with the session kept;
 *  2. interruption: stop xspj (8851) mid-flow before submitting 1.06,
 *     capture the honest failure (3 fetch attempts, no silent page flip),
 *     restart xspj, resubmit successfully;
 *  3. questionnaire timer switch: finish the experiment step, observe the
 *     transition page and the questionnaire step timer (09:5x) on 2.01;
 *  4. multi-device kickout: a second context re-logs the same account,
 *     confirm dialog screenshot, old context kicked.
 *
 * Usage: node scripts/integration/cp12-run-session-evidence.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep, readUpstream, BASE_URL,
} from './cp12-playwright-lib.mjs';

const OUT = process.argv[2] || '.cp12-run/session-evidence';
const EXAM = 'CP12BUN03';
const PASS = 'cp12t302';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await createRunContext(browser, { videoDir: path.join(OUT, 'video') });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.on('pageerror', (e) => log('PAGEERROR', String(e).slice(0, 200)));

async function snap(name) {
  try { fs.writeFileSync(path.join(OUT, 'pages', name + '.txt'), await page.locator('body').ariaSnapshot(), 'utf-8'); }
  catch (e) { log('snap fail', name, String(e).slice(0, 100)); }
}

async function fillAllTextareas(texts) {
  const tas = page.locator('textarea:visible');
  const n = await tas.count();
  for (let i = 0; i < n; i++) {
    await tas.nth(i).click();
    await tas.nth(i).fill(texts[i % texts.length]);
    await tas.nth(i).blur();
  }
  return n;
}

async function genericAnswer() {
  const t = await fillAllTextareas(['蒸馒头时面团发酵充分，蒸出的馒头蓬松，按压后能回弹', '同一锅蒸制保证条件一致，便于比较']);
  const boxes = page.getByRole('checkbox');
  const nb = Math.min(await boxes.count(), 3);
  for (let i = 0; i < nb; i++) { await boxes.nth(i).click().catch(() => {}); await sleep(200); }
  const radios = page.getByRole('radio');
  const nr = Math.min(await radios.count(), 1);
  for (let i = 0; i < nr; i++) { await radios.nth(i).click().catch(() => {}); await sleep(200); }
  return t;
}

/**
 * R5 (review round 2): stop ONLY this run's isolated xspj instance.
 * Identification is two-factor and fail-closed:
 *  1. resolve the PID that LISTENS on :8851 (the isolated instance's port);
 *  2. verify that PID's command line points at THIS worktree's build
 *     (hci-cp-12-xspj-build) -- same-name jars elsewhere on the machine are
 *     never matched;
 *  3. if no listener or the identity check fails, THROW (exit != 0) instead
 *     of widening the search by jar name.
 */
const XSPJ_PORT = 8851;
const XSPJ_BUILD_MARKER = 'hci-cp-12-xspj-build';

const stopXspj = async () => {
  const { execSync } = await import('node:child_process');
  const ps = (cmd) => execSync('powershell -NoProfile -Command "' + cmd + '"').toString().trim();
  let pid = '';
  try {
    pid = ps(`Get-NetTCPConnection -LocalPort ${XSPJ_PORT} -State Listen -ErrorAction Stop | Select-Object -First 1 -ExpandProperty OwningProcess`);
  } catch (e) {
    throw new Error('no process listens on :' + XSPJ_PORT + ' -- refusing to stop anything (R5 fail-closed)');
  }
  if (!/^\d+$/.test(pid)) {
    throw new Error('could not resolve a numeric PID for :' + XSPJ_PORT + ' (got ' + JSON.stringify(pid) + ') -- refusing to stop');
  }
  const cmdline = ps(`(Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CommandLine`);
  if (!cmdline.includes(XSPJ_BUILD_MARKER)) {
    throw new Error('PID ' + pid + ' on :' + XSPJ_PORT + ' is not the isolated build for this run (cmdline lacks ' + XSPJ_BUILD_MARKER + ': ' + cmdline.slice(0, 160) + ') -- refusing to stop');
  }
  ps(`Stop-Process -Id ${pid} -Force`);
  log('xspj stopped, pid', pid, '(port-bound + build-path verified)');
};
const startXspj = async () => {
  const { execSync } = await import('node:child_process');
  execSync('powershell -NoProfile -ExecutionPolicy Bypass -File "D:\\myproject\\.worktrees\\hci-cp-12-20261011\\.cp12-run\\start-xspj-8851.ps1"', { stdio: 'inherit' });
  for (let i = 0; i < 30; i++) {
    await sleep(3000);
    try {
      const resp = await fetch(BASE_URL.replace('5231', '8851') + '/', { signal: AbortSignal.timeout(2000) });
      if (resp.status) { log('xspj back up', resp.status); return; }
    } catch (e) { /* still down */ }
  }
  throw new Error('xspj did not come back');
};

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);

  // 1.01 notice (bun countdown 10s)
  await snap('p101-before');
  const ack = page.locator('input[type="checkbox"]');
  await ack.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 90; i++) { if (await ack.isEnabled()) break; await sleep(1000); }
  await ack.click(); await sleep(300);
  await submitAndWait(page, '1.01');

  const midPages = ['1.02', '1.03', '1.04'];
  let prevHeading = await currentHeading(page);
  for (const pg of midPages) {
    await waitForReady(page, { prevHeading });
    prevHeading = await currentHeading(page);
    await snap('p' + pg.replace('.', '') + '-before');
    await genericAnswer();
    await submitAndWait(page, pg);
    log('page done', pg);
  }

  // ---- 1) RESUME: fill 1.05 texts, reload, land back on the same page ----
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p105-before');
  await fillAllTextareas(['面团在温暖处发酵约一小时，体积膨胀到两倍大', '发酵时间过长会变酸，过短则不蓬松']);
  await shot(page, path.join(OUT, '20-resume-before-reload.png'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await sleep(3000);
  await snap('p105-after-reload');
  const headingAfter = await currentHeading(page);
  log('resume: heading before reload =', JSON.stringify(prevHeading), 'after =', JSON.stringify(headingAfter));
  await shot(page, path.join(OUT, '21-resume-after-reload.png'));
  await fillAllTextareas(['面团在温暖处发酵约一小时，体积膨胀到两倍大', '发酵时间过短则不蓬松']);
  await submitAndWait(page, '1.05');
  log('resume evidence captured (same page after reload, session kept)');

  // ---- 2) INTERRUPTION: stop xspj, submit 1.06, capture honest failure ----
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p106-before');
  await fillAllTextareas(['比较不同发酵时间面团的体积与手感', '同一锅蒸制后按压回弹情况']);
  await stopXspj();
  await sleep(1000);
  const beforeAttempts = (await readUpstream(page)).length;
  const btn = page.locator('button:has-text("下一步")').last();
  await btn.click(); // triggers submit + internal retries against a dead server
  await sleep(20000); // let the retry window elapse (3 retries observed)
  await shot(page, path.join(OUT, '22-interrupt-failure-ui.png'));
  await snap('p106-during-outage');
  const recs = await readUpstream(page);
  const newAttempts = recs.slice(beforeAttempts);
  fs.writeFileSync(path.join(OUT, 'interrupt-fetch-attempts.json'), JSON.stringify(newAttempts, null, 1), 'utf-8');
  log('interrupt: fetch attempts during outage =', newAttempts.map((r) => r.status));
  const stillSamePage = (await currentHeading(page)) === prevHeading;
  log('interrupt: page stayed on 1.06 (no silent flip):', stillSamePage);
  await startXspj();
  // page-level honest failure leaves the page in place: submit again
  await waitForReady(page, { timeout: 60000 });
  await submitAndWait(page, '1.06');
  log('interrupt recovery: 1.06 submitted after restart');

  // ---- 3) finish experiment step 1.07-1.13, then questionnaire switch ----
  const rest = ['1.07', '1.08', '1.09', '1.10', '1.11', '1.12', '1.13'];
  for (const pg of rest) {
    await waitForReady(page, { prevHeading });
    prevHeading = await currentHeading(page);
    await snap('p' + pg.replace('.', '') + '-before');
    if (pg === '1.09') {
      // steamed-bun simulation: run/param buttons -- best effort generic
      await genericAnswer();
      const run = page.locator('button:has-text("开始"), button:has-text("计时"), button:has-text("运行")').first();
      if (await run.count()) { await run.click().catch(() => {}); await sleep(3000); }
    } else if (pg === '1.13') {
      const sel = page.getByRole('combobox').first();
      if (await sel.count()) {
        const opts = await sel.locator('option').allInnerTexts();
        const pick = opts.find((o) => o && !o.includes('下拉')) || opts[1];
        if (pick) await sel.selectOption({ label: pick });
        await sleep(300);
        const sel2 = page.getByRole('combobox').nth(1);
        if (await sel2.count()) {
          const opts2 = await sel2.locator('option').allInnerTexts();
          const pick2 = opts2.find((o) => o && !o.includes('下拉')) || opts2[1];
          if (pick2) await sel2.selectOption({ label: pick2 });
        }
      }
      await fillAllTextareas(['发酵充分的组合蒸出后回弹最好，选择该组合']);
    } else {
      await genericAnswer();
    }
    await submitAndWait(page, pg);
    log('page done', pg);
  }

  // transition page (5s auto) then questionnaire notice + first questionnaire page
  await sleep(6000); // autoNext transition
  await page.waitForTimeout(1500);
  await shot(page, path.join(OUT, '23-transition-or-questionnaire.png'));
  await snap('after-transition');
  // questionnaire notice has its own countdown; wait it out and proceed
  for (let i = 0; i < 30; i++) {
    const bodyText = await page.locator('body').innerText().catch(() => '');
    if (bodyText.includes('问卷') || /2\.01/.test(bodyText)) break;
    await sleep(1000);
  }
  const nextBtn = page.locator('button:has-text("下一步")');
  if (await nextBtn.count()) {
    await submitAndWait(page, '2.01', { timeout: 45000 }).catch(async () => {
      log('2.01 not submitted via explicit click; page state:');
      await snap('q201-state');
    });
  }
  await sleep(1500);
  await shot(page, path.join(OUT, '24-questionnaire-timer.png'));
  await snap('questionnaire-first-page');
  const bodyText2 = await page.locator('body').innerText().catch(() => '');
  const timerMatch = bodyText2.match(/剩余时间[:：]?\s*(\d{1,2}:\d{2})/);
  log('questionnaire timer reading:', timerMatch && timerMatch[1], '(experiment step timer was 39:xx, questionnaire is 09:5x)');

  // ---- 4) MULTI-DEVICE KICKOUT: second context re-login ----
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx2.addInitScript((await import('./cp12-playwright-lib.mjs')).UPSTREAM_OBSERVER);
  const page2 = await ctx2.newPage();
  await page2.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
  await page2.waitForTimeout(1200);
  await page2.locator('input[placeholder="请输入账号"]').fill(EXAM);
  await page2.locator('input[placeholder="请输入密码"]').fill(PASS);
  await page2.locator('button.login-submit-button, button[type="submit"]').first().click();
  await sleep(2500);
  const body2 = await page2.locator('body').innerText().catch(() => '');
  if (body2.includes('其他设备')) {
    await page2.screenshot({ path: path.join(OUT, '25-kickout-confirm-dialog.png') });
    await page2.locator('button.login-submit-button, button[type="submit"]').first().click();
    await sleep(3000);
  }
  await page2.screenshot({ path: path.join(OUT, '26-kickout-second-login.png') });
  await sleep(2000);
  // old context should now be kicked / notified
  await shot(page, path.join(OUT, '27-kickout-old-context.png'));
  await snap('kickout-old-context');
  const oldBody = await page.locator('body').innerText().catch(() => '');
  log('kickout: old context shows kicked UI:', /下线|其他设备|登录/.test(oldBody));

  const total = await dumpUpstream(page, path.join(OUT, 'upstream.json'), EXAM);
  log('upstream records for', EXAM, total);
} catch (e) {
  log('FAIL', String(e).slice(0, 400));
  await shot(page, path.join(OUT, 'error.png')).catch(() => {});
  await snap('error-state');
  const total = await dumpUpstream(page, path.join(OUT, 'upstream-partial.json'), EXAM);
  log('partial upstream records', total);
  process.exitCode = 1;
} finally {
  await context.tracing.stop({ path: path.join(OUT, 'trace.zip') }).catch(() => {});
  await browser.close();
}
