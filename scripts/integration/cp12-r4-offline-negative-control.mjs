/**
 * R4 offline negative control (fix round 3): MUST exercise the REAL
 * submitAndWait() call chain, not the isAccepted predicate alone (review
 * round 3 F3 -- a bypassing probe kept passing even if submitAndWait
 * degraded to HTTP-status-only checking).
 *
 * A local mock serves a page whose "下一步" button performs the same
 * FormData fetch the product does; the observer from cp12-playwright-lib is
 * injected via the real addInitScript path. The control then:
 *   - 200+{code:503}: submitAndWait(page,'1.01') MUST REJECT;
 *   - 200+{code:200}: submitAndWait(page,'1.01') MUST RESOLVE;
 *   - the page itself could still read the original response body after the
 *     observer's clone() (no body double-consumption).
 * Exit 0 only when all three hold.
 *
 * Usage: node scripts/integration/cp12-r4-offline-negative-control.mjs
 */
import http from 'node:http';
import { chromium } from 'playwright';
import { resolveChrome, UPSTREAM_OBSERVER, submitAndWait } from './cp12-playwright-lib.mjs';

let bizMode = '503';
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><html><body>
      <button id="next" type="button">下一步</button>
      <script>
        document.getElementById('next').addEventListener('click', async () => {
          const fd = new FormData();
          fd.append('batchCode', 'CP12R4NEG');
          fd.append('examNo', 'CP12R4NEG01');
          fd.append('mark', JSON.stringify({ pageNumber: '1.01' }));
          const r = await fetch('/stu/saveHcMark', { method: 'POST', body: fd });
          // prove the ORIGINAL body is still readable after the observer's clone()
          let code = null; try { code = (await r.json()).code; } catch (e) {}
          window.__r4BodyRead = { status: r.status, code };
        });
      </script></body></html>`);
    return;
  }
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(bizMode === '200'
      ? { code: 200, msg: 'ok', obj: null }
      : { code: 503, msg: 'queue unavailable (mocked business failure)' }));
  });
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
console.log('[r4] mock endpoint on 127.0.0.1:' + port + ' (mode=' + bizMode + ')');

const browser = await chromium.launch({ headless: true, executablePath: resolveChrome() });
const failures = [];
try {
  const context = await browser.newContext();
  await context.addInitScript(UPSTREAM_OBSERVER);
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });

  // negative: HTTP 200 + {code:503} through the REAL submitAndWait
  bizMode = '503';
  try {
    await submitAndWait(page, '1.01', { timeout: 12000, buttonSelector: '#next' });
    failures.push('submitAndWait RESOLVED on HTTP200+{code:503} -- business failure treated as success');
  } catch (e) {
    console.log('[r4] 200+503 via submitAndWait rejected:', String(e).slice(0, 110));
  }
  const bodyRead503 = await page.evaluate(() => window.__r4BodyRead);

  // reset the page state for the control leg (fresh load = fresh observer state)
  await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'domcontentloaded' });
  bizMode = '200';
  let resolved200 = false;
  try {
    await submitAndWait(page, '1.01', { timeout: 12000, buttonSelector: '#next' });
    resolved200 = true;
  } catch (e) {
    failures.push('submitAndWait REJECTED on HTTP200+{code:200} (control): ' + String(e).slice(0, 110));
  }
  const bodyRead200 = await page.evaluate(() => window.__r4BodyRead);
  console.log('[r4] 200+200 via submitAndWait resolved:', resolved200);
  console.log('[r4] page-side original body reads:', JSON.stringify({ bodyRead503, bodyRead200 }));

  // the page itself must have been able to read the body both times
  if (!bodyRead503 || bodyRead503.code !== 503) failures.push('original body unreadable/wrong after observer clone (503 leg): ' + JSON.stringify(bodyRead503));
  if (!bodyRead200 || bodyRead200.code !== 200) failures.push('original body unreadable/wrong after observer clone (200 leg): ' + JSON.stringify(bodyRead200));
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error('R4 NEGATIVE CONTROL FAIL:');
  for (const f of failures) console.error('  -', f);
  process.exit(1);
}
console.log('R4 NEGATIVE CONTROL PASS (real submitAndWait path): 200+{code:503} rejected, '
  + '200+{code:200} resolved, original response bodies still readable');
