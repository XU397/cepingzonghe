const { completeThroughScene9, completeScene10 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const { SCENE10_REACTIONS } = await import("file:///D:/myproject/cp/src/submodules/g4-experiment/dev/scene10/scene10Content.js");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const KEY9 = "g4-campus-scene09-demo:v1:progress";
const KEY10 = "g4-campus-scene10-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene10-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene10() {
  await page.evaluate(key => localStorage.removeItem(key), KEY10);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene9(page);
  await page.waitForSelector("loc=css:[data-scene10-phase='dialogue']", { state: "visible", timeout: 30000 });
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
  for (let index = 0; index < 2; index += 1) await advance("[data-scene10-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene10-choice]", { state: "visible" });
}
async function scene11Signature() {
  return page.evaluate(() => ({
    dialogue: document.querySelector("[data-scene11-dialogue]")?.dataset.scene11Dialogue,
    memoVisible: document.body.innerText.includes("路线2耗时备忘录"),
    checked: document.querySelectorAll("[data-scene11-option] input:checked").length,
    viewing: [...document.querySelectorAll("[data-review-row]")].map(row => row.dataset.reviewViewing),
    labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
    rulesOpen: Boolean(document.querySelector("[data-scene11-rules-panel]")),
    cluesOpen: Boolean(document.querySelector("[data-scene11-clues-panel]")),
  }));
}

// X1 固定对白开始；既定路线是剧情，不预设第四项，任务与选项尚未开放。
await enterScene10();
const initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene10-phase]").dataset.scene10Phase,
  line: document.querySelector("[data-scene10-dialogue]")?.dataset.scene10Dialogue,
  options: document.querySelectorAll("[data-scene10-option]").length,
  task: Boolean(document.querySelector("[data-scene10-task]")),
  rows: document.querySelectorAll("[data-review-row]").length,
  labels: document.querySelectorAll("[data-distance-edge]").length,
}));
assert.deepEqual(initial, { phase: "dialogue", line: "captain_confirmed", options: 0, task: false, rows: 5, labels: 0 });
{
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene10-00-dialogue.png` });
await pass("X1", { fixedDialogueGate: true, noPreselectDespiteStory: true });

// X2 两句原文与问题同屏；四选项原顺序、无预选、可改选。
await startChoice();
const choice = await page.evaluate(() => ({
  history: [...document.querySelectorAll("[data-scene10-history]")].map(node => node.dataset.scene10History),
  historyText: document.querySelector("[data-scene10-dialogue-review]")?.innerText,
  options: [...document.querySelectorAll("[data-scene10-option]")].map(node => ({ id: node.dataset.scene10Option, selected: node.dataset.scene10Selected, text: node.textContent.trim() })),
  task: document.querySelector("[data-scene10-task]")?.innerText,
}));
assert.deepEqual(choice.history, ["captain_confirmed", "xiaoming_route1"]);
assert.ok(choice.historyText.includes("确定走路线2，路线3是备选"));
assert.ok(choice.historyText.includes("要不还是走路线1吧，近才是王道"));
assert.deepEqual(choice.options.map(option => option.id), ["option1", "option2", "option3", "option4"]);
assert.ok(choice.options.every(option => option.selected === "false"));
assert.equal(choice.options[3].text, "不行，路线1违规，路线2虽然远，但合规没超时。");
assert.ok(choice.task.includes("小明想改走路线1，你怎么说"));
await page.click("loc=css:[data-scene10-option='option4']");
await page.click("loc=css:[data-scene10-option='option2']");
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene10-option']:checked")?.value), "option2");
{
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene10-02-choice.png` });
await pass("X2", { fullDialogueRetained: true, originalOptionsAndReselect: true });

// X3 路线5四段、路线2三段且无100米直连；相机与快速切换保留选择。
await page.click("loc=css:[data-review-route-name='route5']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 4, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-distance-edge]").length), 4);
await page.click("loc=css:[data-review-rotate-right]");
await page.click("loc=css:[data-review-reset-view]");
await page.click("loc=css:[data-review-route-name='route1']");
await page.click("loc=css:[data-review-route-name='route2']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 3, undefined, { timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene10-option']:checked")?.value), "option2");
const route2Labels = await page.evaluate(() => [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent));
assert.equal(route2Labels.length, 3);
assert.equal(route2Labels.includes("100 米"), false);
await pass("X3", { mapAndCameraPreserveChoice: true, route2NoDirectSegment: true });

// X4 四选项与未选择逐一实际回应并统一收束；场景11固定备忘录首态一致。
const handoffs = [];
const signatures = [];
for (const optionId of ["option1", "option2", "option3", "option4", null]) {
  await enterScene10();
  await startChoice();
  if (optionId !== null) await page.click(`loc=css:[data-scene10-option='${optionId}']`);
  await page.click("loc=css:[data-scene10-respond]");
  const reaction = await page.evaluate(() => ({
    id: document.querySelector("[data-scene10-reaction]")?.dataset.scene10Reaction,
    text: document.querySelector("[data-scene10-reaction]")?.innerText,
    choiceExists: Boolean(document.querySelector("[data-scene10-choice]")),
  }));
  assert.equal(reaction.id, optionId ?? "no_selection");
  assert.ok(reaction.text.includes(SCENE10_REACTIONS[optionId ?? "no_selection"].text));
  assert.equal(reaction.choiceExists, false);
  if (optionId === "option4") assert.equal(reaction.text.includes("路线2已经合规"), false);
  await page.click("loc=css:[data-scene10-reaction-next]");
  const handoff = await page.evaluate(() => document.querySelector("[data-scene10-handoff]")?.innerText);
  assert.ok(handoff.includes("继续核对路线2的具体安排"));
  assert.ok(handoff.includes("路线1只有1个星标打卡点"));
  assert.equal(await page.evaluate(() => document.body.innerText.includes("返回修改")), false);
  handoffs.push(handoff);
  if (optionId === "option4") {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
}
await page.screenshot({ path: `${out}/scene10-03-handoff.png` });
  await page.click("loc=css:[data-scene10-next]");
  await page.waitForSelector("loc=css:[data-scene11-phase='dialogue']", { state: "visible" });
  signatures.push(await scene11Signature());
}
assert.ok(handoffs.every(text => text === handoffs[0]));
assert.ok(signatures.every(signature => JSON.stringify(signature) === JSON.stringify(signatures[0])));
await pass("X4", { allFourPlusEmptyReactAndConverge: true, fixedScene11RegardlessOfChoice: true, signature: signatures[0] });

// X5 提交后无作答控件，新增收束不把路线2写成已合规。
assert.equal(signatures[0].dialogue, "xiaoli_memo");
assert.equal(signatures[0].checked, 0);
assert.ok(handoffs.every(text => !text.includes("已经合规")));
await pass("X5", { submittedAnswerLocked: true, noNewRoute2ComplianceClaim: true });

// X6 存储失败留在收束卡，恢复后重试进入场景11。
await enterScene10();
await completeScene10(page, "option4", { goNext: false });
const key9Before = await page.evaluate(key => localStorage.getItem(key), KEY9);
await page.evaluate(key => {
  window.__scene10OriginalSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) throw new DOMException("QA denied", "QuotaExceededError");
    return window.__scene10OriginalSet.call(this, storageKey, value);
  };
}, KEY10);
await page.click("loc=css:[data-scene10-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene10-phase]").dataset.scene10Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene10-notice]")?.textContent.includes("本机暂时无法保存")));
await page.evaluate(() => { Storage.prototype.setItem = window.__scene10OriginalSet; });
await page.click("loc=css:[data-scene10-next]");
await page.waitForSelector("loc=css:[data-scene11-phase='dialogue']", { state: "visible" });
assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY9), key9Before);
await pass("X6", { storageFailureStaysAndRetries: true, key9Untouched: true });

// X7 1366×768与减少动态：原文、四选项、确认按钮完整可达。
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene10();
await page.waitForSelector("loc=css:[data-scene10-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene10-dialogue] [class*='typeCaret']"))), false);
await startChoice();
const narrow = await page.evaluate(() => {
  const history = document.querySelector("[data-scene10-dialogue-review]");
  const respond = document.querySelector("[data-scene10-respond]").getBoundingClientRect();
  const options = [...document.querySelectorAll("[data-scene10-option]")].map(node => ({ id: node.dataset.scene10Option, bottom: Math.round(node.getBoundingClientRect().bottom) }));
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
await page.screenshot({ path: `${out}/scene10-04-narrow.png` });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("X7", { reducedMotion: true, narrow1366: narrow });

// X8 场景10记录独立，全程零正式请求。
const boundary = await page.evaluate(key => ({
  record: JSON.parse(localStorage.getItem(key)),
  network: performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")),
}), KEY10);
assert.equal(boundary.record.demoId, "g4-campus-scene10-demo");
assert.deepEqual(boundary.network, []);
await pass("X8", boundary);
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await fs.writeFile(`${out}/scene10-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene10-results.json` });
