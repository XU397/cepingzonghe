const { completeThroughScene8, completeScene9 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const { SCENE9_REACTIONS } = await import("file:///D:/myproject/cp/src/submodules/g4-experiment/dev/scene09/scene09Content.js");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const KEY8 = "g4-campus-scene08-demo:v1:progress";
const KEY9 = "g4-campus-scene09-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene09-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene9() {
  await page.evaluate(key => localStorage.removeItem(key), KEY9);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene8(page);
  await page.waitForSelector("loc=css:[data-scene9-phase='dialogue']", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") && !document.body.innerText.includes("正在搭建精细卡通校园"), undefined, { timeout: 30000 });
}
async function advance(selector) {
  await page.evaluate(target => {
    const button = document.querySelector(target);
    if (button?.dataset.complete !== "true") button?.click();
  }, selector);
  await page.waitForSelector(`loc=css:${selector}[data-complete='true']`, { state: "visible" });
  await page.click(`loc=css:${selector}`);
}
async function startChoice() {
  for (let index = 0; index < 2; index += 1) await advance("[data-scene9-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene9-choice]", { state: "visible" });
}
async function scene10Signature() {
  return page.evaluate(() => ({
    phase: document.querySelector("[data-scene10-phase]")?.dataset.scene10Phase,
    line: document.querySelector("[data-scene10-dialogue]")?.dataset.scene10Dialogue,
    options: document.querySelectorAll("[data-scene10-option]").length,
    viewing: [...document.querySelectorAll("[data-review-row]")].map(row => row.dataset.reviewViewing),
    labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  }));
}

// V1 固定对白开始，五行表与中性地图保留，任务和选项尚未开放。
await enterScene9();
const initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene9-phase]").dataset.scene9Phase,
  line: document.querySelector("[data-scene9-dialogue]")?.dataset.scene9Dialogue,
  rows: [...document.querySelectorAll("[data-review-row]")].map(row => row.dataset.reviewRow),
  options: document.querySelectorAll("[data-scene9-option]").length,
  task: Boolean(document.querySelector("[data-scene9-task]")),
  labels: document.querySelectorAll("[data-distance-edge]").length,
}));
assert.deepEqual(initial, { phase: "dialogue", line: "captain_route2", rows: ["route1", "route2", "route3", "route4", "route5"], options: 0, task: false, labels: 0 });
{
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene9-00-dialogue.png` });
await pass("V1", { fixedDialogueGate: true, fiveRowsAndNeutralMap: true });

// V2 两句原文与问题同屏；四选项原顺序、无预选、可改选和支持键盘。
await startChoice();
const choice = await page.evaluate(() => ({
  history: [...document.querySelectorAll("[data-scene9-history]")].map(node => node.dataset.scene9History),
  historyText: document.querySelector("[data-scene9-dialogue-review]")?.innerText,
  options: [...document.querySelectorAll("[data-scene9-option]")].map(node => ({ id: node.dataset.scene9Option, selected: node.dataset.scene9Selected })),
  task: document.querySelector("[data-scene9-task]")?.innerText,
}));
assert.deepEqual(choice.history, ["captain_route2", "xiaoli_relax"]);
assert.ok(choice.historyText.includes("食堂人太多，根本挤不进去打卡怎么办"));
assert.ok(choice.historyText.includes("不会吧？别想太多，咱们边走边看！"));
assert.deepEqual(choice.options.map(option => option.id), ["option1", "option2", "option3", "option4"]);
assert.ok(choice.options.every(option => option.selected === "false"));
assert.ok(choice.task.includes("你会如何回应小丽"));
await page.click("loc=css:[data-scene9-option='option3']");
await page.click("loc=css:[data-scene9-option='option1']");
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene9-option']:checked")?.value), "option1");
await page.focus("loc=css:input[name='scene9-option'][value='option1']");
await page.keyboard.press("ArrowRight");
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene9-option']:checked")?.value), "option2");
{
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene9-02-choice.png` });
await pass("V2", { fullDialogueRetained: true, selectReselectKeyboard: true });

// V3 查看路线与相机操作保留选择，查看不等于作答。
await page.click("loc=css:[data-review-route-name='route1']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 2, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 2);
await page.click("loc=css:[data-review-rotate-left]");
await page.click("loc=css:[data-review-zoom-out]");
await page.click("loc=css:[data-review-reset-view]");
await page.click("loc=css:[data-review-route-name='route3']");
await page.click("loc=css:[data-review-route-name='route5']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 4, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene9-option']:checked")?.value), "option2");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 4);
await pass("V3", { mapAndCameraPreserveChoice: true });

// V4 四选项与未选择逐一显示对应伙伴回应，再统一收束；场景10固定首态一致。
const handoffs = [];
const signatures = [];
for (const optionId of ["option1", "option2", "option3", "option4", null]) {
  await enterScene9();
  await startChoice();
  if (optionId !== null) await page.click(`loc=css:[data-scene9-option='${optionId}']`);
  await page.click("loc=css:[data-scene9-respond]");
  const reaction = await page.evaluate(() => ({
    id: document.querySelector("[data-scene9-reaction]")?.dataset.scene9Reaction,
    text: document.querySelector("[data-scene9-reaction]")?.innerText,
    choiceExists: Boolean(document.querySelector("[data-scene9-choice]")),
  }));
  assert.equal(reaction.id, optionId ?? "no_selection");
  assert.ok(reaction.text.includes(SCENE9_REACTIONS[optionId ?? "no_selection"].text));
  assert.equal(reaction.choiceExists, false);
  await page.click("loc=css:[data-scene9-reaction-next]");
  const handoff = await page.evaluate(() => document.querySelector("[data-scene9-handoff]")?.innerText);
  assert.ok(handoff.includes("路线2为主，路线3备选"));
  assert.equal(await page.evaluate(() => document.body.innerText.includes("返回修改")), false);
  handoffs.push(handoff);
  if (optionId === "option3") {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene9-03-handoff.png` });
  await page.click("loc=css:[data-scene9-next]");
  await page.waitForSelector("loc=css:[data-scene10-phase='dialogue']", { state: "visible" });
  signatures.push(await scene10Signature());
}
assert.ok(handoffs.every(text => text === handoffs[0]));
assert.ok(signatures.every(signature => JSON.stringify(signature) === JSON.stringify(signatures[0])));
await pass("V4", { allFourPlusEmptyReactAndConverge: true, fixedScene10RegardlessOfChoice: true, signature: signatures[0] });

// V5 提交后没有选项或返回修改，场景10不继承路线查看。
assert.deepEqual(await scene10Signature(), { phase: "dialogue", line: "captain_confirmed", options: 0, viewing: ["false", "false", "false", "false", "false"], labels: [] });
await pass("V5", { submittedAnswerLocked: true, noRouteViewPassed: true });

// V6 存储失败留在收束卡，恢复后重试进入场景10。
await enterScene9();
await completeScene9(page, "option3", { goNext: false });
const key8Before = await page.evaluate(key => localStorage.getItem(key), KEY8);
await page.evaluate(key => {
  window.__scene9OriginalSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) throw new DOMException("QA denied", "QuotaExceededError");
    return window.__scene9OriginalSet.call(this, storageKey, value);
  };
}, KEY9);
await page.click("loc=css:[data-scene9-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene9-phase]").dataset.scene9Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene9-notice]")?.textContent.includes("本机暂时无法保存")));
await page.evaluate(() => { Storage.prototype.setItem = window.__scene9OriginalSet; });
await page.click("loc=css:[data-scene9-next]");
await page.waitForSelector("loc=css:[data-scene10-phase='dialogue']", { state: "visible" });
assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY8), key8Before);
await pass("V6", { storageFailureStaysAndRetries: true, key8Untouched: true });

// V7 1366×768下原文、四选项和确认按钮完整；减少动态直接显示全文。
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene9();
await page.waitForSelector("loc=css:[data-scene9-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene9-dialogue] [class*='typeCaret']"))), false);
await startChoice();
const narrow = await page.evaluate(() => {
  const history = document.querySelector("[data-scene9-dialogue-review]");
  const respond = document.querySelector("[data-scene9-respond]").getBoundingClientRect();
  const options = [...document.querySelectorAll("[data-scene9-option]")].map(node => ({ id: node.dataset.scene9Option, bottom: Math.round(node.getBoundingClientRect().bottom) }));
  return { documentWidth: document.documentElement.scrollWidth, historyOverflow: history.scrollWidth > history.clientWidth + 2, respondBottom: Math.round(respond.bottom), options };
});
assert.equal(narrow.documentWidth, 1366);
assert.equal(narrow.historyOverflow, false);
assert.ok(narrow.options.every(option => option.bottom <= 768));
assert.ok(narrow.respondBottom <= 768, `respond clipped: ${narrow.respondBottom}`);
{
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene9-04-narrow.png` });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("V7", { reducedMotion: true, narrow1366: narrow });

// V8 场景9记录独立，全程零正式请求。
const boundary = await page.evaluate(key => ({
  record: JSON.parse(localStorage.getItem(key)),
  network: performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")),
}), KEY9);
assert.equal(boundary.record.demoId, "g4-campus-scene09-demo");
assert.deepEqual(boundary.network, []);
await pass("V8", boundary);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await fs.writeFile(`${out}/scene09-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene09-results.json` });
