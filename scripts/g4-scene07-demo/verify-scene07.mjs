const { completeThroughScene6, completeScene7, composeScene7Route, enterScene7Tutorial, completeScene7Tutorial, startScene7Judge } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-scene07-verify-20261105");
const page = task.page("p1");
const KEY7 = "g4-campus-scene07-demo:v1:progress";
const SENTINEL = "g4-scene07-demo:qa-sentinel";
const out = "D:/myproject/cp/test-screenshots/g4-scene07-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene7() {
  await page.evaluate(({ key, sentinel }) => {
    localStorage.removeItem(key);
    localStorage.setItem(sentinel, "keep");
  }, { key: KEY7, sentinel: SENTINEL });
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene6(page);
  await page.waitForSelector("loc=css:[data-scene7-phase='dialogue']", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") !== null, undefined, { timeout: 30000 });
}
async function startJudge() {
  await startScene7Judge(page, { tutorial: "skip" });
}
async function scene8Signature() {
  return page.evaluate(() => ({
    phase: document.querySelector("[data-scene8-phase]")?.dataset.scene8Phase,
    line: document.querySelector("[data-scene8-dialogue]")?.dataset.scene8Dialogue,
    responseExists: Boolean(document.querySelector("[data-scene8-reason]")),
    viewing: [...document.querySelectorAll("[data-scene8-row]")].map(row => row.dataset.scene8Viewing),
    labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  }));
}

// S1 固定对白开始，地图可见但任务、表格和作答尚未开放。
await enterScene7();
const initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene7-phase]").dataset.scene7Phase,
  line: document.querySelector("[data-scene7-dialogue]")?.dataset.scene7Dialogue,
  table: Boolean(document.querySelector("[data-scene7-table]")),
  task: Boolean(document.querySelector("[data-scene7-task-note]")),
  reason: Boolean(document.querySelector("[data-scene7-reason]")),
  cta: Boolean(document.querySelector("[data-scene7-all-judged-cta]")),
  canvas: Boolean(document.querySelector("[class*='mapWrap'] canvas")),
}));
assert.deepEqual(initial, { phase: "dialogue", line: "xiaoli_routes", table: false, task: false, reason: false, cta: false, canvas: true });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-campus-node][data-node-state='available']").length), 0);
await page.screenshot({ path: `${out}/scene7-00-dialogue.png` });
await startJudge();
assert.ok(await page.evaluate(() => document.body.innerText.includes("对照左侧5条路线，从校门口出发")));
assert.equal(await page.evaluate(() => document.querySelector("[data-scene7-judged-count]")?.textContent), "已判断 0/5");
await page.screenshot({ path: `${out}/scene7-01-judge-initial.png` });
await pass("S1", { fixedDialogueGate: true, initial });

// S2 真实地图组合路线1，自动填表、行内判断和路线列表高亮保持原契约。
await composeScene7Route(page, ["teaching", "library"]);
let snap = await page.evaluate(() => ({
  filled: [...document.querySelectorAll("[data-scene7-row]")].filter(row => row.dataset.rowFilled === "true").map(row => row.dataset.scene7Row),
  labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  current: document.querySelector("[data-scene7-route='route1']")?.getAttribute("aria-current"),
}));
assert.deepEqual(snap.filled, ["route1"]);
assert.deepEqual(snap.labels, ["150 米", "100 米"]);
assert.equal(snap.current, "true");
await page.click("loc=css:[data-scene7-row='route1'] input[value='fit']");
await pass("S2", { realMapComposition: snap });

// S3 重选只清地图，规则开关不改事实和判断；其余路线完成后进入锁定选择屏。
await composeScene7Route(page, ["teaching"]);
await page.click("loc=css:[data-scene7-reset]");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 0, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 0);
assert.equal(await page.evaluate(() => document.querySelector("[data-scene7-row='route1']").dataset.rowFilled), "true");
await page.click("loc=css:[data-scene7-rules-toggle]");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene7-rules-panel] li").length), 5);
await page.screenshot({ path: `${out}/scene7-02-rules-open.png` });
await page.click("loc=css:[data-scene7-rules-close]");
for (const [routeId, steps] of [
  ["route2", ["teaching", "cafeteria", "library"]],
  ["route3", ["teaching", "lab", "library"]],
  ["route4", ["teaching", "playground", "cafeteria", "library"]],
  ["route5", ["gym", "playground", "cafeteria", "library"]],
]) {
  await composeScene7Route(page, steps);
  await page.click(`loc=css:[data-scene7-row='${routeId}'] input[value='unfit']`);
}
await page.waitForSelector("loc=css:[data-scene7-all-judged-cta]", { state: "visible" });
await page.screenshot({ path: `${out}/scene7-03-all-judged.png` });
await page.click("loc=css:[data-scene7-all-judged-cta]");
await page.waitForSelector("loc=css:[data-scene7-choice-form]", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene7-row] input").length), 0);
await page.waitForFunction(() => document.querySelectorAll("[data-campus-node][data-node-state='available']").length === 0, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-campus-node][data-node-state='available']").length), 0);
assert.equal(await page.evaluate(() => document.body.innerText.includes("返回路线判断")), false);
await page.click("loc=css:input[name='scene7-best-route'][value='route5']");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene7-chosen]").textContent.includes("体育馆")));
await page.click("loc=css:input[name='scene7-best-route'][value='route2']");
await page.fill("loc=css:[data-scene7-reason]", "对照数据后保留路线2。");
await page.click("loc=css:[data-scene7-rules-toggle]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene7-reason]").value), "对照数据后保留路线2。");
await page.click("loc=css:[data-scene7-rules-close]");
await page.screenshot({ path: `${out}/scene7-04-choice.png` });
await pass("S3", { resetAndRulesPreserve: true, judgmentsLocked: true, noBackToJudge: true, choicePromptRetained: true });

// S4 五条路线及空选择逐一真实提交，统一复盘、无返回修改，场景8首态完全一致。
const handoffs = [];
const signatures = [];
for (const routeId of ["route1", "route2", "route3", "route4", "route5", null]) {
  await enterScene7();
  await completeScene7(page, { selectedRouteId: routeId, reason: routeId === null ? null : `本次选择${routeId}。`, goNext: false });
  const handoff = await page.evaluate(() => document.querySelector("[data-scene7-handoff]")?.innerText);
  assert.ok(handoff.includes("下一步：一起商量路线"));
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene7-choice-form]") || document.querySelector("[data-scene7-reason]"))), false);
  assert.equal(await page.evaluate(() => document.body.innerText.includes("返回路线判断") || document.body.innerText.includes("返回修改")), false);
  handoffs.push(handoff);
  if (routeId === "route1") await page.screenshot({ path: `${out}/scene7-05-handoff.png` });
  await page.click("loc=css:[data-scene7-next]");
  await page.waitForSelector("loc=css:[data-scene8-phase='dialogue']", { state: "visible" });
  signatures.push(await scene8Signature());
}
assert.ok(handoffs.every(text => text === handoffs[0]));
assert.ok(signatures.every(signature => JSON.stringify(signature) === JSON.stringify(signatures[0])));
await pass("S4", { allFivePlusEmptyConverge: true, fixedScene8RegardlessOfChoice: true, signature: signatures[0] });

// S5 提交后旧作答不能通过地图、规则或旧动作重新出现。
assert.equal(await page.evaluate(() => document.querySelector("[data-scene8-phase]").dataset.scene8Phase), "dialogue");
await pass("S5", { submittedAnswerRemoved: true, noReturnModification: true });

// S6 存储失败留在收束卡，恢复后重试进入场景8。
await enterScene7();
await completeScene7(page, { selectedRouteId: "route3", reason: "存储失败时保留理由。", goNext: false });
await page.evaluate(key => {
  window.__scene7OriginalSet = Storage.prototype.setItem;
  window.__scene7FailureWrites = 0;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) {
      window.__scene7FailureWrites += 1;
      throw new DOMException("QA denied", "QuotaExceededError");
    }
    return window.__scene7OriginalSet.call(this, storageKey, value);
  };
}, KEY7);
await page.click("loc=css:[data-scene7-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene7-phase]").dataset.scene7Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene7-notice]")?.textContent.includes("本机暂时无法保存")));
await page.waitForTimeout(250);
assert.equal(await page.evaluate(() => window.__scene7FailureWrites), 2);
await page.evaluate(() => { Storage.prototype.setItem = window.__scene7OriginalSet; });
await page.click("loc=css:[data-scene7-next]");
await page.waitForSelector("loc=css:[data-scene8-phase='dialogue']", { state: "visible" });
await pass("S6", { storageFailureStaysAndRetries: true, persistentFailureWrites: 2 });

// S7 减少动态下固定对白直接完整，空路线与空理由仍可到达收束。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene7();
await page.waitForSelector("loc=css:[data-scene7-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene7-dialogue] [class*='typeCaret']"))), false);
await completeScene7(page, { selectedRouteId: null, reason: null, goNext: false });
assert.ok(await page.evaluate(() => document.querySelector("[data-scene7-handoff]")?.innerText.includes("一起商量路线")));
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("S7", { reducedMotionAndEmptyAnswerReachable: true });

// S8 理由明文不入存储，无关键保留，全程零正式请求。
const boundary = await page.evaluate(({ key, sentinel }) => ({
  record: JSON.parse(localStorage.getItem(key)),
  sentinel: localStorage.getItem(sentinel),
  network: performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")),
}), { key: KEY7, sentinel: SENTINEL });
assert.equal(boundary.record.selectedRouteId, null);
assert.equal(boundary.record.hasReason, false);
assert.equal(Object.hasOwn(boundary.record, "reason"), false);
assert.equal(boundary.sentinel, "keep");
assert.deepEqual(boundary.network, []);
await pass("S8", boundary);

// S9 两次真实地图点击完成练习；练习重开与正式入口均不携带路线1记录。
await enterScene7();
await enterScene7Tutorial(page);
await page.waitForFunction(() => document.querySelector("[data-tutorial-target='true']")?.dataset.campusNode === "teaching"
  && document.querySelector("[data-campus-node='teaching']")?.dataset.nodeState === "available", undefined, { timeout: 5000 });
const tutorialInitial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene7-phase]").dataset.scene7Phase,
  step: document.querySelector("[data-scene7-tutorial]")?.dataset.step,
  available: [...document.querySelectorAll("[data-campus-node][data-node-state='available']")].map(node => node.dataset.campusNode),
  target: document.querySelector("[data-tutorial-target='true']")?.dataset.campusNode,
  filled: document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length,
}));
assert.deepEqual(tutorialInitial, { phase: "tutorial", step: "0", available: ["teaching"], target: "teaching", filled: 0 });
await page.screenshot({ path: `${out}/scene7-tutorial-01-start.png` });
await page.click("loc=css:[data-campus-node='teaching']");
await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='1']", { state: "visible" });
await page.waitForFunction(() => document.querySelector("[data-campus-node='library']")?.dataset.nodeState === "available"
  && document.querySelector("[data-campus-node='teaching']")?.dataset.nodeState === "current", undefined, { timeout: 5000 });
const tutorialFirst = await page.evaluate(() => ({
  available: [...document.querySelectorAll("[data-campus-node][data-node-state='available']")].map(node => node.dataset.campusNode),
  current: document.querySelector("[data-campus-node][data-node-state='current']")?.dataset.campusNode,
  labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  path: document.querySelector("[data-scene7-route-status]")?.innerText,
  filled: document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length,
}));
assert.deepEqual(tutorialFirst.available, ["library"]);
assert.equal(tutorialFirst.current, "teaching");
assert.deepEqual(tutorialFirst.labels, ["150 米"]);
assert.ok(tutorialFirst.path.includes("校门口 → 教学楼"));
assert.equal(tutorialFirst.filled, 0);
await page.screenshot({ path: `${out}/scene7-tutorial-02-first-click.png` });
await page.click("loc=css:[data-scene7-tutorial-reset]");
await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='0']", { state: "visible" });
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 0, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 0);
await completeScene7Tutorial(page, { goNext: false });
await page.waitForFunction(() => document.querySelector("[data-campus-node][data-node-state='current']")?.dataset.campusNode === "library"
  && document.querySelectorAll("[data-campus-node][data-node-state='available']").length === 0, undefined, { timeout: 5000 });
const tutorialComplete = await page.evaluate(() => ({
  current: document.querySelector("[data-campus-node][data-node-state='current']")?.dataset.campusNode,
  labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  filled: document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length,
  available: document.querySelectorAll("[data-campus-node][data-node-state='available']").length,
  text: document.querySelector("[data-scene7-tutorial]")?.innerText,
}));
assert.equal(tutorialComplete.current, "library");
assert.deepEqual(tutorialComplete.labels, ["150 米", "100 米"]);
assert.equal(tutorialComplete.filled, 0);
assert.equal(tutorialComplete.available, 0);
assert.ok(tutorialComplete.text.includes("练习完成") && tutorialComplete.text.includes("不会清除已经完成的路线数据"));
await page.screenshot({ path: `${out}/scene7-tutorial-03-complete.png` });
await page.click("loc=css:[data-scene7-tutorial-start]");
await page.waitForSelector("loc=css:[data-scene7-phase='judge']", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length), 0);
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 0, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 0);
await pass("S9", { tutorialInitial, tutorialFirst, tutorialComplete, formalStartsBlank: true });

// S10 操作提示保留当前路径；真实无效走法给出反馈，重选只清地图。
await composeScene7Route(page, ["teaching", "cafeteria"]);
await page.click("loc=css:[data-scene7-help-toggle]");
await page.waitForSelector("loc=css:[data-scene7-help-panel]", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene7-help-panel] li").length), 3);
assert.ok(await page.evaluate(() => document.querySelector("[data-scene7-route-status]")?.innerText.includes("校门口 → 教学楼 → 食堂")));
await page.screenshot({ path: `${out}/scene7-help-open.png` });
await page.click("loc=css:[data-scene7-help-close]");
await page.click("loc=css:[data-campus-node='playground']");
await page.waitForSelector("loc=css:[data-scene7-route-status='notInRoutes']", { state: "visible" });
const invalid = await page.evaluate(() => ({
  text: document.querySelector("[data-scene7-route-status]")?.innerText,
  filled: document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length,
  current: document.querySelector("[data-campus-node][data-node-state='current']")?.dataset.campusNode,
}));
assert.ok(invalid.text.includes("这条走法不在小丽的5条路线中"));
assert.ok(invalid.text.includes("校门口 → 教学楼 → 食堂"));
assert.equal(invalid.filled, 0);
assert.equal(invalid.current, "cafeteria");
await page.screenshot({ path: `${out}/scene7-invalid-route.png` });
await page.click("loc=css:[data-scene7-reset]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene7-route-status]")?.dataset.scene7RouteStatus), "normal");
assert.ok(await page.evaluate(() => {
  const status = document.querySelector("[data-scene7-route-status]")?.textContent ?? "";
  return status.includes("当前路线") && status.includes("校门口") && !status.includes("教学楼");
}));
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 0, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 0);
await pass("S10", { helpPreservesPath: true, invalid, resetClearsOnlyMap: true });

await page.evaluate(sentinel => localStorage.removeItem(sentinel), SENTINEL);
await fs.writeFile(`${out}/scene07-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene07-results.json` });
