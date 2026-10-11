/**
 * HCI-CP-12 fix round 1 shared Playwright driver library (committed per F5:
 * reviewer asked for verifiable browser evidence -- the round-1 runs left no
 * scripts in the repo).
 *
 * Provides: chrome resolution, a login helper against the real login page,
 * an upstream capture observer (fetch wrapper, observe-only) that persists
 * every /stu/saveHcMark FormData payload to localStorage so a mid-flow page
 * reload no longer drops earlier captures (round-1 honey gap root cause),
 * plus artifact helpers (trace/video/screenshots/upstream dump).
 *
 * Usage: node scripts/integration/cp12-run-<flow>.mjs (each run script keeps
 * its own per-page actions; this file holds the reusable machinery).
 */
import fs from 'fs';
import path from 'path';

export const BASE_URL = process.env.CP12_BASE_URL || 'http://localhost:5231';
export const CHROME = process.env.CP12_CHROME
  || 'C:/Users/chenx/AppData/Local/ms-playwright/chromium-1232/chrome-win64/chrome.exe';

export function resolveChrome() {
  if (fs.existsSync(CHROME)) return CHROME;
  throw new Error('Chromium executable not found; set CP12_CHROME (run npx playwright install if needed)');
}

// Observe-only fetch wrapper. Records the raw mark JSON string exactly as it
// goes on the wire (the upstream request bytes) and mirrors the array into
// localStorage so reloads keep earlier submissions.
export const UPSTREAM_OBSERVER = `
(() => {
  const KEY = 'cp12_upstream_log';
  const restore = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  window.__cp12Upstream = restore();
  const origFetch = window.fetch.bind(window);
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(window.__cp12Upstream)); } catch (e) {} };
  window.fetch = async (...args) => {
    let rec = null;
    try {
      const [input, init] = args;
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      if (url.includes('/saveHcMark') && init && init.body instanceof FormData) {
        const fields = {};
        for (const [k, v] of init.body.entries()) fields[k] = typeof v === 'string' ? v : String(v && v.name || v);
        rec = { ts: new Date().toISOString(), url, batchCode: fields.batchCode, examNo: fields.examNo, mark: fields.mark, status: null };
        window.__cp12Upstream.push(rec);
        persist();
      }
    } catch (e) {}
    const resp = await origFetch(...args);
    if (rec) { try { rec.status = resp.status; persist(); } catch (e) {} }
    return resp;
  };
})();
`;

export async function createRunContext(browser, { videoDir } = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: videoDir ? { dir: videoDir } : undefined,
  });
  await context.addInitScript(UPSTREAM_OBSERVER);
  return context;
}

export async function login(page, examNo, password) {
  await page.goto(BASE_URL + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  await page.locator('input[placeholder="请输入账号"]').fill(examNo);
  await page.locator('input[placeholder="请输入密码"]').fill(password);
  const submit = page.locator('button.login-submit-button, button[type="submit"]').first();
  await submit.click();
  // Multi-device conflict: xspj answers the first attempt with "该账号正在其他
  // 设备使用，继续登录将使对方下线，是否继续？"; submitting again confirms the
  // kickout (same path a student takes). Observed-in-round-1 session behavior.
  try {
    await page.waitForURL(/\/flow\//, { timeout: 12000 });
  } catch {
    const body = await page.locator('body').innerText().catch(() => '');
    if (body.includes('其他设备')) {
      await submit.click();
      await page.waitForURL(/\/flow\//, { timeout: 30000 });
    } else {
      throw new Error('login did not reach /flow/; body head: ' + body.slice(0, 200));
    }
  }
  await page.waitForTimeout(1500);
  return page.url();
}

export async function currentHeading(page) {
  try { return (await page.locator('h1').first().innerText({ timeout: 3000 })).trim(); }
  catch { return ''; }
}

/** Wait until the page has actually flipped: the h1 heading changed away from
 * the previous page's heading AND the next/submit button is enabled and
 * stable (not "提交中..."). Progress-bar text spans multiple DOM nodes, so
 * heading change is the reliable page-arrival signal. Transitional windows
 * where the old page is still mounted must not be acted on (honey 1.09->1.10
 * lesson). */
export async function waitForReady(page, { prevHeading = null, timeout = 45000 } = {}) {
  if (prevHeading !== null) {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      const h = await currentHeading(page);
      if (h && h !== prevHeading) break;
      await sleep(400);
    }
  }
  const btn = page.locator('button:has-text("下一步")').last();
  await btn.waitFor({ state: 'visible', timeout });
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await btn.isEnabled()) {
      await sleep(700);
      if (await btn.isEnabled() && (await btn.innerText()).includes('下一步')) return;
    } else {
      await sleep(400);
    }
  }
  throw new Error('next button never became enabled');
}

const pageNo = (r) => { try { return JSON.parse(r.mark).pageNumber; } catch { return null; } };

/** Click the "下一步" submit button and wait for THIS page's saveHcMark to be
 * accepted (HTTP 200) upstream. Observing the fetch alone is not success:
 * during the aborted round an xspj outage produced three fetch attempts per
 * page that never reached the server -- the driver must fail closed on
 * non-200 responses instead of counting mere attempts. */
export async function submitAndWait(page, pageNumber, { timeout = 60000, buttonSelector = 'button:has-text("下一步")' } = {}) {
  const okBefore = (await readUpstream(page)).filter((r) => pageNo(r) === pageNumber && r.status === 200).length;
  const btn = page.locator(buttonSelector).last();
  await btn.waitFor({ state: 'visible', timeout });
  await btn.click();
  const target = okBefore + 1;
  const start = Date.now();
  let lastAttempts = null;
  while (Date.now() - start < timeout) {
    const recs = await readUpstream(page);
    const hits = recs.filter((r) => pageNo(r) === pageNumber);
    const ok = hits.filter((r) => r.status === 200);
    if (ok.length >= target) return hits;
    lastAttempts = hits;
    await sleep(300);
  }
  throw new Error('page ' + pageNumber + ' not saved (last attempts: '
    + JSON.stringify((lastAttempts || []).map((r) => r.status)) + ') within ' + timeout + 'ms');
}

export async function upstreamCount(page) {
  return page.evaluate(() => window.__cp12Upstream.length);
}

export async function readUpstream(page, examNo) {
  const all = await page.evaluate(() => window.__cp12Upstream);
  return examNo ? all.filter((r) => r.examNo === examNo) : all;
}

export async function dumpUpstream(page, file, examNo) {
  const recs = await readUpstream(page, examNo);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(recs, null, 1), 'utf-8');
  return recs.length;
}

export async function shot(page, file) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await page.screenshot({ path: file, fullPage: false });
}

export function log(...args) {
  console.log('[cp12]', new Date().toISOString().slice(11, 19), ...args);
}

export const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
