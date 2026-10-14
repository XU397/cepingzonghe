/**
 * F3 (fix round 1): full honey flow re-run, CP12HNY02 / batch CP12HNY2.
 * Goal: complete 14/14 upstream capture (round-1 lost pages 1.01-1.05 to a
 * reload clearing the in-memory capture array; the observer now persists to
 * localStorage). Real browser interactions on real components.
 *
 * Usage: node scripts/integration/cp12-run-honey-r2.mjs <outDir>
 * Writes: upstream.json, per-page snapshots, key screenshots, trace.zip, video.
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep,
} from './cp12-playwright-lib.mjs';

const OUT = process.argv[2] || '.cp12-run/honey-r2';
const EXAM = 'CP12HNY02';
const PASS = 'cp12t102';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await createRunContext(browser, { videoDir: path.join(OUT, 'video') });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.on('pageerror', (e) => log('PAGEERROR', String(e).slice(0, 200)));

async function snap(name) {
  try {
    fs.writeFileSync(path.join(OUT, 'pages', name + '.txt'), await page.locator('body').ariaSnapshot(), 'utf-8');
  } catch (e) { log('snap fail', name, String(e).slice(0, 100)); }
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

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);
  await shot(page, path.join(OUT, '01-login-landed.png'));

  // 1.01 notice: wait countdown, check the ack checkbox, submit
  await snap('p101-before');
  const ack = page.locator('input[type="checkbox"]');
  await ack.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 80; i++) {
    if (await ack.isEnabled()) break;
    await sleep(1000);
  }
  await ack.click();
  await sleep(500);
  await shot(page, path.join(OUT, '02-notice-checked.png'));
  await submitAndWait(page, '1.01');

  // page plan: pg -> page actions; arrival detected via heading change
  const pages = [
    ['1.02', async () => { await page.waitForTimeout(1000); }],
    ['1.03', async () => { await fillAllTextareas(['用勺子舀起蜂蜜观察下拉丝的长度，丝越长黏度越大']); }],
    ['1.04', async () => {
      for (const t of ['蜂蜜酿造流程', '黏度原理揭秘']) {
        const m = page.locator(`button:has-text("${t}")`).first();
        if (await m.count()) {
          await m.click();
          await sleep(1500);
          await page.mouse.wheel(0, 600).catch(() => {});
          await sleep(500);
          await page.locator('div[class*="modalHeader"] button[class*="closeButton"], button:has-text("×")').first().click().catch(() => {});
          await sleep(600);
        }
      }
      for (const opt of ['A. 含水量', 'B. 环境湿度', 'D. 微生物发酵']) {
        await page.getByRole('checkbox', { name: opt }).click();
        await sleep(300);
      }
      await shot(page, path.join(OUT, '03-factors-selected.png'));
    }],
    ['1.05', async () => { await fillAllTextareas(['温度越高，蜂蜜的黏度越小，拉丝越短']); }],
    ['1.06', async () => { const n = await fillAllTextareas(['选取不同温度的蜂蜜各一份，用同一把勺子舀起，观察拉丝长度并记录', '每组重复观察两次，记录拉丝长度']); log('p106 textareas', n); }],
    ['1.07', async () => { const n = await fillAllTextareas(['方案中每次只改变温度一个条件，其他条件保持相同，可以比较出温度的影响', '建议增加重复次数减少偶然误差']); log('p107 textareas', n); }],
    ['1.08', async () => { await page.waitForTimeout(1000); }],
    ['1.09', async () => {
      // real experiment: run at 25℃, raise to 35℃ run, 45℃ run, reset, run again
      const incTemp = page.getByRole('button', { name: '增加温度' });
      const runBtn = page.getByRole('button', { name: '计时开始' });
      for (let round = 0; round < 3; round++) {
        if (round > 0) { await incTemp.click(); await sleep(400); await incTemp.click(); await sleep(400); }
        await runBtn.click();
        await sleep(4500);
      }
      await page.getByRole('button', { name: '重置' }).click();
      await sleep(800);
      await runBtn.click();
      await sleep(4500);
      await shot(page, path.join(OUT, '04-simulation.png'));
    }],
    ['1.10', async () => {
      // analysis pages carry the experiment plus a required single-choice
      // question; answer with option A (15%)
      await page.getByRole('radio', { name: 'A. 15%' }).click();
    }],
    ['1.11', async () => { await page.getByRole('radio').first().click(); await sleep(300); },
    ],
    ['1.12', async () => { await page.getByRole('radio').first().click(); await sleep(300); },
    ],
    ['1.13', async () => {
      // combo table: combo1 = 35°C/17%, add combo2 = 30°C/19%, star combo1,
      // fill the rationale (>=4 chars required)
      await page.getByRole('combobox', { name: '组合1温度选择' }).selectOption('35°C');
      await page.getByRole('combobox', { name: '组合1含水量选择' }).selectOption('17%');
      await page.getByRole('button', { name: '+ 新增' }).click();
      await sleep(500);
      await page.getByRole('combobox', { name: '组合2温度选择' }).selectOption('30°C');
      await page.getByRole('combobox', { name: '组合2含水量选择' }).selectOption('19%');
      await page.getByRole('button', { name: '标记组合1为最佳方案' }).click();
      await sleep(400);
      await page.locator('textarea:visible, [placeholder*="理由"]').first()
        .fill('根据折线图，下落时间2秒对应的温度含水量组合不止一个，选取与存放环境最接近的一组作为最佳方案。');
      await shot(page, path.join(OUT, '05-solution-best.png'));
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

  // 1.14 task completion (final page, auto finish)
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p114-before');
  await page.waitForTimeout(1500);
  const nextBtn = page.locator('button:has-text("下一步")');
  if (await nextBtn.count()) {
    try { await submitAndWait(page, '1.14', { timeout: 15000 }); }
    catch { log('1.14 no explicit submit (completion page auto-finish)'); }
  } else {
    log('1.14 no next button; waiting for auto finish');
    await sleep(4000);
  }
  await shot(page, path.join(OUT, '06-completion.png'));
  await snap('p114-after');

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
