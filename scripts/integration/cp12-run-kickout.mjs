/**
 * F5 dedicated multi-device kickout run: context A logs in and stays live,
 * context B immediately re-logs the same account -- the conflict confirm
 * dialog appears; confirming kicks A's session (xspj logs the kickout).
 *
 * Usage: node scripts/integration/cp12-run-kickout.mjs <outDir>
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { resolveChrome, createRunContext, login, shot, log, sleep, UPSTREAM_OBSERVER, BASE_URL } from './cp12-playwright-lib.mjs';

const OUT = process.argv[2] || '.cp12-run/kickout';
const EXAM = process.argv[3] || 'CP12BUN03';
const PASS = process.argv[4] || 'cp12t302';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });

// context A: first login, keep the page live
const ctxA = await createRunContext(browser);
const pageA = await ctxA.newPage();
const urlA = await login(pageA, EXAM, PASS);
log('context A logged in:', urlA);
await shot(pageA, path.join(OUT, '40-contextA-live.png'));

// context B: immediate second login -> conflict dialog expected
// (the login endpoint throttles repeated attempts: 429 -> 60s cooldown; wait it out)
const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await ctxB.addInitScript(UPSTREAM_OBSERVER);
const pageB = await ctxB.newPage();
await pageB.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
await pageB.waitForTimeout(1200);
let bodyB = '';
for (let attempt = 0; attempt < 3; attempt++) {
  await pageB.locator('input[placeholder="请输入账号"]').fill(EXAM);
  await pageB.locator('input[placeholder="请输入密码"]').fill(PASS);
  await pageB.locator('button.login-submit-button, button[type="submit"]').first().click();
  await sleep(2500);
  bodyB = await pageB.locator('body').innerText().catch(() => '');
  if (bodyB.includes('请求过于频繁')) {
    const waitSec = (bodyB.match(/请等待\s*(\d+)\s*秒/) || [0, 65])[1];
    log('login throttled (429); waiting', waitSec, 's for cooldown');
    await sleep((Number(waitSec) + 5) * 1000);
    continue;
  }
  break;
}
if (bodyB.includes('其他设备')) {
  await pageB.screenshot({ path: path.join(OUT, '41-kickout-confirm-dialog.png') });
  log('conflict dialog shown; confirming kickout');
  await pageB.locator('button.login-submit-button, button[type="submit"]').first().click();
  await sleep(4000);
} else {
  log('no conflict dialog (body head):', bodyB.slice(0, 120).replace(/\n/g, ' '));
}
await pageB.screenshot({ path: path.join(OUT, '42-contextB-logged-in.png') });

// context A should now be kicked: session invalid -> login prompt or notice
await sleep(2500);
await shot(pageA, path.join(OUT, '43-contextA-kicked.png'));
const bodyA = await pageA.locator('body').innerText().catch(() => '');
log('context A after kick (excerpt):', bodyA.slice(0, 160).replace(/\n/g, ' '));
fs.writeFileSync(path.join(OUT, 'kickout-body-texts.json'), JSON.stringify({
  contextBDialogSeen: bodyB.includes('其他设备'),
  contextAAfter: bodyA.slice(0, 400),
}, null, 1), 'utf-8');
await browser.close();
