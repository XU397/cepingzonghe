/**
 * HCI-CP-14 real-flow re-run: bun / steamed-bun (g7-experiment 1.3.1, 13
 * pages + g7-questionnaire two-step flow, production form).
 * New input identity CP14BUN01 / batch CP14BUN / flow cp14-bun.
 *
 * Delta vs the CP-13 bun run: page 1.13 (page_12_solution_selection) now
 * exercises every plan_table event form -- ADD_ROW x2, SET_PLAN_PARAM
 * (temperature + time selects), SELECT_BEST, DELETE_ROW -- so the registry
 * coverage checker (cp14-verify-registry-coverage.py) sees the complete
 * runtime emission set against the 1.3.1 declaration.
 *
 * Usage: node scripts/integration/cp14-run-bun.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep,
} from './cp12-playwright-lib.mjs';
import { fillAllTextareas, answerFirstRadio, runSharedExperiment, answerLikertGroups, makeSnap } from './cp13-run-lib.mjs';

const OUT = process.argv[2] || '.cp14-run/bun';
const EXAM = 'CP14BUN01';
const PASS = 'cp14test01';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await createRunContext(browser, { videoDir: path.join(OUT, 'video') });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.on('pageerror', e => log('PAGEERROR', String(e).slice(0, 200)));

const snap = makeSnap(page, OUT);

async function fill(texts) {
  return fillAllTextareas(page, texts);
}

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);
  await shot(page, path.join(OUT, '01-login-landed.png'));

  // 1.01 notice (bun countdown is 10s per CP-12 observation)
  const ack = page.locator('input[type="checkbox"]');
  await ack.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 60; i++) {
    if (await ack.isEnabled()) break;
    await sleep(1000);
  }
  await ack.click();
  await sleep(400);
  await submitAndWait(page, '1.01');

  const pages = [
    ['1.02', async () => { await page.waitForTimeout(1200); }],
    ['1.03', async () => { await fill(['我蒸的馒头为什么不够松软，发酵到什么程度最合适']); }],
    ['1.04', async () => {
      for (const t of ['发酵原理趣话', '发酵技巧讲堂']) {
        const m = page.locator(`button:has-text("${t}")`).first();
        if (await m.count()) {
          await m.click();
          await sleep(1500);
          await page.mouse.wheel(0, 600).catch(() => {});
          await sleep(400);
          await page.locator('button[aria-label="关闭"], button:has-text("×")').first().click().catch(() => {});
          await sleep(600);
        }
      }
      const boxes = page.getByRole('checkbox');
      const n = Math.min(await boxes.count(), 3);
      for (let i = 0; i < n; i++) {
        await boxes.nth(i).click();
        await sleep(300);
      }
      await shot(page, path.join(OUT, '02-factors-selected.png'));
    }],
    ['1.05', async () => { await fill(['发酵时间过长会导致馒头过度发酵，口感变差']); }],
    ['1.06', async () => {
      await fill([
        '取相同大小的面团分别发酵不同时长，蒸好后对比孔洞和口感',
        '每个时长做两份重复，减少偶然误差',
      ]);
    }],
    ['1.07', async () => {
      await fill([
        '方案每次只改变发酵时长，其他条件保持相同，可以比较发酵时长的影响',
        '建议同时记录面团膨胀高度，便于比较',
      ]);
    }],
    ['1.08', async () => { await page.waitForTimeout(1200); }],
    ['1.09', async () => {
      // bun requires at least one run (requiredExperimentCount=1)
      await runSharedExperiment(page);
      await shot(page, path.join(OUT, '03-simulation.png'));
    }],
    ['1.10', async () => { await answerFirstRadio(page); }],
    ['1.11', async () => { await answerFirstRadio(page); }],
    ['1.12', async () => { await answerFirstRadio(page); }],
    ['1.13', async () => {
      // HCI-CP-14: full plan_table coverage -- ADD_ROW x2, SET_PLAN_PARAM
      // (temperature + time), SELECT_BEST, DELETE_ROW, then reason text.
      await page.getByRole('button', { name: '+ 新增方案' }).click();
      await sleep(500);
      await page.getByRole('combobox', { name: '方案 1 温度' }).selectOption('30');
      await sleep(300);
      await page.getByRole('combobox', { name: '方案 1 时间' }).selectOption('3.5');
      await sleep(300);
      await page.getByRole('button', { name: '+ 新增方案' }).click();
      await sleep(500);
      await page.getByRole('combobox', { name: '方案 2 温度' }).selectOption('35');
      await sleep(300);
      await page.getByRole('combobox', { name: '方案 2 时间' }).selectOption('2');
      await sleep(300);
      await page.getByRole('button', { name: '删除方案 2' }).click();
      await sleep(400);
      await page.getByRole('button', { name: '标记方案 1 为最佳' }).click();
      await sleep(400);
      await fill(['发酵适中的馒头孔洞均匀、有嚼劲，30°C 发酵 3.5 小时的组合最接近理想状态。']);
      await shot(page, path.join(OUT, '04-solution-best.png'));
    }],
  ];

  let prevHeading = await currentHeading(page);
  for (const [pg, run] of pages) {
    await waitForReady(page, { prevHeading });
    prevHeading = await currentHeading(page);
    await snap('p' + pg.replace('.', '') + '-before');
    await run();
    await submitAndWait(page, pg);
    log('page done', pg, 'h1=', prevHeading);
  }

  // transition page (5s auto-advance), then questionnaire step 2.01-2.09
  log('waiting for transition page');
  await sleep(6500);
  // 2.01 questionnaire intro: 5s countdown then 开始作答 (hidden navigation)
  const startBtn = page.locator('button:has-text("开始作答")').last();
  await startBtn.waitFor({ state: 'visible', timeout: 30000 });
  for (let i = 0; i < 20; i++) {
    if (await startBtn.isEnabled()) break;
    await sleep(1000);
  }
  await startBtn.click();
  await submitAndWait(page, '2.01', { timeout: 30000, buttonSelector: 'button:has-text("开始作答")' }).catch(() => {});
  log('questionnaire intro done 2.01');

  const questionnairePages = ['2.02', '2.03', '2.04', '2.05', '2.06', '2.07', '2.08'];
  for (const pg of questionnairePages) {
    await snap('p' + pg.replace('.', '') + '-before');
    await answerLikertGroups(page);
    await submitAndWait(page, pg, { timeout: 45000, buttonSelector: 'button:has-text("下一页")' });
    log('questionnaire page done', pg);
  }

  // 2.09 effort scale + final submit
  await snap('p209-before');
  await answerLikertGroups(page);
  const submitAll = page.locator('button:has-text("完成并提交问卷")').last();
  await submitAll.waitFor({ state: 'visible', timeout: 30000 });
  for (let i = 0; i < 20; i++) {
    if (await submitAll.isEnabled()) break;
    await sleep(1000);
  }
  await submitAll.click();
  await sleep(4000);
  await shot(page, path.join(OUT, '05-questionnaire-done.png'));
  await snap('p209-after');

  const total = await dumpUpstream(page, path.join(OUT, 'upstream.json'), EXAM);
  log('upstream records for', EXAM, total);
} catch (e) {
  log('FAIL', String(e).slice(0, 400));
  if (String(e).includes('账号不存在')) {
    log('DIAGNOSTIC', 'backend answered account-not-found: the vite proxy is probably NOT pointing at the isolated local instance.');
    log('DIAGNOSTIC', 'start vite via: node scripts/integration/cp14-dev-server.mjs (fail-fast guard on VITE_API_TARGET) -- never a bare `npx vite`.');
  }
  await shot(page, path.join(OUT, 'error.png')).catch(() => {});
  await snap('error-state');
  const total = await dumpUpstream(page, path.join(OUT, 'upstream-partial.json'), EXAM);
  log('partial upstream records', total);
  process.exitCode = 1;
} finally {
  await context.tracing.stop({ path: path.join(OUT, 'trace.zip') }).catch(() => {});
  await browser.close();
}
