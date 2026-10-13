/**
 * HCI-CP-13 real-flow re-run: banana (g8-banana-browning-experiment, 14 pages).
 * New input identity CP13BAN01 / batch CP13BAN / flow cp13-banana.
 *
 * Post-rename expectations (asserted by the evidence tools, not here):
 * - all L2 marks declare page_type BANANA_<topology> (non-reserved);
 * - all L2 marks carry the banana package registry identity
 *   g8-banana-browning-experiment-{field,content}-registry-1.3.0
 *   (useBananaTraceLogger registryMetadata wiring, BE-08 finding 2 fix).
 *
 * Usage: node scripts/integration/cp13-run-banana.mjs <outDir>
 * Writes: upstream.json, per-page snapshots, screenshots, trace.zip, video.
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep,
} from './cp12-playwright-lib.mjs';
import { fillAllTextareas, answerFirstRadio, runSharedExperiment, makeSnap } from './cp13-run-lib.mjs';

const OUT = process.argv[2] || '.cp13-run/banana';
const EXAM = 'CP13BAN01';
const PASS = 'cp13test01';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await createRunContext(browser, { videoDir: path.join(OUT, 'video') });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.on('pageerror', e => log('PAGEERROR', String(e).slice(0, 200)));

const snapPage = makeSnap(page, OUT);

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);
  await shot(page, path.join(OUT, '01-login-landed.png'));

  // 1.01 notice: countdown, ack checkbox, submit
  const ack = page.locator('input[type="checkbox"]');
  await ack.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 80; i++) {
    if (await ack.isEnabled()) break;
    await sleep(1000);
  }
  await ack.click();
  await sleep(500);
  await submitAndWait(page, '1.01');

  const pages = [
    ['1.02', async () => { await page.waitForTimeout(1500); }],
    ['1.03', async () => {
      await fillAllTextareas(page, ['香蕉在什么条件下会更快变黑']);
    }],
    ['1.04', async () => {
      // reading page: open the material overlays, then multi-select factors
      for (const title of ['香蕉产地档案', '储存条件小研究']) {
        const m = page.locator(`button:has-text("${title}")`).first();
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
    ['1.05', async () => { await fillAllTextareas(page, ['香蕉在温度高、湿度大的环境中会更快变黑']); }],
    ['1.06', async () => {
      await fillAllTextareas(page, [
        '把香蕉分别放在不同温度的地方，每天观察表皮颜色变化并记录',
        '每组香蕉数量相同，观察天数相同，只改变温度',
        '记录时按同一标准描述颜色深浅',
      ]);
    }],
    ['1.07', async () => {
      await fillAllTextareas(page, [
        '方案一每次只改变温度一个条件，其他条件保持相同，可以比较温度的影响',
        '建议增加重复观察次数减少偶然误差',
        '观察时间固定在每天同一时刻，避免光线差异影响判断',
        '用同一部相机拍照记录，保证颜色可比',
        '香蕉成熟度要一致，避免本身差异干扰',
        '记录表格先设计好，边观察边填写',
      ]);
    }],
    ['1.08', async () => { await page.waitForTimeout(1200); }],
    ['1.09', async () => {
      await runSharedExperiment(page);
      await shot(page, path.join(OUT, '03-simulation.png'));
    }],
    // D2 analysis pages require the PAGE-LEVEL experiment run plus the choice
    // (banana rule; CP-12 §3 observed the same blocked-until-run behavior).
    ['1.10', async () => { await runSharedExperiment(page); await answerFirstRadio(page); }],
    ['1.11', async () => { await runSharedExperiment(page); await answerFirstRadio(page); }],
    ['1.12', async () => { await runSharedExperiment(page); await answerFirstRadio(page); }],
    ['1.13', async () => {
      // index 0 is the empty 请选择 placeholder; pick real values (index 1)
      await page.getByRole('combobox', { name: '品种选择' }).selectOption({ index: 1 });
      await page.getByRole('combobox', { name: '温度选择' }).selectOption({ index: 1 });
      await page.getByRole('button', { name: '+ 新增' }).click();
      await sleep(500);
      await page.getByRole('button', { name: '标记为最优方案' }).first().click();
      await sleep(400);
      await fillAllTextareas(page, ['该组合的香蕉变黑最慢，适合家庭储存，理由充分且便于执行。']);
      await shot(page, path.join(OUT, '04-solution-best.png'));
    }],
  ];

  let prevHeading = await currentHeading(page);
  for (const [pg, run] of pages) {
    await waitForReady(page, { prevHeading });
    prevHeading = await currentHeading(page);
    await snapPage('p' + pg.replace('.', '') + '-before');
    await run();
    await submitAndWait(page, pg);
    log('page done', pg, 'h1=', prevHeading);
  }

  // 1.14 completion
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snapPage('p114-before');
  await page.waitForTimeout(1500);
  const nextBtn = page.locator('button:has-text("下一步")');
  if (await nextBtn.count()) {
    try { await submitAndWait(page, '1.14', { timeout: 15000 }); }
    catch { log('1.14 no explicit submit (completion page auto-finish)'); }
  } else {
    log('1.14 no next button; waiting for auto finish');
    await sleep(4000);
  }
  await shot(page, path.join(OUT, '05-completion.png'));
  await snapPage('p114-after');

  const total = await dumpUpstream(page, path.join(OUT, 'upstream.json'), EXAM);
  log('upstream records for', EXAM, total);
} catch (e) {
  log('FAIL', String(e).slice(0, 400));
  await shot(page, path.join(OUT, 'error.png')).catch(() => {});
  await snapPage('error-state');
  const total = await dumpUpstream(page, path.join(OUT, 'upstream-partial.json'), EXAM);
  log('partial upstream records', total);
  process.exitCode = 1;
} finally {
  await context.tracing.stop({ path: path.join(OUT, 'trace.zip') }).catch(() => {});
  await browser.close();
}
