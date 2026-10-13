/**
 * HCI-CP-14 real-flow re-run: honey (g7-honey-viscosity-experiment 1.5.1, 14 pages).
 * New input identity CP14HNY01 / batch CP14HNY / flow cp14-honey.
 *
 * Delta vs the CP-13 honey run: page 1.09 drives the reset/re-run scenario
 * (RESET_EXP chain) through the fall-lock-aware driver in cp14-run-lib.mjs
 * -- the CP-13 run only performed a single execution (F-S1).
 *
 * Usage: node scripts/integration/cp14-run-honey.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep,
} from './cp12-playwright-lib.mjs';
import { fillAllTextareas, makeSnap } from './cp13-run-lib.mjs';
import { runHoneyResetRerunScenario } from './cp14-run-lib.mjs';

const OUT = process.argv[2] || '.cp14-run/honey';
const EXAM = 'CP14HNY01';
const PASS = 'cp14test02';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.join(OUT, 'pages'), { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await createRunContext(browser, { videoDir: path.join(OUT, 'video') });
await context.tracing.start({ screenshots: true, snapshots: true, sources: true });
const page = await context.newPage();
page.on('pageerror', e => log('PAGEERROR', String(e).slice(0, 200)));

const snap = makeSnap(page, OUT);

async function fillAllVisibleTextareas(texts) {
  return fillAllTextareas(page, texts);
}

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);
  await shot(page, path.join(OUT, '01-login-landed.png'));

  // 1.01 notice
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
    ['1.02', async () => { await page.waitForTimeout(1000); }],
    ['1.03', async () => { await fillAllVisibleTextareas(['用勺子舀起蜂蜜观察下拉丝的长度，丝越长黏度越大']); }],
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
      await shot(page, path.join(OUT, '02-factors-selected.png'));
    }],
    ['1.05', async () => { await fillAllVisibleTextareas(['温度越高，蜂蜜的黏度越小，拉丝越短']); }],
    ['1.06', async () => {
      await fillAllVisibleTextareas([
        '选取不同温度的蜂蜜各一份，用同一把勺子舀起，观察拉丝长度并记录',
        '每组重复观察两次，记录拉丝长度',
      ]);
    }],
    ['1.07', async () => {
      await fillAllVisibleTextareas([
        '方案中每次只改变温度一个条件，其他条件保持相同，可以比较出温度的影响',
        '建议增加重复次数减少偶然误差',
      ]);
    }],
    ['1.08', async () => { await page.waitForTimeout(1000); }],
    ['1.09', async () => {
      // HCI-CP-14: reset/re-run scenario (RESET_EXP chain) through the
      // fall-lock-aware driver -- CP-13 ran a single execution only (F-S1).
      // r3/S1 fail-closed contract: the scenario THROWS when a required
      // control is missing or a lock window never reopens; the throw
      // propagates to this script's outer catch -> process.exitCode=1
      // (a swallowed lock timeout must never continue the flow).
      await runHoneyResetRerunScenario(page, log);
      await shot(page, path.join(OUT, '03-simulation-rerun.png'));
    }],
    ['1.10', async () => { await page.getByRole('radio', { name: 'A. 15%' }).click(); }],
    ['1.11', async () => { await page.getByRole('radio').first().click(); await sleep(300); }],
    ['1.12', async () => { await page.getByRole('radio').first().click(); await sleep(300); }],
    ['1.13', async () => {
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

  // 1.14 completion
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
  await shot(page, path.join(OUT, '05-completion.png'));
  await snap('p114-after');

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
