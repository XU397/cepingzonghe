const { advanceControlledLine, completeThroughScene11, completeScene12 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const KEY12 = "g4-campus-scene12-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene12-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene12() {
  await page.evaluate(key => localStorage.removeItem(key), KEY12);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene11(page);
  await page.waitForSelector("loc=css:[data-scene12-phase='dialogue']", { state: "visible", timeout: 30000 });
}
async function startAssignment() {
  for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene12-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene12-phase='assignment']", { state: "visible" });
  await page.waitForTimeout(400);
}
async function shot(name) {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${out}/${name}.png` });
}

// 合成 HTML5 拖拽：从任务端子拖到目标元素，silent=true 表示落点无效（只 dragend）。
async function dragTaskTo(taskId, targetSelector) {
  await page.evaluate(({ taskId, targetSelector }) => {
    const dot = document.querySelector(`[data-scene12-task-dot='${taskId}']`);
    const target = targetSelector ? document.querySelector(targetSelector) : null;
    const dt = new DataTransfer();
    dot.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
    if (target) {
      target.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: dt }));
      target.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }));
    }
    dot.dispatchEvent(new DragEvent("dragend", { bubbles: true, cancelable: true, dataTransfer: dt }));
  }, { taskId, targetSelector });
}

const snap = () => page.evaluate(() => ({
  phase: document.querySelector("[data-scene12-phase]")?.dataset.scene12Phase,
  progress: document.querySelector("[data-scene12-progress]")?.textContent ?? null,
  lines: document.querySelectorAll("[data-scene12-line]").length,
  cancels: document.querySelectorAll("[data-scene12-line-cancel]").length,
  assigns: Object.fromEntries(["task_a", "task_b", "task_c"].map(id => {
    const el = document.querySelector(`[data-scene12-task='${id}']`);
    return [id, el ? el.dataset.scene12Assigned : null];
  })),
  holds: Object.fromEntries(["captain", "xiaoming", "xiaoli"].map(id => {
    const el = document.querySelector(`[data-scene12-member='${id}']`);
    return [id, el ? el.dataset.scene12Holds : null];
  })),
  badges: [...document.querySelectorAll("[data-scene12-member-badge]")].map(el => el.textContent),
  occupied: document.querySelector("[data-scene12-occupied]")?.textContent ?? null,
  pickHint: document.querySelector("[data-scene12-pick-hint]") !== null,
  fullText: document.body.innerText,
}));
const endingSignature = () => page.evaluate(() => ({
  phase: document.querySelector("[data-scene14-phase]")?.dataset.scene14Phase,
  dialogue: document.querySelector("[data-scene14-dialogue]")?.dataset.scene14Dialogue,
  open: Boolean(document.querySelector("[data-scene14-open]")),
  letter: Boolean(document.querySelector("[data-scene14-letter]")),
}));

// N1 固定首句且不再自动连续播放；两句由玩家显示完整并继续，随后才出现空连线工作台。
await enterScene12();
await page.waitForTimeout(500);
const early = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene12-phase]").dataset.scene12Phase,
  xiaoli: document.querySelector("[data-scene12-dialogue]")?.dataset.scene12Dialogue,
  xiaoming: Boolean(document.querySelector("[data-scene12-dialogue='xiaoming']")),
  taskBlock: Boolean(document.querySelector("[data-scene12-task-block]")),
  taskCards: document.querySelectorAll("[data-scene12-task]").length,
}));
assert.deepEqual(early, { phase: "dialogue", xiaoli: "xiaoli", xiaoming: false, taskBlock: false, taskCards: 0 });
await shot("scene12-01-dialogue");
await startAssignment();
let s = await snap();
assert.equal(s.progress, "已分配 0/3 项任务");
assert.equal(s.lines, 0);
for (const text of [
  "马上出发，完成团队任务分配。", "请仔细阅读小组成员特质，将下列任务连线给最适合的队员。",
  "拿着地图走前面带路，寻找最快通道。", "拿着备忘录，专门盯紧时间并逐一核对打卡点。",
  "负责保管线索卡和最终找到的信件，确保物品不丢失。", "统筹能力强，能照顾大局，但算数容易错。",
  "方向感强，跑得快，但有点急躁、粗心。", "做事细心，过目不忘，但体力较弱。", "确认分工",
]) assert.ok(s.fullText.includes(text), `missing: ${text}`);
assert.equal(s.fullText.includes("呼，方案完美了"), false);
await shot("scene12-02-assignment-empty");
await pass("N1", { controlledDialogue: true, initial: s.progress, originalTaskAndTraits: true });

// N2 点击等价连线与键盘成员操作：任务A→小明；任务C选中后可再次取消。
await page.click("loc=css:[data-scene12-task='task_a'] button");
await page.waitForSelector("loc=css:[data-scene12-pick-hint]", { state: "visible" });
await page.focus("loc=css:[data-scene12-member='xiaoming']");
await page.keyboard.press("Enter");
await page.waitForTimeout(350);
s = await snap();
assert.equal(s.assigns.task_a, "xiaoming");
assert.equal(s.holds.xiaoming, "task_a");
assert.equal(s.lines, 1);
assert.equal(s.cancels, 1);
assert.equal(s.progress, "已分配 1/3 项任务");
assert.ok(s.badges.some(text => text.includes("任务A")));
await page.click("loc=css:[data-scene12-task='task_c'] button");
assert.equal((await snap()).pickHint, true);
await page.click("loc=css:[data-scene12-task='task_c'] button");
assert.equal((await snap()).pickHint, false);
await page.click("loc=css:[data-scene12-task='task_c'] button");
await page.focus("loc=css:[data-scene12-member='xiaoli']");
await page.keyboard.press("Space");
await page.waitForTimeout(250);
assert.equal((await snap()).assigns.task_c, "xiaoli");
await page.click("loc=css:[data-scene12-line-cancel='task_c']");
assert.equal((await snap()).assigns.task_c, "none");
await pass("N2", { clickAndKeyboardAssign: true, enterAndSpace: true, selectToggle: true });

// N3 合成拖拽：任务B→小丽成功；无效落点保留原分配。
await dragTaskTo("task_b", "[data-scene12-member='xiaoli']");
await page.waitForTimeout(350);
s = await snap();
assert.equal(s.assigns.task_b, "xiaoli");
assert.equal(s.progress, "已分配 2/3 项任务");
await dragTaskTo("task_c", null);
assert.equal((await snap()).assigns.task_c, "none");
assert.equal((await snap()).lines, 2);
await pass("N3", { dragAssign: true, invalidDropKept: true });

// N4 改连到空闲队员：任务A从小明改连队长，仅替换该任务。
await page.click("loc=css:[data-scene12-task='task_a'] button");
await page.click("loc=css:[data-scene12-member='captain']");
await page.waitForTimeout(300);
s = await snap();
assert.equal(s.assigns.task_a, "captain");
assert.equal(s.holds.captain, "task_a");
assert.equal(s.holds.xiaoming, "none");
assert.equal(s.lines, 2);
await pass("N4", { reconnectOnlyOneTask: true });

// N5 占用冲突：任务C不能覆盖队长的任务A，提示可关闭。
await page.click("loc=css:[data-scene12-task='task_c'] button");
await page.click("loc=css:[data-scene12-member='captain']");
await page.waitForTimeout(250);
s = await snap();
assert.equal(s.assigns.task_c, "none");
assert.equal(s.assigns.task_a, "captain");
assert.ok(s.occupied?.includes("你·队长"));
assert.ok(s.occupied?.includes("已承担一个任务"));
await shot("scene12-04-occupied");
await page.click("loc=css:[data-scene12-occupied] button");
assert.equal((await snap()).occupied, null);
await pass("N5", { occupiedDoesNotOverwrite: true });

// N6 补齐3/3后单条取消任务B，其他连线保留。
await dragTaskTo("task_c", "[data-scene12-member='xiaoming']");
await page.waitForTimeout(300);
assert.equal((await snap()).progress, "已分配 3/3 项任务");
await page.click("loc=css:[data-scene12-line-cancel='task_b']");
await page.waitForTimeout(300);
s = await snap();
assert.equal(s.assigns.task_b, "none");
assert.equal(s.assigns.task_a, "captain");
assert.equal(s.assigns.task_c, "xiaoming");
assert.equal(s.lines, 2);
await pass("N6", { cancelExactlyOne: true });

// N7 1366×768几何：取消按钮与成员圆点中心差<3px，任务卡不与底部操作区重叠。
const alignedBefore = await page.evaluate(() => {
  const cancel = document.querySelector("[data-scene12-line-cancel='task_a']").getBoundingClientRect();
  const dot = document.querySelector("[data-scene12-member-dot='captain']").getBoundingClientRect();
  return Math.hypot(cancel.left + cancel.width / 2 - (dot.left + dot.width / 2), cancel.top + cancel.height / 2 - (dot.top + dot.height / 2));
});
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.waitForFunction(() => {
  const cancel = document.querySelector("[data-scene12-line-cancel='task_a']");
  const dot = document.querySelector("[data-scene12-member-dot='captain']");
  if (!cancel || !dot) return false;
  const a = cancel.getBoundingClientRect();
  const b = dot.getBoundingClientRect();
  return Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2)) < 3;
}, undefined, { timeout: 5000 });
const geometry = await page.evaluate(() => {
  const cancel = document.querySelector("[data-scene12-line-cancel='task_a']").getBoundingClientRect();
  const dot = document.querySelector("[data-scene12-member-dot='captain']").getBoundingClientRect();
  const submit = document.querySelector("[data-scene12-submit]").getBoundingClientRect();
  const taskC = document.querySelector("[data-scene12-task='task_c']").getBoundingClientRect();
  const prompt = document.querySelector("[class*='taskPrompt']");
  return { documentWidth: document.documentElement.scrollWidth, offset: Math.hypot(cancel.left + cancel.width / 2 - (dot.left + dot.width / 2), cancel.top + cancel.height / 2 - (dot.top + dot.height / 2)), taskCBot: taskC.bottom, footerTop: submit.top, submitBottom: submit.bottom, promptOverflow: prompt.scrollHeight > prompt.clientHeight + 2 };
});
assert.ok(alignedBefore < 3);
assert.ok(geometry.offset < 3, JSON.stringify(geometry));
assert.ok(geometry.taskCBot <= geometry.footerTop + 1, JSON.stringify(geometry));
assert.ok(geometry.submitBottom <= 768);
assert.equal(geometry.documentWidth, 1366);
assert.equal(geometry.promptOverflow, false);
await shot("scene12-05-narrow-viewport");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await pass("N7", { narrowViewport: geometry });

// N8 完整分工提交后只读摘要与伙伴回应；handoff存储失败可重试，尾声不继承连线。
await dragTaskTo("task_b", "[data-scene12-member='xiaoli']");
await page.waitForTimeout(300);
assert.equal((await snap()).progress, "已分配 3/3 项任务");
await page.click("loc=css:[data-scene12-submit]");
await page.waitForSelector("loc=css:[data-scene12-phase='reaction']", { state: "visible" });
const reaction = await page.evaluate(() => ({
  id: document.querySelector("[data-scene12-reaction]").dataset.scene12Reaction,
  text: document.querySelector("[data-scene12-reaction]").innerText,
  summaries: [...document.querySelectorAll("[data-scene12-assignment-summary]")].map(node => node.innerText),
  taskCards: document.querySelectorAll("[data-scene12-task]").length,
  cancels: document.querySelectorAll("[data-scene12-line-cancel]").length,
  back: document.body.innerText.includes("返回修改"),
}));
assert.equal(reaction.id, "full");
assert.ok(reaction.text.includes("三项任务都有队员接手"));
assert.equal(reaction.summaries.length, 3);
assert.ok(reaction.summaries[0].includes("你·队长"));
assert.ok(reaction.summaries[1].includes("小丽"));
assert.ok(reaction.summaries[2].includes("小明"));
assert.deepEqual({ taskCards: reaction.taskCards, cancels: reaction.cancels, back: reaction.back }, { taskCards: 0, cancels: 0, back: false });
await shot("scene12-06-reaction");
await page.click("loc=css:[data-scene12-reaction-next]");
await page.waitForSelector("loc=css:[data-scene12-handoff]", { state: "visible" });
assert.ok(await page.evaluate(() => document.querySelector("[data-scene12-handoff]").innerText.includes("三项职责都不能遗漏")));
await shot("scene12-07-handoff");
await page.evaluate(key => {
  window.__scene12OriginalSet = Storage.prototype.setItem;
  window.__scene12FailureWrites = 0;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) {
      window.__scene12FailureWrites += 1;
      throw new DOMException("QA denied", "QuotaExceededError");
    }
    return window.__scene12OriginalSet.call(this, storageKey, value);
  };
}, KEY12);
await page.click("loc=css:[data-scene12-next]");
assert.equal((await snap()).phase, "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene12-storage-notice]")?.textContent.includes("本机暂时无法保存")));
await page.waitForTimeout(300);
assert.equal(await page.evaluate(() => window.__scene12FailureWrites), 2, "persistent failure must settle after click + one effect retry");
await page.evaluate(() => { Storage.prototype.setItem = window.__scene12OriginalSet; });
await page.click("loc=css:[data-scene12-next]");
await page.waitForSelector("loc=css:[data-scene14-phase='discovery']", { state: "visible", timeout: 30000 });
const fixedEnding = await endingSignature();
assert.deepEqual(fixedEnding, { phase: "discovery", dialogue: "xiaoming_arrival", open: false, letter: false });
const record12 = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY12);
assert.equal(record12.assignedCount, 3);
assert.equal(JSON.stringify(record12).includes("拿着地图"), false);
await pass("N8", { fullAssignmentReaction: true, lockedAfterSubmit: true, storageFailureRetries: true, persistentFailureSettles: true, fixedEnding });

// N9 空与部分分工也真实进入同一固定尾声；减少动态直显，记录只含ID且零正式请求。
for (const [index, assignments] of [[], [["task_a", "xiaoli"]]].entries()) {
  if (index === 1) await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await enterScene12();
  if (index === 1) {
    await page.waitForSelector("loc=css:[data-scene12-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
    assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene12-dialogue] [class*='typeCaret']"))), false);
  }
  await completeScene12(page, assignments);
  assert.deepEqual(await endingSignature(), fixedEnding);
  const record = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY12);
  assert.equal(record.assignedCount, assignments.length);
  assert.equal(JSON.stringify(record).includes("方向感强"), false);
}
const network = await page.evaluate(() => performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")));
assert.deepEqual(network, []);
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("N9", { emptyAndPartialConverge: true, reducedMotion: true, idOnlyStorage: true, network });

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await fs.writeFile(`${out}/scene12-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene12-results.json` });
