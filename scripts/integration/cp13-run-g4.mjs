/**
 * HCI-CP-13 real-flow re-run: g4 (g4-experiment, 12 pages) -- control run.
 * New input identity CP13G0401 / batch CP13G04 / flow cp13-g4.
 * g4 package is untouched by HCI-CP-13 (G4_* page types already non-reserved);
 * this run re-verifies the module still lands end-to-end with a stable
 * package identity after the three-package rename.
 *
 * Usage: node scripts/integration/cp13-run-g4.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep,
} from './cp12-playwright-lib.mjs';
import { fillAllTextareas, makeSnap } from './cp13-run-lib.mjs';

const OUT = process.argv[2] || '.cp13-run/g4';
const EXAM = 'CP13G0401';
const PASS = 'cp13test04';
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

/** Real-pointer drag of a palette item into a timeline track (complete). */
async function dragPaletteToTrack(itemSelector, trackSelector, xFrac = 0.35) {
  const item = page.locator(itemSelector).first();
  const track = page.locator(trackSelector).first();
  const ib = await item.boundingBox();
  const tb = await track.boundingBox();
  const sx = ib.x + ib.width / 2, sy = ib.y + ib.height / 2;
  const ex = tb.x + tb.width * xFrac, ey = tb.y + tb.height / 2;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move((sx + ex) / 2, (sy + ey) / 2, { steps: 8 });
  await page.mouse.move(ex, ey, { steps: 8 });
  await sleep(200);
  await page.mouse.up();
  await sleep(400);
}

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);

  // 1.01 notice (30s countdown)
  const ack = page.locator('input[type="checkbox"]');
  await ack.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 90; i++) { if (await ack.isEnabled()) break; await sleep(1000); }
  await ack.click();
  await sleep(400);
  await submitAndWait(page, '1.01');

  const pages = [
    ['1.02', async () => { await page.waitForTimeout(800); }],
    ['1.03', async () => { await fill(['需要比较不同出行方式的耗时与花费，选出最合适的方案']); }],
    ['1.04', async () => {
      await page.getByRole('checkbox', { name: 'A. 小明家到出发站的路程' }).click().catch(async () => {
        const boxes = page.getByRole('checkbox');
        for (let i = 0; i < Math.min(await boxes.count(), 2); i++) { await boxes.nth(i).click(); await sleep(250); }
      });
      await page.getByRole('checkbox', { name: 'E. 剩余车票数' }).click().catch(() => {});
      await sleep(300);
    }],
    ['1.05', async () => {
      for (let r = 1; r <= 5; r++) {
        await page.locator(`button[aria-label="选择路线 route_${r}"]`).click();
        await sleep(700);
      }
      await page.locator('[aria-label="填写路线 route_1 的路程"], [data-mileage-input="route_1"]').first().fill('7.9');
      await page.locator('[aria-label="填写路线 route_5 的路程"], [data-mileage-input="route_5"]').first().fill('7.88');
    }],
    ['1.06', async () => {
      await page.getByRole('radio', { name: 'A. 南充北站' }).click();
      await sleep(300);
      await fill(['南充北站路线更短，出发更省时间，且车次选择更多，方便按时到达学校']);
    }],
    ['1.07', async () => {
      const play = page.locator('button:has-text("播放"), button:has-text("演示"), [aria-label*="播放"]').first();
      if (await play.count()) { await play.click(); await sleep(3000); }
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

  // 1.08 solution design: real drag placements (two plan instances)
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p108-before');
  const board = page.locator('[data-timeline-palette]').first();
  await board.waitFor({ state: 'visible', timeout: 15000 });
  await sleep(800);
  const items = page.locator('[data-timeline-item]');
  const tracks = page.locator('[data-timeline-track]');
  const ni = await items.count(), nt = await tracks.count();
  log('palette items', ni, 'tracks', nt);
  for (let i = 0; i < Math.min(ni, 4); i++) {
    await dragPaletteToTrack('[data-timeline-item] >> nth=0', `[data-timeline-track] >> nth=${i % nt}`, 0.3 + 0.1 * i);
    await sleep(300);
  }
  await shot(page, path.join(OUT, '02-drag-placed.png'));
  await submitAndWait(page, '1.08');
  log('page done 1.08');

  // 1.09 plan evaluation (No-branch + improvement, CP-12 evidence form)
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p109-before');
  const noRadio = page.getByRole('radio', { name: '否' }).first();
  if (await noRadio.count()) {
    await noRadio.click();
    await sleep(300);
  }
  await fill(['建议把部分并行线路改为串行，减少等待时间']);
  await submitAndWait(page, '1.09');
  log('page done 1.09');

  // 1.10 ticket filter (required multi-select)
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p110-before');
  await page.locator('[data-filter-item="D175"]').first().click();
  await sleep(300);
  await page.locator('[data-filter-item="C751"]').first().click();
  await sleep(300);
  await shot(page, path.join(OUT, '03-filter-selected.png'));
  await submitAndWait(page, '1.10');
  log('page done 1.10');

  // 1.11 ticket pricing (single select + reason + keyboard + total)
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p111-before');
  await page.locator('[data-filter-item="D175"]').first().click();
  await sleep(300);
  await fill(['到达时间最早且余票充足']);
  for (const key of ['9', '6', '×', '2', '+', '4', '8', '↵']) {
    await page.locator(`[data-pricing-key="${key}"]`).first().click().catch(() => {});
    await sleep(150);
  }
  await page.locator('[data-total-price-input]').first().fill('240');
  await sleep(300);
  await shot(page, path.join(OUT, '04-pricing.png'));
  await submitAndWait(page, '1.11');
  log('page done 1.11');

  // 1.12 completion -> 999
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p112-before');
  await page.waitForTimeout(1500);
  await submitAndWait(page, '1.12', { timeout: 15000 });
  await shot(page, path.join(OUT, '05-completion.png'));
  log('page done 1.12 (999 expected)');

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
