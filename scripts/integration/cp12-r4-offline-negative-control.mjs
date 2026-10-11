/**
 * R4 (review round 2) offline negative control: the shared driver must treat
 * "HTTP 200 + {code:503}" business failures as NOT accepted.
 *
 * Spins a local mock endpoint answering /stu/saveHcMark with HTTP 200 and a
 * configurable business code, drives the real observer (fetch wrapper from
 * cp12-playwright-lib) in a real Chromium page, and asserts:
 *   1. bizCode=503 response -> captured record has {status:200, bizCode:503}
 *      and isAccepted(rec) === false (submitAndWait must fail);
 *   2. bizCode=200 response -> isAccepted(rec) === true (control).
 * Exit 0 only when both hold.
 *
 * Usage: node scripts/integration/cp12-r4-offline-negative-control.mjs
 */
import http from 'node:http';
import { chromium } from 'playwright';
import { resolveChrome, UPSTREAM_OBSERVER, isAccepted } from './cp12-playwright-lib.mjs';

let bizMode = '503';
const server = http.createServer((req, res) => {
  if (req.url === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end('<!doctype html><title>r4-mock</title>');
    return;
  }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Headers': '*',
    });
    res.end(JSON.stringify(bizMode === '200'
      ? { code: 200, msg: 'ok', obj: null }
      : { code: 503, msg: 'queue unavailable (mocked business failure)' }));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log('[r4] mock endpoint on 127.0.0.1:' + port + ' (mode=' + bizMode + ')');

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const context = await browser.newContext();
await context.addInitScript(UPSTREAM_OBSERVER);
const page = await context.newPage();
// same-origin landing on the mock server (about:blank blocks network fetches)
await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });

async function postCapture() {
  return page.evaluate(async () => {
    const fd = new FormData();
    fd.append('batchCode', 'CP12R4NEG');
    fd.append('examNo', 'CP12R4NEG01');
    fd.append('mark', JSON.stringify({ pageNumber: '1.01' }));
    await fetch(`/stu/saveHcMark`, { method: 'POST', body: fd });
    return window.__cp12Upstream;
  }, port);
}

let failures = [];
try {
  // negative: HTTP 200 + {code:503}
  bizMode = '503';
  let recs = await postCapture();
  let rec = recs[recs.length - 1];
  console.log('[r4] 200+503 captured:', JSON.stringify({ status: rec.status, bizCode: rec.bizCode }));
  if (rec.status !== 200 || rec.bizCode !== 503) failures.push('capture wrong: ' + JSON.stringify({ status: rec.status, bizCode: rec.bizCode }));
  if (isAccepted(rec)) failures.push('isAccepted(200+503) must be FALSE -- business failure would be treated as success');

  // control: HTTP 200 + {code:200}
  bizMode = '200';
  recs = await postCapture();
  rec = recs[recs.length - 1];
  console.log('[r4] 200+200 captured:', JSON.stringify({ status: rec.status, bizCode: rec.bizCode }));
  if (!isAccepted(rec)) failures.push('isAccepted(200+200) must be TRUE (control)');
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error('R4 NEGATIVE CONTROL FAIL:');
  for (const f of failures) console.error('  -', f);
  process.exit(1);
}
console.log('R4 NEGATIVE CONTROL PASS: HTTP200+{code:503} judged NOT accepted; {code:200} control accepted');
