const { advanceControlledLine, completeThroughScene10, completeScene11 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const KEY10 = "g4-campus-scene10-demo:v1:progress";
const KEY11 = "g4-campus-scene11-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene11-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene11() {
  await page.evaluate(key => localStorage.removeItem(key), KEY11);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene10(page);
  await page.waitForSelector("loc=css:[data-scene11-phase='dialogue']", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") && !document.body.innerText.includes("正在搭建精细卡通校园"), undefined, { timeout: 30000 });
}
async function startAudit() {
  for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene11-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene11-phase='audit']", { state: "visible" });
}
async function shot(name) {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}.png` });
}
const scene12Signature = () => page.evaluate(() => ({
  phase: document.querySelector("[data-scene12-phase]")?.dataset.scene12Phase,
  dialogue: document.querySelector("[data-scene12-dialogue]")?.dataset.scene12Dialogue,
  taskCards: document.querySelectorAll("[data-scene12-task]").length,
  lines: document.querySelectorAll("[data-scene12-line]").length,
}));

// Y1 固定对白开始：备忘录作为资料出示，但审核任务、选项和离场按钮尚未开放。
await enterScene11();
await page.waitForSelector("loc=css:[data-scene11-dialogue-next][data-complete='true']", { state: "visible" });
let initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene11-phase]").dataset.scene11Phase,
  dialogue: document.querySelector("[data-scene11-dialogue]").dataset.scene11Dialogue,
  memo: document.querySelector("[data-scene11-memo]")?.innerText,
  memoLines: document.querySelectorAll("[data-scene11-memo-line]").length,
  options: document.querySelectorAll("[data-scene11-option]").length,
  task: Boolean(document.querySelector("[data-scene11-task]")),
  next: Boolean(document.querySelector("[data-scene11-next]")),
  rows: document.querySelectorAll("[data-review-row]").length,
  viewing: [...document.querySelectorAll("[data-review-row]")].some(row => row.dataset.reviewViewing === "true"),
}));
assert.equal(initial.phase, "dialogue");
assert.equal(initial.dialogue, "xiaoli_memo");
assert.ok(initial.memo.includes("路线2耗时备忘录"));
assert.equal(initial.memoLines, 5);
assert.ok(initial.memo.includes("总时间：10.2 + 3 + 5 + 3 = 21.2分钟"));
assert.deepEqual({ options: initial.options, task: initial.task, next: initial.next, rows: initial.rows, viewing: initial.viewing }, { options: 0, task: false, next: false, rows: 5, viewing: false });
await shot("scene11-01-dialogue");
await pass("Y1", { fixedDialogueGate: true, memoComplete: true, neutralMap: true });

// Y2 两句原话与任务同屏，五选项原顺序且无预选；多选、取消、重选互不覆盖。
await startAudit();
const audit = await page.evaluate(() => ({
  history: [...document.querySelectorAll("[data-scene11-history]")].map(node => node.dataset.scene11History),
  historyText: document.querySelector("[data-scene11-dialogue-review]").innerText,
  options: [...document.querySelectorAll("[data-scene11-option]")].map(node => ({ id: node.dataset.scene11Option, selected: node.dataset.scene11Selected, text: node.textContent.trim() })),
  task: document.querySelector("[data-scene11-task]").innerText,
}));
assert.deepEqual(audit.history, ["xiaoli_memo", "xiaoming_check"]);
assert.ok(audit.historyText.includes("我把路线2的具体耗时算了一下"));
assert.deepEqual(audit.options.map(option => option.id), ["option1", "option2", "option3", "option4", "option5"]);
assert.ok(audit.options.every(option => option.selected === "false"));
assert.equal(audit.options[0].text, "路线2经过了3个打卡点（教学楼、食堂、图书馆）。");
assert.equal(audit.options[4].text, "就算中途走错路了，只要最后到图书馆把信找到了，任务就算完成。");
assert.ok(audit.task.includes("以下哪些说法是错误的（可多选）"));
for (const optionId of ["option1", "option3"]) await page.click(`loc=css:[data-scene11-option='${optionId}']`);
await page.click("loc=css:[data-scene11-option='option1']");
await page.click("loc=css:[data-scene11-option='option1']");
let selected = await page.evaluate(() => [...document.querySelectorAll("[data-scene11-option]")].map(node => node.dataset.scene11Selected));
assert.deepEqual(selected, ["true", "false", "true", "false", "false"]);
await shot("scene11-02-audit");
await pass("Y2", { originalDialogueAndOptions: true, multiSelectIndependent: true });

// Y3 规则/线索卡和地图相机不丢多选；路线2保持三段高亮且无100米直连。
await page.click("loc=css:[data-scene11-rules-toggle]");
await page.waitForSelector("loc=css:[data-scene11-rules-panel]", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene11-rules-panel] li").length), 5);
await shot("scene11-03-rules");
await page.click("loc=css:[data-scene11-rules-close]");
await page.click("loc=css:[data-scene11-clues-toggle]");
await page.waitForSelector("loc=css:[data-scene11-clues-panel]", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene11-clues-panel] li").length), 3);
await page.click("loc=css:[data-scene11-clues-close]");
await page.click("loc=css:[data-review-route-name='route2']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 3, undefined, { timeout: 5000 });
await page.click("loc=css:[data-review-rotate-left]");
await page.click("loc=css:[data-review-route-name='route4']");
await page.click("loc=css:[data-review-route-name='route2']");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 3, undefined, { timeout: 5000 });
const mapAudit = await page.evaluate(() => ({
  labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  selected: [...document.querySelectorAll("[data-scene11-option]")].map(node => node.dataset.scene11Selected),
  mapChip: document.querySelector("[data-review-map-chip]").textContent,
}));
assert.equal(mapAudit.labels.includes("100 米"), false);
assert.deepEqual(mapAudit.selected, ["true", "false", "true", "false", "false"]);
assert.ok(mapAudit.mapChip.includes("当前查看：路线2"));
await pass("Y3", { materialPanelsPreserveAnswers: true, route2ThreeSegments: true, cameraPreservesAnswers: true });

// Y4 1366×768：备忘录、五选项、任务和提交按钮完整，选项区无内层滚动或面板溢出。
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.waitForTimeout(350);
const narrow = await page.evaluate(() => {
  const memo = document.querySelector("[data-scene11-memo]").getBoundingClientRect();
  const list = document.querySelector("[data-scene11-options]");
  const last = document.querySelector("[data-scene11-option='option5']").getBoundingClientRect();
  const submit = document.querySelector("[data-scene11-submit]").getBoundingClientRect();
  const panel = document.querySelector("[data-scene11-phase='audit']");
  const listRect = list.getBoundingClientRect();
  return { documentWidth: document.documentElement.scrollWidth, memoH: Math.round(memo.height), listH: Math.round(listRect.height), lastInView: last.top >= listRect.top - 2 && last.bottom <= listRect.bottom + 2, noScrollbar: list.scrollHeight <= list.clientHeight + 2, panelOverflow: panel.scrollHeight > panel.clientHeight + 2 || panel.scrollWidth > panel.clientWidth + 2, submitBottom: Math.round(submit.bottom) };
});
assert.equal(narrow.documentWidth, 1366);
assert.ok(narrow.memoH > 80);
assert.ok(narrow.listH > 100);
assert.ok(narrow.lastInView && narrow.noScrollbar, JSON.stringify(narrow));
assert.equal(narrow.panelOverflow, false, JSON.stringify(narrow));
assert.ok(narrow.submitBottom <= 768);
await shot("scene11-04-narrow-audit");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await pass("Y4", { narrow1366: narrow });

// Y5 提交后只保留真实审核摘要与伙伴回应，多选控件卸载，无返回修改或正误标签。
await page.click("loc=css:[data-scene11-submit]");
await page.waitForSelector("loc=css:[data-scene11-phase='reaction']", { state: "visible" });
const reaction = await page.evaluate(() => ({
  id: document.querySelector("[data-scene11-reaction]").dataset.scene11Reaction,
  text: document.querySelector("[data-scene11-reaction]").innerText,
  summary: document.querySelector("[data-scene11-selected-review]").innerText,
  options: document.querySelectorAll("[data-scene11-option]").length,
  back: document.body.innerText.includes("返回修改"),
}));
assert.equal(reaction.id, "selected");
assert.ok(reaction.text.includes("逐条对照"));
assert.ok(reaction.summary.includes("路线2经过了3个打卡点"));
assert.ok(reaction.summary.includes("时间还剩余8.8分钟"));
assert.equal(reaction.options, 0);
assert.equal(reaction.back, false);
await shot("scene11-05-reaction");
await pass("Y5", { selectedSummaryRetained: true, controlsUnmounted: true, noCorrectnessLabel: true });

// Y6 三句固定复盘、统一handoff、存储失败停留并可重试；场景12固定首句和空工作台。
await page.click("loc=css:[data-scene11-reaction-next]");
const reviewLines = [];
for (let index = 0; index < 3; index += 1) {
  reviewLines.push(await page.evaluate(() => document.querySelector("[data-scene11-review-dialogue]").dataset.scene11ReviewDialogue));
  await advanceControlledLine(page, "[data-scene11-review-dialogue-next]");
}
assert.deepEqual(reviewLines, ["xiaoming_time", "xiaoli_places", "xiaoming_rules"]);
await page.waitForSelector("loc=css:[data-scene11-handoff]", { state: "visible" });
const handoff = await page.evaluate(() => document.querySelector("[data-scene11-handoff]").innerText);
assert.ok(handoff.includes("出发前分好工"));
assert.equal(handoff.includes("已经合规"), false);
assert.equal(handoff.includes("冲突已经解决"), false);
await shot("scene11-06-handoff");
await page.evaluate(key => {
  window.__scene11OriginalSet = Storage.prototype.setItem;
  window.__scene11FailureWrites = 0;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) {
      window.__scene11FailureWrites += 1;
      throw new DOMException("QA denied", "QuotaExceededError");
    }
    return window.__scene11OriginalSet.call(this, storageKey, value);
  };
}, KEY11);
await page.click("loc=css:[data-scene11-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene11-phase]").dataset.scene11Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene11-notice]")?.textContent.includes("本机暂时无法保存")));
await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => window.__scene11FailureWrites), 2, "persistent failure must settle after click + one effect retry");
await page.evaluate(() => { Storage.prototype.setItem = window.__scene11OriginalSet; });
const key10Before = await page.evaluate(key => localStorage.getItem(key), KEY10);
await page.click("loc=css:[data-scene11-next]");
await page.waitForSelector("loc=css:[data-scene12-phase='dialogue']", { state: "visible" });
const fixed12 = await scene12Signature();
assert.deepEqual(fixed12, { phase: "dialogue", dialogue: "xiaoli", taskCards: 0, lines: 0 });
assert.equal(await page.evaluate(key => localStorage.getItem(key), KEY10), key10Before);
const record11 = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY11);
assert.deepEqual([...record11.selectedOptionIds].sort(), ["option1", "option3"]);
assert.equal(JSON.stringify(record11).includes("打卡点"), false);
await pass("Y6", { fixedReview: reviewLines, storageFailureRetries: true, persistentFailureSettles: true, fixedScene12: fixed12, key10Untouched: true });

// Y7 空审核也实际经过回应与复盘，进入完全相同的场景12固定开始。
await enterScene11();
await completeScene11(page, []);
assert.deepEqual(await scene12Signature(), fixed12);
await pass("Y7", { emptyAuditConverges: true, fixedScene12RegardlessOfAudit: true });

// Y8 减少动态直显且无光标；独立本地记录与零正式请求。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene11();
await page.waitForSelector("loc=css:[data-scene11-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene11-dialogue] [class*='typeCaret']"))), false);
await completeScene11(page, [], { goNext: false });
const boundary = await page.evaluate(key => ({
  record: JSON.parse(localStorage.getItem(key)),
  network: performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")),
}), KEY11);
assert.equal(boundary.record.hasSelection, false);
assert.deepEqual(boundary.record.selectedOptionIds, []);
assert.deepEqual(boundary.network, []);
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("Y8", { reducedMotion: true, emptyRecord: boundary.record, network: boundary.network });

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await fs.writeFile(`${out}/scene11-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene11-results.json` });
