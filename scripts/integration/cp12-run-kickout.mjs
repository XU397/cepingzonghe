/**
 * F5/R3 kickout run, fix round 3: hardened assertions + redacted artifacts.
 *
 * Failure conditions (any miss => exit != 0):
 *  B0  baseline: A logged in and the redis active key EQUALS A's session id
 *      (a redis READ ERROR is a failure, never "kicked out" -- F1);
 *  A1  the conflict confirm dialog appears;
 *  A2  the second login reaches the flow after confirmation;
 *  A3a redis read OK after kickout, value non-empty and != A's session id;
 *  A3b positive control (behavior): A's saveHcMark call is rejected with
 *      401 "您的账号已在其他设备登录" (AdminInterceptor.checkKickedOut is on
 *      the saveHcMark path; /stu/checkSession is NOT -- it 401s for valid
 *      sessions too and has no discriminating power, review round 3 F1);
 *  A3c negative control: B's saveHcMark call with the SAME replayed bytes is
 *      a CONFIRMED save success -- ALL THREE conditions must hold: no error
 *      field, HTTP status 200, business code 200 (review round 4 F1: the old
 *      form only excluded the kickout 401, so a network error, HTTP200+
 *      {code:503}, an ordinary session-expiry 401 or an HTTP 500 all counted
 *      as "accepted" and let a broken endpoint / invalid B session pass).
 *      The four failure shapes are also mocked offline in --self-test; since
 *      the replay bytes are the row's current stored mark, the successful
 *      upsert is a no-op (row count and content unchanged);
 *  S   server log (GBK-decoded; review round 3 F4 -- the detached log is
 *      written in GBK, previous UTF-8 reads garbled the Chinese lines):
 *      this run's window contains the LoginService kickout confirmation
 *      line for the examNo.
 *
 * F2 credential hygiene: session ids appear ONLY as sha256/16-hex digests in
 * every artifact and log line this script writes; equality relations are
 * recorded as booleans. Full values never touch disk.
 *
 * Usage: node scripts/integration/cp12-run-kickout.mjs <outDir> [examNo] [pass]
 *        node scripts/integration/cp12-run-kickout.mjs --self-test
 */
import fs from 'fs';
import path from 'path';
import crypto from 'node:crypto';
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
import { resolveChrome, createRunContext, login, shot, log, sleep, UPSTREAM_OBSERVER, BASE_URL } from './cp12-playwright-lib.mjs';

/** A3c hard save-success predicate (review round 4 F1). "Valid session save
 * succeeded" requires ALL THREE: no error field (network/transport failure
 * shape), HTTP status 200, business code 200. Anything else -- including the
 * kickout 401, an ordinary session-expiry 401, HTTP200+{code:503} and
 * HTTP 500 -- is a FAILURE. */
const a3cSaveSucceeded = (r) => Boolean(r) && r.error === undefined && r.status === 200 && r.code === 200;

if (process.argv.includes('--self-test')) {
  // Offline negative controls for the A3c predicate (review round 4 F1): the
  // four failure shapes the terminal audit replayed against the OLD weak form
  // (all four were wrongly accepted, 0 failures) plus the kickout-401 shape
  // and the true success shape. Mocked responses only -- no browser, no
  // server; the exact same function object the live run judges A3c with.
  const CASES = [
    { name: 'network error {error:...}', resp: { error: 'TypeError: Failed to fetch' }, expect: false },
    { name: 'HTTP 200 + business code 503', resp: { status: 200, code: 503, msg: 'queue unavailable' }, expect: false },
    { name: 'ordinary session expiry 401', resp: { status: 401, code: 401, msg: 'session已过期，请重新登录' }, expect: false },
    { name: 'HTTP 500', resp: { status: 500, code: 500, msg: '系统异常' }, expect: false },
    { name: 'kickout 401 (A3b shape, control)', resp: { status: 401, code: 401, msg: '您的账号已在其他设备登录' }, expect: false },
    { name: 'HTTP 200 + code 200 (true save success)', resp: { status: 200, code: 200, msg: '保存成功' }, expect: true },
  ];
  let bad = 0;
  for (const c of CASES) {
    const got = a3cSaveSucceeded(c.resp);
    const ok = got === c.expect;
    if (!ok) bad++;
    console.log((ok ? '[ok]   ' : '[FAIL] ') + 'A3c predicate ' + (c.expect ? 'ACCEPTS ' : 'REJECTS ') + c.name
      + '  -> got ' + got);
  }
  if (bad) { console.error('A3C PREDICATE SELF-TEST FAIL: ' + bad + ' case(s) misjudged'); process.exit(1); }
  console.log('A3C PREDICATE SELF-TEST PASS: 4 review failure shapes + kickout 401 rejected, true success accepted ('
    + CASES.length + ' cases)');
  process.exit(0);
}

const OUT = process.argv[2] || '.cp12-run/kickout-r3';
const EXAM = process.argv[3] || 'CP12BUN03';
const PASS = process.argv[4] || 'cp12t302';
const XSPJ_LOG = new URL('../../.cp12-run/xspj-8851-detached.log', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ACTIVE_KEY = 'xdpj:login:active:' + EXAM;
fs.mkdirSync(OUT, { recursive: true });

const failures = [];
const fail = (msg) => { failures.push(msg); log('ASSERT-FAIL:', msg); };
const digest = (v) => v ? crypto.createHash('sha256').update(String(v)).digest('hex').slice(0, 16) : null;

/** Read-only redis GET with EXPLICIT success discrimination: {ok, value}.
 * ok=false (exec failure / empty output) is a failure state, never a
 * kickout verdict (fix round 3 F1). */
const redisGet = (key) => {
  try {
    const out = execSync('docker exec hci-xspj-xs01-redis redis-cli GET ' + key).toString();
    const value = out.trim();
    if (value === '' ) return { ok: false, value: null, error: 'empty output' };
    return { ok: true, value, error: null };
  } catch (e) { return { ok: false, value: null, error: String(e).slice(0, 100) }; }
};

// byte offset + wall-clock markers so only lines emitted during THIS run count
const logOffset = fs.existsSync(XSPJ_LOG) ? fs.statSync(XSPJ_LOG).size : 0;
const runStartedAt = new Date();

/** Read this run's log slice decoded as GBK (F4: the detached log is GBK;
 * UTF-8 decoding garbles the Chinese kickout lines and defeats grepping). */
const readLogSliceGbk = () => {
  const raw = fs.readFileSync(XSPJ_LOG);
  const buf = raw.subarray(logOffset);
  let text;
  try {
    text = new TextDecoder('gbk').decode(buf);
  } catch (e) {
    text = buf.toString('utf-8'); // last resort; gbk is expected to exist in node's ICU
  }
  return text;
};

/** F2 credential hygiene: AdminInterceptor lines like "学生被踢出: ...
 * currentSession=<uuid>, activeSession=<uuid>" carry FULL session ids inside
 * the log itself. Archive digests instead (same value -> same digest, so
 * alignment across lines stays checkable). */
const sanitizeUuids = (text) => text.replace(
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi,
  (m) => 'sha256:' + digest(m));

/** Replay the CURRENT stored mark for a page through a context's session:
 * A (kicked) must get the kickout 401, B (valid) must not. Same bytes =>
 * the successful upsert is a content no-op. */
const callSaveHcMark = async (page, batchCode, examNo, markJson) => page.evaluate(async ([bc, en, mk]) => {
  const fd = new FormData();
  fd.append('batchCode', bc);
  fd.append('examNo', en);
  fd.append('mark', mk);
  const r = await fetch('/stu/saveHcMark', { method: 'POST', body: fd });
  let body = null; try { body = await r.json(); } catch (e) {}
  return { status: r.status, code: body && body.code, msg: body && body.msg };
}, [batchCode, examNo, markJson]);

// the mark bytes to replay: the CURRENT DB row for page 2.01 of this exam
// (read back via base64 so the bytes are exactly what is stored)
const readStoredMark = () => {
  const sql = "select replace(to_base64(mark), char(10), '') from te_CP12BUN3_hc_mark where exam_no='" + EXAM + "' and page_num=201";
  // HCI-CP-14 r1/F1: credential via the MYSQL_PWD environment channel
  // (docker exec --env), never a `-p<pwd>` argv concatenation -- an
  // argv-borne password is echoed by Node error traces. Same transport as
  // dump-db-rows.py / build-db-index.py / cp13-build-db-index.py (r1/F7).
  const b64 = execSync(
    'docker exec --env MYSQL_PWD hci-xspj-xs01-mysql mysql -uroot appraisal -N -B -e "' + sql + '"',
    { env: { ...process.env, MYSQL_PWD: process.env.CP12_MYSQL_PASS } }
  ).toString().trim();
  return Buffer.from(b64, 'base64').toString('utf-8');
};

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
let a3b = null, a3c = null, baseline = null, flipped = null, logKickLines = [];
try {
  // context A: first login, keep the page live
  const ctxA = await createRunContext(browser);
  const pageA = await ctxA.newPage();
  const urlA = await login(pageA, EXAM, PASS);
  log('context A logged in:', urlA);
  await shot(pageA, path.join(OUT, '40-contextA-live.png'));
  const cookiesA = await ctxA.cookies();
  const sessionCookie = cookiesA.find((c) => c.name === 'SESSION') || cookiesA.find((c) => /^[0-9A-Za-z+/=-]{20,60}$/.test(c.value));
  let sidA = sessionCookie ? sessionCookie.value : null;
  if (sidA) {
    try {
      const decoded = Buffer.from(sidA, 'base64').toString('utf-8').trim();
      if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(decoded)) sidA = decoded;
    } catch (e) { /* keep raw */ }
  }
  // B0 baseline assertion (hard): redis read OK and active == A sid
  baseline = redisGet(ACTIVE_KEY);
  const baselineMatch = !!(sidA && baseline.ok && baseline.value === sidA);
  log('B0 baseline: redis ok=' + baseline.ok, 'activeDigest=' + digest(baseline.value), 'sidADigest=' + digest(sidA), 'match=' + baselineMatch);
  if (!baselineMatch) fail('B0 baseline failed (redis ok=' + baseline.ok + ' err=' + (baseline.error || '-') + ')');

  // the exact bytes to replay for A3b/A3c
  const storedMark = readStoredMark();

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
  if (!dialogSeen) fail('A1 conflict confirm dialog did NOT appear');

  const urlB = pageB.url();
  const bText = await pageB.locator('body').innerText().catch(() => '');
  const bLoggedIn = /\/flow\//.test(urlB) && !/请输入账号/.test(bText);
  await pageB.screenshot({ path: path.join(OUT, '42-contextB-logged-in.png') });
  if (!bLoggedIn) fail('A2 second login did not reach the flow after confirming kickout (url=' + urlB + ')');

  // A3a: redis read OK, non-empty, != A's sid
  await sleep(1200);
  flipped = redisGet(ACTIVE_KEY);
  const flipOk = !!(flipped.ok && flipped.value && baseline.ok && flipped.value !== baseline.value);
  log('A3a redis after kickout: ok=' + flipped.ok, 'activeDigest=' + digest(flipped.value), 'changed=' + flipOk);
  if (!flipOk) fail('A3a redis active key did not flip (ok=' + flipped.ok + ' err=' + (flipped.error || '-') + ')');

  // A3b positive control: A's saveHcMark must be rejected as kicked-out
  a3b = await callSaveHcMark(pageA, 'CP12BUN3', EXAM, storedMark).catch((e) => ({ error: String(e).slice(0, 120) }));
  const a3bKicked = !!(a3b && a3b.status === 401 && a3b.msg && a3b.msg.includes('其他设备'));
  log('A3b kicked session saveHcMark ->', JSON.stringify(a3b), '=> kicked-rejection:', a3bKicked);
  if (!a3bKicked) fail('A3b old session saveHcMark was NOT rejected as kicked-out');

  // A3c negative control (hard, review round 4 F1): B's identical call must be
  // a CONFIRMED save success -- no error + HTTP 200 + business code 200. The
  // old "not the kickout 401" form accepted network errors, 200+{code:503},
  // ordinary session-expiry 401s and HTTP 500s (all four mocked in
  // --self-test and each judged fail there).
  a3c = await callSaveHcMark(pageB, 'CP12BUN3', EXAM, storedMark).catch((e) => ({ error: String(e).slice(0, 120) }));
  const a3cAccepted = a3cSaveSucceeded(a3c);
  log('A3c valid session saveHcMark ->', JSON.stringify(a3c), '=> save-success(no-error + http200 + code200):', a3cAccepted);
  if (!a3cAccepted) fail('A3c valid session saveHcMark NOT a confirmed save success '
    + '(requires no-error && HTTP200 && code200; got ' + JSON.stringify(a3c) + ')');

  // S: server log evidence, GBK-decoded, within this run's window
  await sleep(1500);
  const slice = readLogSliceGbk();
  logKickLines = slice.split(/\r?\n/).filter((l) => l.includes('用户确认多端登录，踢出旧会话') && l.includes(EXAM));
  const hasKickLine = logKickLines.length > 0;
  log('S server kickout confirmation lines in this window:', logKickLines.length);
  if (!hasKickLine) fail('S server log kickout confirmation line missing from this run window (GBK-decoded)');
  fs.writeFileSync(path.join(OUT, 'kickout-xspj-server-log.txt'),
    '# LoginService kickout confirmation lines, GBK-decoded, this run window (offset ' + logOffset + ', started ' + runStartedAt.toISOString() + ')\n'
    + logKickLines.join('\n') + '\n', 'utf-8');
  // slice archived with uuid-shaped session values digested (F2: interceptor
  // lines carry currentSession/activeSession in full)
  fs.writeFileSync(path.join(OUT, 'kickout-xspj-server-log-slice.txt'),
    '# full detached-log slice of this run, GBK-decoded, uuid session values digested\n'
    + sanitizeUuids(slice), 'utf-8');

  await shot(pageA, path.join(OUT, '43-contextA-kicked.png'));

  // F2: assertions artifact carries DIGESTS and equality relations only
  fs.writeFileSync(path.join(OUT, 'kickout-assertions.json'), JSON.stringify({
    examNo: EXAM,
    b0BaselineMatch: baselineMatch,
    a1ConflictDialogShown: dialogSeen,
    a2SecondLoginReachedFlow: bLoggedIn,
    a3aRedisReadOkAndKeyFlipped: flipOk,
    a3bKickedSaveHcMarkRejected401: a3bKicked,
    a3cValidSessionSaveHcMarkAccepted: a3cAccepted,
    a3cCriteria: 'no-error && httpStatus==200 && bizCode==200 (review round 4 F1 hard form)',
    serverKickoutLinePresent: hasKickLine,
    sessionIdsRedacted: {
      baselineActiveDigest: digest(baseline && baseline.value),
      sidADigest: digest(sidA),
      afterActiveDigest: digest(flipped && flipped.value),
      baselineEqualsSidA: !!(baseline.ok && sidA && baseline.value === sidA),
      afterDiffersFromBaseline: !!(flipped.ok && baseline.ok && flipped.value !== baseline.value),
    },
    a3bResponse: a3b, // contains only status/code/msg, no credentials
    a3cResponse: a3c,
    serverKickLines: logKickLines,
  }, null, 1), 'utf-8');
} finally {
  await browser.close();
}

if (failures.length) {
  console.error('KICKOUT RUN FAIL:');
  for (const f of failures) console.error('  -', f);
  process.exit(1);
}
console.log('KICKOUT RUN PASS: B0 baseline asserted, A1 dialog, A2 second login, '
  + 'A3a redis read-ok + flip, A3b kicked 401 positive control, '
  + 'A3c valid-session save-success hard negative control (no-error + HTTP200 + code200), S GBK log line');
