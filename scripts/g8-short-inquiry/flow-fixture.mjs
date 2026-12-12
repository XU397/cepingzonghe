import { randomUUID } from 'node:crypto';

// Run with ego-browser against a loopback-only Vite server. All student data is synthetic.
const origin = 'http://127.0.0.1:4197';
const modules = {
  drone: ['g8-drone-imaging', '无人机航拍'],
  mikania: ['g8-mikania-experiment', '薇甘菊防治'],
  pv: ['g8-pv-sand-experiment', '光伏治沙'],
};
const installed = new WeakMap();

function install({ origin, route, flowId, steps, stepIndex, page, renderer, examNo }) {
  if (location.origin !== origin || location.pathname !== route) return;
  const user = { batchCode: '816275', examNo, studentName: '本地验收', url: route };
  const data = {
    isAuthenticated: 'true', currentUser: JSON.stringify(user), 'core.batchCode': user.batchCode,
    'core.examNo': user.examNo, 'core.module/url': route, lastSessionEndTime: String(Date.now()),
  };
  for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  const state = window.shortTest = { marks: [], progress: [], fail: false, errors: [] };
  window.addEventListener('error', e => state.errors.push(e.message));
  window.addEventListener('unhandledrejection', e => state.errors.push(String(e.reason)));
  if (renderer === 'svg' || renderer === 'throw') {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      if (kind !== 'webgl2') return getContext.call(this, kind, ...args);
      if (renderer === 'throw') throw new Error('WebGL2 disabled by local test');
      return null;
    };
  }
  const request = window.fetch.bind(window);
  const ok = obj => Response.json({ code: 200, msg: 'ok', obj });
  window.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin !== origin) throw new Error('Offline test only');
    const path = url.pathname;
    const method = init?.method || input?.method || 'GET';
    if (path.endsWith('/stu/checkSession')) return ok(true);
    if (method === 'POST' && path.endsWith('/stu/saveHcMark')) {
      const body = init.body;
      state.marks.push({ batchCode: body.get('batchCode'), examNo: body.get('examNo'),
        mark: body.get('mark'), failed: state.fail, credentials: init.credentials });
      if (state.fail) return Response.json({ code: 500, msg: '模拟断网' }, { status: 500 });
      return ok(null);
    }
    if (method === 'POST' && path.endsWith('/flows/' + flowId + '/progress')) {
      state.progress.push(JSON.parse(init.body));
      return ok(null);
    }
    if (method === 'GET' && path.endsWith('/flows/' + flowId)) {
      const definition = { flowId, name: '短版探究', displayName: '短版探究', url: route,
        status: 'draft', version: '1.0.0', steps };
      return ok({ definition, progress: { stepIndex, modulePageNum: String(page) } });
    }
    if (/^\/(api|stu)\//.test(path)) throw new Error('Unexpected student API: ' + path);
    return request(input, init);
  };
}

export async function openShortFlow(tab, {
  order = ['drone'], stepIndex = 0, page = 1, renderer = 'auto', examNo = 'G8LOCAL01', seconds,
} = {}) {
  const previous = installed.get(tab);
  if (previous) await tab.cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: previous });
  const flowId = 'short-test-' + randomUUID();
  const route = '/flow/' + flowId;
  const steps = order.map(key => {
    const [submoduleId, displayName] = modules[key];
    return { submoduleId, displayName, transitionPage: null,
      ...(seconds ? { overrides: { timers: { task: seconds } } } : {}) };
  });
  const options = { origin, route, flowId, steps, stepIndex, page, renderer, examNo };
  const { identifier } = await tab.cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `(${install.toString()})(${JSON.stringify(options)})`,
  });
  installed.set(tab, identifier);
  await tab.goto(origin + route);
}
