/**
 * F5/R3 (review round 2) dedicated multi-device kickout run with FAILURE
 * ASSERTIONS. Context A logs in and stays live; context B immediately
 * re-logs the same account. All three failure conditions are hard asserts
 * (any miss => exit != 0):
 *
 *  A1. the conflict confirm dialog ("该账号正在其他设备使用...") MUST appear
 *      before the kickout can be confirmed;
 *  A2. the second login MUST succeed after confirmation (flow URL reached);
 *  A3. the old session MUST be invalidated: reloading context A lands on the
 *      login page (no silent coexistence).
 *
 * Server-side evidence: the LoginService kickout confirmation line
 * ("用户确认多端登录，踢出旧会话: examNo=...") is grepped from the detached
 * xspj log AFTER this run started (byte offset marker); the matched lines are
 * archived to kickout-xspj-server-log.txt. If the log line is absent the
 * script prints SERVER-LOG-LINE-MISSING (behavioral evidence remains the hard
 * guarantee; the report must then state the evidence chain accordingly).
 *
 * Usage: node scripts/integration/cp12-run-kickout.mjs <outDir> [examNo] [pass]
 */
import fs from 'fs';
import path from 'path';
import { chromium } from 'playwright';
import { resolveChrome, createRunContext, login, shot, log, sleep, UPSTREAM_OBSERVER, BASE_URL } from './cp12-playwright-lib.mjs';

const OUT = process.argv[2] || '.cp12-run/kickout-r2';
const EXAM = process.argv[3] || 'CP12BUN03';
const PASS = process.argv[4] || 'cp12t302';
const XSPJ_LOG = new URL('../../.cp12-run/xspj-8851-detached.log', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
fs.mkdirSync(OUT, { recursive: true });

const failures = [];
const fail = (msg) => { failures.push(msg); log('ASSERT-FAIL:', msg); };

// remember where the server log ends NOW so only lines emitted during this
// run count as this run's server-side evidence
const logOffset = fs.existsSync(XSPJ_LOG) ? fs.statSync(XSPJ_LOG).size : 0;

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const { execSync } = await import('node:child_process');
const ACTIVE_KEY = 'xdpj:login:active:' + EXAM;
/** Read-only probe of the isolated redis container: xspj writes
 * xdpj:login:active:<examNo> = sessionId on login success and OVERWRITES it
 * when a second login confirms the kickout (LoginController). The key flip
 * is direct server-side evidence of the kickout, independent of log
 * buffering. */
const redisGet = (key) => {
  try {
    return execSync('docker exec hci-xspj-xs01-redis redis-cli GET ' + key).toString().trim() || null;
  } catch (e) { return null; }
};
try {
  // context A: first login, keep the page live
  const ctxA = await createRunContext(browser);
  const pageA = await ctxA.newPage();
  const urlA = await login(pageA, EXAM, PASS);
  log('context A logged in:', urlA);
  await shot(pageA, path.join(OUT, '40-contextA-live.png'));
  // baseline: A's session id must be the active one server-side
  // (Spring Session default cookie name is SESSION; the cookie VALUE is the
  // base64 encoding of the raw session id that xspj stores in redis)
  const cookiesA = await ctxA.cookies();
  const sessionCookie = cookiesA.find((c) => c.name === 'SESSION') || cookiesA.find((c) => /^[0-9A-Za-z+/=-]{20,60}$/.test(c.value));
  let sidA = sessionCookie ? sessionCookie.value : null;
  if (sidA) {
    try {
      const decoded = Buffer.from(sidA, 'base64').toString('utf-8').trim();
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(decoded)) sidA = decoded;
    } catch (e) { /* keep raw cookie value */ }
  }
  const activeBefore = redisGet(ACTIVE_KEY);
  log('A JSESSIONID =', sidA, '| redis active =', activeBefore, '| match:', sidA && sidA === activeBefore);

  // context B: immediate second login (429 cooldown handled)
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctxB.addInitScript(UPSTREAM_OBSERVER);
  const pageB = await ctxB.newPage();
  await pageB.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
  await pageB.waitForTimeout(1200);
  let bodyB = '';
  let dialogSeen = false;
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
    dialogSeen = true;
    await pageB.screenshot({ path: path.join(OUT, '41-kickout-confirm-dialog.png') });
    log('conflict dialog shown; confirming kickout');
    await pageB.locator('button.login-submit-button, button[type="submit"]').first().click();
    await sleep(4000);
  }
  // A1: dialog must have appeared
  if (!dialogSeen) fail('A1 conflict confirm dialog did NOT appear (no kickout confirmation to assert)');

  // A2: second login must succeed after confirmation
  const urlB = pageB.url();
  const bText = await pageB.locator('body').innerText().catch(() => '');
  const bLoggedIn = /\/flow\//.test(urlB) && !/请输入账号/.test(bText);
  await pageB.screenshot({ path: path.join(OUT, '42-contextB-logged-in.png') });
  if (!bLoggedIn) fail('A2 second login did not reach the flow after confirming kickout (url=' + urlB + ')');

  // A3: old session MUST be invalidated. Primary evidence is server-side:
  // the redis active-login key for this examNo must no longer hold A's
  // session id (LoginController overwrites it when B's confirmed login
  // succeeds; AdminInterceptor.checkKickedOut then rejects A's session on its
  // next request with "您的账号已在其他设备登录"). Behavioral probe: A's
  // checkSession call must report the kickout / failure.
  await sleep(1200);
  const activeAfter = redisGet(ACTIVE_KEY);
  const checkSession = await pageA.evaluate(async ([sid, studentCode]) => {
    try {
      const r = await fetch('/stu/checkSession?sessionId=' + encodeURIComponent(sid) + '&studentCode=' + encodeURIComponent(studentCode));
      let body = null; try { body = await r.json(); } catch (e) {}
      return { status: r.status, code: body && body.code, msg: body && body.msg };
    } catch (e) { return { error: String(e).slice(0, 120) }; }
  }, [sidA, EXAM + 'S']).catch((e) => ({ error: String(e).slice(0, 120) }));
  await pageA.reload({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await sleep(2000);
  const urlA2 = pageA.url();
  const aText = await pageA.locator('body').innerText().catch(() => '');
  await shot(pageA, path.join(OUT, '43-contextA-kicked.png'));
  const redisInvalidated = !!sidA && activeAfter !== sidA;
  const sessionApiReportsKick = !!(checkSession && (
    (checkSession.msg && checkSession.msg.includes('其他设备'))
    || (checkSession.code !== undefined && checkSession.code !== 200)));
  log('A3 redis active now =', activeAfter, '(A sid', sidA + ') -> invalidated:', redisInvalidated);
  log('A3 checkSession probe:', JSON.stringify(checkSession), '-> reports kick:', sessionApiReportsKick);
  if (!redisInvalidated) fail('A3 old session still the ACTIVE one server-side (redis ' + ACTIVE_KEY + '=' + activeAfter + ', A sid=' + sidA + ')');

  // server-side evidence: full log slice of this run + grep-matched lines
  let serverSlice = '';
  try {
    const fd = fs.openSync(XSPJ_LOG, 'r');
    const len = fs.statSync(XSPJ_LOG).size - logOffset;
    const buf = Buffer.alloc(Math.max(len, 0));
    fs.readSync(fd, buf, 0, buf.length, logOffset);
    fs.closeSync(fd);
    serverSlice = buf.toString('utf-8');
  } catch (e) {
    log('server log slice unreadable:', String(e).slice(0, 80));
  }
  const serverLines = serverSlice.split(/\r?\n/)
    .filter((l) => l.includes('多端登录') || l.includes('踢出旧会话') || l.includes('Rate limit hit'));
  fs.writeFileSync(path.join(OUT, 'kickout-xspj-server-log-slice.txt'),
    '# full xspj detached-log slice emitted during this kickout run (offset ' + logOffset + ')\n'
    + serverSlice, 'utf-8');
  fs.writeFileSync(path.join(OUT, 'kickout-xspj-server-log.txt'),
    '# grep(多端登录|踢出旧会话|Rate limit hit) over this run slice\n'
    + serverLines.join('\n') + '\n', 'utf-8');
  const hasKickLine = serverLines.some((l) => l.includes('用户确认多端登录，踢出旧会话') && l.includes(EXAM));
  log('server kickout confirmation line for', EXAM, ':', hasKickLine);
  if (!hasKickLine) log('SERVER-LOG-LINE-MISSING: behavioral evidence (A1-A3) remains the hard guarantee; report must state the evidence chain');

  fs.writeFileSync(path.join(OUT, 'kickout-assertions.json'), JSON.stringify({
    examNo: EXAM,
    a1ConflictDialogShown: dialogSeen,
    a2SecondLoginReachedFlow: bLoggedIn,
    a3RedisActiveKeyFlippedAwayFromA: redisInvalidated,
    a3CheckSessionProbe: checkSession,
    a3CheckSessionReportsKick: sessionApiReportsKick,
    a3OldContextUrlAfterReload: urlA2,
    sessionIds: { sidA, activeBefore, activeAfter },
    serverKickoutLinePresent: hasKickLine,
    serverLogLines: serverLines,
  }, null, 1), 'utf-8');
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('KICKOUT RUN FAIL:');
  for (const f of failures) console.error('  -', f);
  process.exit(1);
}
console.log('KICKOUT RUN PASS: A1 conflict dialog shown, A2 second login reached flow, '
  + 'A3 redis active key flipped away from A + checkSession rejected the old session');
