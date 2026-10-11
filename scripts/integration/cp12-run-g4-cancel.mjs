/**
 * F1 (fix round 1): g4 flow with a REAL cancel action, CP12G0402 / batch
 * CP12G042. The round-1 report claimed "取消且答案不变" but the final data
 * only contained complete=17/outside_target=1 -- the item read as cancel was
 * actually a delete of an existing placement. This run performs a genuine
 * cancel on the solution-design page: pointer-down a palette item, drag it
 * around, drop it back onto the palette (answer unchanged) -> DRAG_END with
 * drag_outcome=cancel and value_before == value_after.
 *
 * Usage: node scripts/integration/cp12-run-g4-cancel.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import {
  resolveChrome, createRunContext, login, submitAndWait, waitForReady, currentHeading,
  dumpUpstream, shot, log, sleep,
} from './cp12-playwright-lib.mjs';

const OUT = process.argv[2] || '.cp12-run/g4-cancel';
const EXAM = 'CP12G0402';
const PASS = 'cp12t202';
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

/** Real-pointer drag of a palette item into a timeline track (complete). */
async function dragPaletteToTrack(page, itemSelector, trackSelector, xFrac = 0.35) {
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

/** REAL CANCEL: pick a palette item up, move, return to the palette, release.
 * Board contract (DeclarativeTimelinePlanBoard): dropping back on the palette
 * zone emits DRAG_END drag_outcome=cancel with placements unchanged. */
async function dragPaletteCancel(page, itemSelector) {
  const item = page.locator(itemSelector).first();
  const palette = page.locator('[data-timeline-palette]').first();
  const ib = await item.boundingBox();
  const pb = await palette.boundingBox();
  const sx = ib.x + ib.width / 2, sy = ib.y + ib.height / 2;
  // lift, wander over the board, come back to the palette strip, release there
  const wx = pb.x + pb.width * 0.55, wy = pb.y - 120;
  await page.mouse.move(sx, sy);
  await page.mouse.down();
  await page.mouse.move(wx, wy, { steps: 12 });
  await sleep(250);
  await page.mouse.move(pb.x + pb.width * 0.5, pb.y + pb.height * 0.5, { steps: 12 });
  await sleep(150);
  await page.mouse.up();
  await sleep(400);
}

try {
  log('login', EXAM);
  const flowUrl = await login(page, EXAM, PASS);
  log('landed', flowUrl);

  // 1.01 notice (30s countdown)
  await snap('p101-before');
  const ack = page.locator('input[type="checkbox"]');
  await ack.waitFor({ state: 'visible', timeout: 20000 });
  for (let i = 0; i < 90; i++) { if (await ack.isEnabled()) break; await sleep(1000); }
  await ack.click();
  await sleep(400);
  await submitAndWait(page, '1.01');

  const pages = [
    ['1.02', async () => { await page.waitForTimeout(800); }],
    ['1.03', async () => { await fillAllTextareas(['需要比较不同出行方式的耗时与花费，选出最合适的方案']); }],
    ['1.04', async () => {
      await snap('p104-interactive');
      // factor analysis multi-select; fall back to first visible checkboxes
      const boxes = page.getByRole('checkbox');
      const n = Math.min(await boxes.count(), 3);
      for (let i = 0; i < n; i++) { await boxes.nth(i).click(); await sleep(250); }
    }],
    ['1.05', async () => {
      // click through all 5 route buttons, then fill the two route distances
      for (let r = 1; r <= 5; r++) {
        await page.locator(`button[aria-label="选择路线 route_${r}"]`).click();
        await sleep(700);
      }
      await page.locator('[aria-label="填写路线 route_1 的路程"]').fill('7.9');
      await page.locator('[aria-label="填写路线 route_5 的路程"]').fill('7.88');
    }],
    ['1.06', async () => {
      await page.getByRole('radio', { name: 'A. 南充北站' }).click();
      await sleep(300);
      await fillAllTextareas(['南充北站路线更短，出发更省时间，且车次选择更多，方便按时到达学校']);
    }],
    ['1.07', async () => {
      await snap('p107-interactive');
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

  // 1.08 solution design: the F1 core -- real drag operations with a cancel
  await waitForReady(page, { prevHeading });
  prevHeading = await currentHeading(page);
  await snap('p108-before');
  const board = page.locator('[data-timeline-palette]').first();
  await board.waitFor({ state: 'visible', timeout: 15000 });
  await sleep(800);

  // 1) REAL CANCEL first: pick an item, wander, drop back on the palette.
  await shot(page, path.join(OUT, '10-drag-cancel-before.png'));
  await dragPaletteCancel(page, '[data-timeline-item]');
  await shot(page, path.join(OUT, '11-drag-cancel-after.png'));
  await snap('p108-after-cancel');
  log('cancel action performed');

  // 2) place items into plan tracks (complete), one per plan instance
  const items = page.locator('[data-timeline-item]');
  const tracks = page.locator('[data-timeline-track]');
  const ni = await items.count(), nt = await tracks.count();
  log('palette items', ni, 'tracks', nt);
  for (let i = 0; i < Math.min(ni, 4); i++) {
    const trackSel = `[data-timeline-track] >> nth=${i % nt}`;
    await dragPaletteToTrack(page, `[data-timeline-item] >> nth=0`, trackSel, 0.3 + 0.1 * i);
    await sleep(300);
  }
  await shot(page, path.join(OUT, '12-drag-placed.png'));
  await snap('p108-after-placements');
  await submitAndWait(page, '1.08');
  log('page done 1.08');

  // stop here: the cancel evidence (upstream + DB + event chain) is complete
  // for the F1 scope; later pages are not needed for this special run.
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
