import { randomUUID } from 'node:crypto';

const origin = 'http://127.0.0.1:4188';
const fixtureScripts = new WeakMap();

// Applies only to the loopback Vite mock server and only to this test tab.
function installFixture({ origin, flowId, route, pageNumber, scene1Response }) {
  if (location.origin !== origin || location.pathname !== route) return;

  const user = { batchCode: '250619', examNo: 'campus-e2e', studentName: '校园寻踪本地验收', url: route };
  localStorage.setItem('isAuthenticated', 'true');
  localStorage.setItem('currentUser', JSON.stringify(user));
  localStorage.setItem('core.batchCode', user.batchCode);
  localStorage.setItem('core.examNo', user.examNo);
  localStorage.setItem('core.module/url', route);
  localStorage.setItem('lastSessionEndTime', String(Date.now()));
  if (scene1Response) sessionStorage.setItem('g4-campus-experiment:scene1ResponseId', scene1Response);
  else if (pageNumber === 1) sessionStorage.removeItem('g4-campus-experiment:scene1ResponseId');

  const state = { marks: [], progress: [], sceneStorageWrites: [], failingSubmission: false, failureStart: 0 };
  window.campusFlowTest = state;
  const setStorageItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (this === window.localStorage && /^g4-campus-scene\d+/.test(key)) {
      state.sceneStorageWrites.push(key);
    }
    return setStorageItem.call(this, key, value);
  };
  const fetchFromApp = window.fetch.bind(window);
  const success = obj => Response.json({ code: 200, msg: 'ok', obj });
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== origin) return fetchFromApp(input, init);
    const method = init?.method ?? (input instanceof Request ? input.method : 'GET');
    if (url.pathname === '/stu/checkSession') return success(true);
    if (url.pathname === '/stu/saveHcMark' && method === 'POST') {
      const failed = state.failingSubmission;
      state.marks.push({ mark: JSON.parse(init.body.get('mark')), failed });
      if (failed) return Response.json({ code: 500, msg: '模拟提交失败' }, { status: 500 });
      return success(null);
    }
    if (url.pathname.includes(`/flows/${flowId}/progress`) && method === 'POST') {
      state.progress.push(JSON.parse(init.body));
      return success(null);
    }
    if (url.pathname.endsWith(`/flows/${flowId}`) && method === 'GET') {
      const definition = {
        flowId,
        name: '校园寻踪',
        displayName: '校园寻踪',
        url: route,
        status: 'draft',
        version: '1.0.0',
        steps: [{ submoduleId: 'g4-campus-experiment', displayName: '校园寻踪', transitionPage: null }],
      };
      return success({ definition, progress: { stepIndex: 0, modulePageNum: String(pageNumber) } });
    }
    return fetchFromApp(input, init);
  };
}

export async function openCampusFlow(page, { pageNumber = 1, scene1Response = null } = {}) {
  const previous = fixtureScripts.get(page);
  if (previous) await page.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: previous });
  const flowId = `g4-campus-e2e-${randomUUID()}`;
  const route = `/flow/${flowId}`;
  const options = { origin, flowId, route, pageNumber, scene1Response };
  const { identifier } = await page.cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${installFixture.toString()})(${JSON.stringify(options)})`,
  });
  fixtureScripts.set(page, identifier);
  await page.goto(`${origin}${route}`);
}

export async function failNextSubmission(page) {
  await page.evaluate(() => {
    const state = window.campusFlowTest;
    state.failureStart = state.marks.length;
    state.failingSubmission = true;
  });
}

export async function waitForSubmissionFailure(page) {
  // Fail every automatic attempt until the page offers a user-initiated retry.
  await page.waitForFunction(() => {
    const state = window.campusFlowTest;
    const attempts = state.marks.slice(state.failureStart);
    return attempts.length >= 3 && attempts.every(attempt => attempt.failed) &&
      Boolean(document.querySelector("[class*='errorTray']"));
  }, undefined, { timeout: 15000 });
  await page.evaluate(() => { window.campusFlowTest.failingSubmission = false; });
}

export async function submissions(page) {
  return page.evaluate(() => window.campusFlowTest.marks);
}

export async function waitForFlowCompletion(page) {
  await page.waitForSelector("loc=role:button[name='退出，结束测试']", { state: 'visible', timeout: 15000 });
  await page.waitForFunction(
    () => window.campusFlowTest.progress.some(item => item.completed && item.modulePageNum === '999'),
    undefined,
    { timeout: 15000 },
  );
}
