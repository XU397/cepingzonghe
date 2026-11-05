const { completeThroughScene3, completeScene4 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-map-evidence-lock-20261105");
const page = task.page("p1");
const KEY4 = "g4-campus-scene04-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene04-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene4() {
  await page.evaluate(key => localStorage.removeItem(key), KEY4);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene3(page);
  await page.waitForSelector("loc=css:[data-scene4-phase='dialogue']", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") !== null, undefined, { timeout: 30000 });
}
async function advance() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene4-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene4-dialogue-next][data-complete='true']", { state: "visible" });
  await page.click("loc=css:[data-scene4-dialogue-next]");
}
async function scene5Signature() {
  return page.evaluate(() => ({
    phase: document.querySelector("[data-scene5-phase]")?.dataset.scene5Phase,
    line: document.querySelector("[data-scene5-dialogue]")?.dataset.scene5Dialogue,
    text: document.querySelector("[data-scene5-dialogue]")?.innerText,
    characters: [...document.querySelectorAll("[data-scene5-character]")].map(node => node.dataset.scene5Character),
    cluesOpen: Boolean(document.querySelector("[data-scene5-clues-panel]")),
    reasonExists: Boolean(document.querySelector("[data-scene5-reason]")),
    hintExists: Boolean(document.querySelector("[data-scene5-hint-trigger]")),
    distanceLabels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  }));
}

// Q1 固定开始：只有首句对白，无任务/选项；三人、地图与线索入口在场。
await enterScene4();
let initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene4-phase]").dataset.scene4Phase,
  line: document.querySelector("[data-scene4-dialogue]")?.dataset.scene4Dialogue,
  choices: document.querySelectorAll("[data-scene4-option]").length,
  characters: [...document.querySelectorAll("[data-scene4-character]")].map(node => node.dataset.scene4Character),
  cluesOpen: Boolean(document.querySelector("[data-scene4-clues-panel]")),
  hintMentioned: document.body.innerText.includes("查看提示"),
  mapCanvas: Boolean(document.querySelector("[class*='mapWrap'] canvas")),
}));
assert.equal(initial.phase, "dialogue");
assert.equal(initial.line, "captain_clue3");
assert.equal(initial.choices, 0);
assert.deepEqual(initial.characters, ["xiaoming", "captain", "xiaoli"]);
assert.equal(initial.cluesOpen, false);
assert.equal(initial.hintMentioned, false);
assert.equal(initial.mapCanvas, true);
await pass("Q1", initial);

// Q2 三句原文自控出现，最后一句后才显示原任务和四选项。
const lines = [];
for (const expected of ["captain_clue3", "xiaoming_straight", "xiaoli_not_pass"]) {
  await page.evaluate(() => document.querySelector("[data-scene4-dialogue-next]")?.click());
  await page.waitForSelector("loc=css:[data-scene4-dialogue-next][data-complete='true']", { state: "visible" });
  lines.push(await page.evaluate(() => document.querySelector("[data-scene4-dialogue]").dataset.scene4Dialogue));
  assert.equal(lines.at(-1), expected);
  await page.click("loc=css:[data-scene4-dialogue-next]");
}
await page.waitForSelector("loc=css:[data-scene4-choice]", { state: "visible" });
const choiceText = await page.evaluate(() => document.body.innerText);
for (const text of ["小明和小丽的理解不一样，你觉得该怎么办？", "听小明的，因为他先说的。", "听小丽的，不经过其他地点就是直接到达。", "打开地图对照一下，看路是怎么画的。", "不用管他们，我觉得是哪里就是哪里。"]) assert.ok(choiceText.includes(text));
assert.equal(await page.evaluate(() => document.querySelectorAll("input[name='scene4-understanding']:checked").length), 0);
const history = await page.evaluate(() => ({
  ids: [...document.querySelectorAll("[data-scene4-history]")].map(node => node.dataset.scene4History),
  text: document.querySelector("[data-scene4-dialogue-review]")?.innerText,
}));
assert.deepEqual(history.ids, ["captain_clue3", "xiaoming_straight", "xiaoli_not_pass"]);
for (const text of ["线索3说从食堂能直接到达，什么叫直接到达？", "直接到达？那肯定是不拐弯，走直线啊！拐弯就不算直接到达！", "不对吧，直接到的意思是不是中间不经过其他地方啊。"]) assert.ok(history.text.includes(text));
await pass("Q2", { controlledLines: lines, taskGated: true, fullDialogueRetainedWithChoices: true });

// Q3 改选、键盘、线索和地图操作保持原交互。
await page.click("loc=css:[data-scene4-option='follow_xiaoli']");
await page.click("loc=css:[data-scene4-option='check_map_together']");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene4-option='check_map_together']").dataset.scene4Selected), "true");
await page.focus("loc=css:input[value='check_map_together']");
await page.keyboard.press("ArrowDown");
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene4-understanding']:checked")?.value), "trust_my_own");
await page.click("loc=css:[data-scene4-clue-trigger]");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene4-clues-panel] li").length), 3);
await page.click("loc=css:[data-scene4-clues-close]");
await page.click("loc=css:[data-scene4-rotate-left]");
await page.click("loc=css:[data-scene4-zoom-in]");
await page.click("loc=css:[data-scene4-reset-view]");
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene4-understanding']:checked")?.value), "trust_my_own");
await page.screenshot({ path: `${out}/scene4-narrative-choice.png` });
await pass("Q3", { selectChangeKeyboard: true, cluesAndCameraKeepAnswer: true });

// Q4 四个选项与未选择均有本页回应，随后进入同一整理便笺。
const reactions = {};
for (const optionId of ["follow_xiaoming", "follow_xiaoli", "check_map_together", "trust_my_own", null]) {
  await enterScene4();
  await completeScene4(page, optionId, { goNext: false });
  const state = await page.evaluate(() => ({ handoff: document.querySelector("[data-scene4-handoff]")?.innerText, stored: JSON.parse(localStorage.getItem("g4-campus-scene04-demo:v1:progress")) }));
  assert.ok(state.handoff.includes("用地图核对两种理解"));
  assert.equal(state.stored.selectedOptionId, optionId);
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene4-choice]") || document.body.innerText.includes("返回修改"))), false);
  reactions[optionId ?? "no_selection"] = state.handoff;
}
await pass("Q4", { allFourPlusEmptyConverge: true, branches: Object.keys(reactions) });

// Q5 两种极端选择之后，场景5固定首句、人物和初始界面完全一致。
await enterScene4();
await completeScene4(page, "follow_xiaoming");
const signatureA = await scene5Signature();
await enterScene4();
await completeScene4(page, "trust_my_own");
const signatureB = await scene5Signature();
assert.deepEqual(signatureA, signatureB);
assert.equal(signatureA.phase, "dialogue");
assert.equal(signatureA.line, "captain_open_map");
assert.equal(signatureA.reasonExists, false);
assert.deepEqual(signatureA.characters, ["xiaoming", "captain", "xiaoli"]);
await pass("Q5", { fixedScene5RegardlessOfChoice: true, signature: signatureA });

// Q6 存储失败留在场景4便笺，恢复后重试才进入固定场景5。
await enterScene4();
await completeScene4(page, "follow_xiaoli", { goNext: false });
await page.evaluate(key => {
  window.__scene4OriginalSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) throw new DOMException("QA denied", "QuotaExceededError");
    return window.__scene4OriginalSet.call(this, storageKey, value);
  };
}, KEY4);
await page.click("loc=css:[data-scene4-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene4-phase]")?.dataset.scene4Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene4-notice]")?.textContent.includes("本机暂时无法保存")));
await page.evaluate(() => { Storage.prototype.setItem = window.__scene4OriginalSet; });
await page.click("loc=css:[data-scene4-next]");
await page.waitForSelector("loc=css:[data-scene5-phase='dialogue']", { state: "visible" });
await pass("Q6", { storageFailureStaysAndRetries: true });

// Q7 减少动态直接完整显示，门控不变。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene4();
await page.waitForSelector("loc=css:[data-scene4-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene4-dialogue] [class*='typeCaret']"))), false);
await completeScene4(page);
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("Q7", { reducedMotionInstantAndReachable: true });

const network = await page.evaluate(() => performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")));
assert.deepEqual(network, []);
await pass("Q8", { network });
await fs.writeFile(`${out}/scene04-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene04-results.json` });
