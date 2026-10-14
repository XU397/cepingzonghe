/**
 * F5 continuation: resume CP12BUN03 after the interruption experiment,
 * finish the experiment step, capture the questionnaire-step timer switch
 * (3x:xx task timer -> 10:00 questionnaire budget) on 2.01, then the
 * multi-device kickout evidence. Also demonstrates post-outage recovery.
 *
 * Page-agnostic main loop: arrival is detected by heading change; the page
 * number is learned from the saveHcMark the page itself emits, so the resume
 * entry point does not need to be known in advance.
 *
 * Usage: node scripts/integration/cp12-run-session-resume.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading, isAccepted,
  dumpUpstream, shot, log, sleep, readUpstream, UPSTREAM_OBSERVER, BASE_URL,
} from './cp12-playwright-lib.mjs';

const OUT = process.argv[2] || '.cp12-run/session-resume';
const EXAM = 'CP12BUN03';
const PASS = 'cp12t302';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await createRunContext(browser, { videoDir: path.join(OUT, 'video') });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();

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
  const t = await fillAllTextareas(['测量直接，但长方体近似误差较大', '需要工具简单，适合课堂快速比较']);
  const boxes = page.getByRole('checkbox');
  const nb = Math.min(await boxes.count(), 3);
  for (let i = 0; i < nb; i++) { await boxes.nth(i).click().catch(() => {}); await sleep(200); }
  const radios = page.getByRole('radio');
  const nr = Math.min(await radios.count(), 1);
  for (let i = 0; i < nr; i++) { await radios.nth(i).click().catch(() => {}); await sleep(200); }
  return t;
}

const okPages = () => readUpstream(page, EXAM).then((rs) => new Set(
  rs.filter((r) => isAccepted(r)).map((r) => JSON.parse(r.mark).pageNumber)));

try {
  log('login (flow restores to the first un-submitted page)');
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);
  await sleep(2500);
  await shot(page, path.join(OUT, '30-restored-after-outage.png'));
  await snap('restored-state');

  let prevHeading = await currentHeading(page);
  log('restored heading:', prevHeading);
  let guard = 0;
  let sawQuestionnaire = false;
  while (!sawQuestionnaire && guard++ < 20) {
    // questionnaire notice page: its submit button is 开始作答, not 下一步
    const startBtn = page.locator('button:has-text("开始作答")');
    if (await startBtn.count() && await startBtn.first().isVisible().catch(() => false)) {
      await shot(page, path.join(OUT, '32-questionnaire-notice.png'));
      await snap('questionnaire-notice');
      const before = await okPages();
      await startBtn.first().click();
      let pg201 = null;
      const st = Date.now();
      while (Date.now() - st < 45000) {
        const after = await okPages();
        for (const p of after) if (!before.has(p)) { pg201 = p; break; }
        if (pg201) break;
        await sleep(300);
      }
      log('questionnaire notice submitted page:', pg201);
      await sleep(1500);
      await shot(page, path.join(OUT, '33-questionnaire-timer.png'));
      await snap('questionnaire-first');
      const bodyText2 = await page.locator('body').innerText().catch(() => '');
      const timer = bodyText2.match(/剩余时间[:：]?\s*(\d{1,2}:\d{2})/);
      log('timer on questionnaire step:', timer && timer[1], '(task timer was 3x:xx; questionnaire budget 10:00)');
      sawQuestionnaire = true;
      break;
    }
    await waitForReady(page, { prevHeading, timeout: 60000 });
    prevHeading = await currentHeading(page);
    const done = await okPages();
    const bodyText = await page.locator('body').innerText().catch(() => '');
    const isSim = /计时开始/.test(bodyText) && /发酵时长|模拟实验/.test(bodyText);
    const isCombo = (await page.getByRole('button', { name: /新增方案/ }).count()) > 0;
    const isQuestionnaireNotice = /问卷/.test(bodyText) && !/2\.\d/.test(bodyText) && !isSim;

    if (isSim) {
      const inc = page.getByRole('button', { name: '增加发酵时长' });
      const runBtn = page.getByRole('button', { name: '计时开始' });
      await runBtn.click(); await sleep(4500);
      await inc.click(); await sleep(300);
      await inc.click(); await sleep(300);
      await runBtn.click(); await sleep(4500);
      await page.getByRole('button', { name: '重置' }).click(); await sleep(700);
      await runBtn.click(); await sleep(4500);
      await shot(page, path.join(OUT, '3x-bun-simulation.png'));
      // simulation question pages (1.10-1.12) carry a REQUIRED radio on top
      // of the experiment: answer it after running the experiment
      await genericAnswer();
    } else if (isCombo) {
      // solution table: add a row, pick temperature + duration, star it as
      // best, then a rationale of at least 15 chars
      await page.getByRole('button', { name: /新增方案/ }).first().click();
      await sleep(600);
      const sels = page.getByRole('combobox');
      const n = Math.min(await sels.count(), 2);
      for (let i = 0; i < n; i++) {
        const opts = await sels.nth(i).locator('option').allInnerTexts();
        const pick = opts.find((o) => o && !o.includes('下拉') && !o.includes('请选择')) || opts[1];
        if (pick) { await sels.nth(i).selectOption({ label: pick }); await sleep(300); }
      }
      const star = page.locator('[aria-label*="最佳"], button:has-text("💡"), button:has-text("标记")').first();
      if (await star.count()) { await star.click().catch(() => {}); await sleep(400); }
      await fillAllTextareas(['根据折线图，面团在35℃发酵4小时体积达到约105毫升，超过初始体积1.5倍，口感最佳。']);
    } else if (isQuestionnaireNotice) {
      snap('questionnaire-notice');
      await shot(page, path.join(OUT, '32-questionnaire-notice.png'));
    } else {
      await genericAnswer();
    }

    const before = await okPages();
    const btn = page.locator('button:has-text("下一步")').last();
    await btn.click();
    // wait for ANY new page accepted (200); the page number is learned here
    let submitted = null;
    const start = Date.now();
    while (Date.now() - start < 60000) {
      const after = await okPages();
      for (const p of after) if (!before.has(p)) { submitted = p; break; }
      if (submitted) break;
      await sleep(300);
    }
    if (!submitted) {
      snap('stuck-state');
      await shot(page, path.join(OUT, 'stuck.png'));
      throw new Error('no new page submitted after click (stuck page snap saved)');
    }
    log('page submitted:', submitted, 'h1=', prevHeading);
    snap('p' + submitted.replace('.', '') + '-after-submit');
    if (submitted.startsWith('2.')) {
      sawQuestionnaire = true;
      // 2.01 notice submitted -> first questionnaire page shows the 10:00 budget
      await sleep(1500);
      await shot(page, path.join(OUT, '33-questionnaire-timer.png'));
      await snap('questionnaire-first');
      const bodyText2 = await page.locator('body').innerText().catch(() => '');
      const timer = bodyText2.match(/剩余时间[:：]?\s*(\d{1,2}:\d{2})/);
      log('timer on questionnaire step:', timer && timer[1]);
    }
  }

  // multi-device kickout: second context re-login with confirmation dialog
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx2.addInitScript(UPSTREAM_OBSERVER);
  const page2 = await ctx2.newPage();
  await page2.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
  await page2.waitForTimeout(1200);
  await page2.locator('input[placeholder="请输入账号"]').fill(EXAM);
  await page2.locator('input[placeholder="请输入密码"]').fill(PASS);
  await page2.locator('button.login-submit-button, button[type="submit"]').first().click();
  await sleep(2500);
  const body2 = await page2.locator('body').innerText().catch(() => '');
  if (body2.includes('其他设备')) {
    await page2.screenshot({ path: path.join(OUT, '34-kickout-confirm-dialog.png') });
    await page2.locator('button.login-submit-button, button[type="submit"]').first().click();
    await sleep(3500);
  }
  await page2.screenshot({ path: path.join(OUT, '35-kickout-second-login.png') });
  await sleep(2500);
  await shot(page, path.join(OUT, '36-kickout-old-context.png'));
  await snap('kickout-old-context');
  const oldBody = await page.locator('body').innerText().catch(() => '');
  log('old context after kickout (excerpt):', oldBody.slice(0, 140).replace(/\n/g, ' '));

  const total = await dumpUpstream(page, path.join(OUT, 'upstream.json'), EXAM);
  log('upstream records for', EXAM, total);
} catch (e) {
  log('FAIL', String(e).slice(0, 400));
  await shot(page, path.join(OUT, 'error.png')).catch(() => {});
  await snap('error-state');
  await dumpUpstream(page, path.join(OUT, 'upstream-partial.json'), EXAM);
  process.exitCode = 1;
} finally {
  await context.tracing.stop({ path: path.join(OUT, 'trace.zip') }).catch(() => {});
  await browser.close();
}
