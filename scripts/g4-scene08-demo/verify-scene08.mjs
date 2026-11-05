const { completeThroughScene7, completeScene8 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const KEY7 = "g4-campus-scene07-demo:v1:progress";
const KEY8 = "g4-campus-scene08-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene08-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

// 窗口被系统或他任务最小化时截图会失败：先恢复正常窗口再采集。
async function restoreWindow() {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForTimeout(200);
}

async function enterScene8() {
  await page.evaluate(key => localStorage.removeItem(key), KEY8);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene7(page);
  await page.waitForSelector("loc=css:[data-scene8-phase='dialogue']", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") !== null, undefined, { timeout: 30000 });
}
async function advance(selector) {
  await page.evaluate(target => {
    const button = document.querySelector(target);
    if (button?.dataset.complete !== "true") button?.click();
  }, selector);
  await page.waitForSelector(`loc=css:${selector}[data-complete='true']`, { state: "visible" });
  await page.click(`loc=css:${selector}`);
}
async function startResponse() {
  for (let index = 0; index < 2; index += 1) await advance("[data-scene8-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene8-response]", { state: "visible" });
}
async function scene9Signature() {
  return page.evaluate(() => ({
    phase: document.querySelector("[data-scene9-phase]")?.dataset.scene9Phase,
    line: document.querySelector("[data-scene9-dialogue]")?.dataset.scene9Dialogue,
    options: document.querySelectorAll("[data-scene9-option]").length,
    viewing: [...document.querySelectorAll("[data-review-row]")].map(row => row.dataset.reviewViewing),
    labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  }));
}

// U1 固定对白开始；两行路线表和中性地图在场，回应任务尚未开放。
await enterScene8();
const initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene8-phase]").dataset.scene8Phase,
  line: document.querySelector("[data-scene8-dialogue]")?.dataset.scene8Dialogue,
  rows: [...document.querySelectorAll("[data-scene8-row]")].map(row => row.dataset.scene8Row),
  viewing: [...document.querySelectorAll("[data-scene8-row]")].map(row => row.dataset.scene8Viewing),
  response: Boolean(document.querySelector("[data-scene8-response]")),
  task: Boolean(document.querySelector("[data-scene8-task]")),
  labels: document.querySelectorAll("[data-distance-edge]").length,
}));
assert.deepEqual(initial, { phase: "dialogue", line: "xiaoming_plan", rows: ["route2", "route3"], viewing: ["false", "false"], response: false, task: false, labels: 0 });
await restoreWindow();
await page.screenshot({ path: `${out}/scene8-00-dialogue.png` });
await pass("U1", { fixedDialogueAndNeutralMap: true, initial });

// U2 对白完成后保留双方原话；路线查看、快速切换与相机操作不丢草稿。
await startResponse();
const history = await page.evaluate(() => ({
  ids: [...document.querySelectorAll("[data-scene8-history]")].map(node => node.dataset.scene8History),
  text: document.querySelector("[data-scene8-dialogue-review]")?.innerText,
  task: document.querySelector("[data-scene8-task]")?.innerText,
}));
assert.deepEqual(history.ids, ["xiaoming_plan", "xiaoli_plan"]);
assert.ok(history.text.includes("选路线2（经过食堂），路过可以顺便拿水。"));
assert.ok(history.text.includes("选路线3（经过实验楼），因为门口有科学展览，可以顺便看看。"));
assert.ok(history.task.includes("小明想走路线2拿水，小丽想走路线3看展览。你会怎么说？"));
await page.fill("loc=css:[data-scene8-reason]", "两条路线各有特点，先按路线2准备，也想好备选。");
await page.click("loc=css:[data-scene8-route-name='route2']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 3, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 3);
await page.click("loc=css:[data-scene8-row='route3']");
await page.click("loc=css:[data-scene8-rotate-left]");
await page.click("loc=css:[data-scene8-zoom-out]");
await page.click("loc=css:[data-scene8-reset-view]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene8-reason]").value), "两条路线各有特点，先按路线2准备，也想好备选。");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene8-row='route3']")?.dataset.scene8Viewing), "true");
await restoreWindow();
await page.screenshot({ path: `${out}/scene8-02-response.png` });
await pass("U2", { bothOriginalLinesRetained: true, threeSegmentsAndDraftPreserved: true });

// U3 任意、无关、空白与空格回应逐一提交，统一收束且没有返回修改。
const handoffs = [];
const signatures = [];
for (const reason of ["支持路线2，顺路拿水。", "任何自由文本，不解析语义。", "", "   "]) {
  await enterScene8();
  await completeScene8(page, reason, { goNext: false });
  const handoff = await page.evaluate(() => document.querySelector("[data-scene8-handoff]")?.innerText);
  assert.ok(handoff.includes("先按路线2准备，再想好意外情况"));
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene8-response]") || document.querySelector("[data-scene8-reason]"))), false);
  assert.equal(await page.evaluate(() => document.body.innerText.includes("返回修改")), false);
  handoffs.push(handoff);
  await page.click("loc=css:[data-scene8-next]");
  await page.waitForSelector("loc=css:[data-scene9-phase='dialogue']", { state: "visible" });
  signatures.push(await scene9Signature());
}
assert.ok(handoffs.every(text => text === handoffs[0]));
assert.ok(signatures.every(signature => JSON.stringify(signature) === JSON.stringify(signatures[0])));
await pass("U3", { arbitraryAndEmptyResponsesConverge: true, fixedScene9RegardlessOfText: true, signature: signatures[0] });

// U4 提交后回应区卸载，下一场景不接收文本或地图查看状态。
assert.deepEqual(await scene9Signature(), { phase: "dialogue", line: "captain_route2", options: 0, viewing: ["false", "false", "false", "false", "false"], labels: [] });
await pass("U4", { answerControlsRemoved: true, noTextOrCameraPassed: true });

// U5 存储失败留在收束卡，恢复后重试进入场景9。
await enterScene8();
await completeScene8(page, "存储失败时保留回应。", { goNext: false });
const key7Before = await page.evaluate(key => localStorage.getItem(key), KEY7);
await page.evaluate(key => {
  window.__scene8OriginalSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) throw new DOMException("QA denied", "QuotaExceededError");
    return window.__scene8OriginalSet.call(this, storageKey, value);
  };
}, KEY8);
await page.click("loc=css:[data-scene8-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene8-phase]").dataset.scene8Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene8-notice]")?.textContent.includes("本机暂时无法保存")));
await page.evaluate(() => { Storage.prototype.setItem = window.__scene8OriginalSet; });
await page.click("loc=css:[data-scene8-next]");
await page.waitForSelector("loc=css:[data-scene9-phase='dialogue']", { state: "visible" });
assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY7), key7Before);
await pass("U5", { storageFailureStaysAndRetries: true, key7Untouched: true });

// U6 减少动态与空回应可到达同一收束。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene8();
await page.waitForSelector("loc=css:[data-scene8-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene8-dialogue] [class*='typeCaret']"))), false);
await completeScene8(page, null, { goNext: false });
assert.ok(await page.evaluate(() => document.querySelector("[data-scene8-handoff]")?.innerText.includes("路线2")));
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("U6", { reducedMotionAndEmptyResponseReachable: true });

// U7 1366×768：原文、任务、输入和回应按钮均在视口内，地图与表格仍完整。
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await enterScene8();
await startResponse();
await page.fill("loc=css:[data-scene8-reason]", "窄视口下保留双方原话。 ");
const narrow = await page.evaluate(() => {
  const history = document.querySelector("[data-scene8-dialogue-review]").getBoundingClientRect();
  const reason = document.querySelector("[data-scene8-reason]").getBoundingClientRect();
  const respond = document.querySelector("[data-scene8-respond]").getBoundingClientRect();
  const table = document.querySelector("[data-scene8-table]").getBoundingClientRect();
  const map = document.querySelector("[class*='mapWrap']").getBoundingClientRect();
  return {
    documentWidth: document.documentElement.scrollWidth,
    historyHeight: Math.round(history.height),
    reasonHeight: Math.round(reason.height),
    respondBottom: Math.round(respond.bottom),
    tableHeight: Math.round(table.height),
    mapHeight: Math.round(map.height),
    historyOverflow: document.querySelector("[data-scene8-dialogue-review]").scrollWidth > document.querySelector("[data-scene8-dialogue-review]").clientWidth + 2,
  };
});
assert.equal(narrow.documentWidth, 1366);
assert.equal(narrow.historyOverflow, false);
assert.ok(narrow.historyHeight > 40 && narrow.reasonHeight > 60 && narrow.tableHeight > 60 && narrow.mapHeight > 150);
assert.ok(narrow.respondBottom <= 768, `respond clipped: ${narrow.respondBottom}`);
await restoreWindow();
await page.screenshot({ path: `${out}/scene8-05-narrow.png` });
await pass("U7", { narrow1366: narrow });

// U8 回应明文不入存储，全程零正式请求。
const boundary = await page.evaluate(key => ({
  record: JSON.parse(localStorage.getItem(key)),
  network: performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")),
}), KEY8);
assert.equal(boundary.record.hasReason, true);
assert.equal(Object.hasOwn(boundary.record, "reason"), false);
assert.deepEqual(boundary.network, []);
await pass("U8", boundary);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await fs.writeFile(`${out}/scene08-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene08-results.json` });
