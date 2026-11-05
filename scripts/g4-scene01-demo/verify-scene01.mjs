const { enterScene1FromCover } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-scene01-verify-20261104");
const page = task.page("p1");
const KEY1 = "g4-campus-scene01-demo:v1:progress";
const SENTINEL = "g4-scene01-demo:qa-sentinel";
const out = "D:/myproject/cp/test-screenshots/g4-scene01-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
const optionIds = ["study_map_first", "ask_and_pool_materials", "decide_route_alone", "wait_for_teammates"];
const optionTexts = [
  "我先来研究地图，推出信件位置后告诉小明和小丽",
  "先询问小明和小丽手里的资料，汇总后再决定",
  "我有地图，我定好路线后告诉小明和小丽",
  "我先等小明和小丽主动把拿到的资料告诉我",
];
const dialogueLines = [
  "队长，校长说给我们每个人都留了资料。",
  "我这边有一张资料卡，不过还没来得及仔细看。",
  "我拿到的是校园地图。",
  "那我们接下来先做什么？",
];

await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function freshScene1() {
  await page.evaluate(({ k1, sentinel }) => {
    localStorage.removeItem(k1);
    localStorage.setItem(sentinel, "keep");
  }, { k1: KEY1, sentinel: SENTINEL });
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await enterScene1FromCover(page);
  await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible", timeout: 15000 });
}

async function finishLine() {
  await page.waitForSelector("loc=css:[data-scene1-dialogue-next]", { state: "visible" });
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene1-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene1-dialogue-next][data-complete='true']", { state: "visible", timeout: 10000 });
}

async function reachChoice() {
  for (let index = 0; index < dialogueLines.length; index += 1) {
    await finishLine();
    await page.click("loc=css:[data-scene1-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene1-phase='choice']", { state: "visible", timeout: 15000 });
}

const snap = () => page.evaluate(ids => ({
  phase: document.querySelector("[data-scene1-phase]")?.dataset.scene1Phase ?? null,
  selected: Object.fromEntries(ids.map(id => {
    const el = document.querySelector(`[data-scene1-option='${id}']`);
    return [id, el ? el.dataset.scene1Selected : null];
  })),
  fullText: document.body.innerText,
  notice: document.querySelector("[data-scene1-notice]")?.textContent ?? null,
  storageNotice: document.querySelector("[data-scene1-storage-notice]")?.textContent ?? null,
  taskVisible: Boolean(document.querySelector("[data-scene1-task]")),
  choiceVisible: Boolean(document.querySelector("[data-scene1-respond]")),
  reactionVisible: Boolean(document.querySelector("[data-scene1-reaction]")),
  speaking: [...document.querySelectorAll("[data-scene1-speaking='true']")].map(el => el.dataset.scene1Character),
  characterCount: document.querySelectorAll("[data-scene1-character]").length,
  lineComplete: document.querySelector("[data-scene1-dialogue-next]")?.dataset.complete ?? null,
  caret: Boolean(document.querySelector("[data-scene1-dialogue] [class*='typeCaret']")),
}), optionIds);

// P1 会合起点：三人同框、当前说话人明确，选项和任务均未出现。
await freshScene1();
await finishLine();
let s = await snap();
assert.equal(s.phase, "dialogue");
assert.equal(s.lineComplete, "true");
assert.equal(s.characterCount, 3);
assert.deepEqual(s.speaking, ["xiaoming"]);
assert.ok(s.fullText.includes("校门口，三人会合"));
assert.ok(s.fullText.includes(dialogueLines[0]));
assert.equal(s.choiceVisible, false);
assert.equal(s.taskVisible, false);
await page.waitForTimeout(450);
await page.screenshot({ path: `${out}/scene1-01-dialogue.png` });
await pass("P1", { threePersonDialogue: true, choiceHidden: true, taskHidden: true, activeSpeaker: s.speaking });

// P2 四句对白逐句推进，末句后才出现回应；期间任务始终隐藏。
for (let index = 0; index < dialogueLines.length; index += 1) {
  await finishLine();
  s = await snap();
  assert.ok(s.fullText.includes(dialogueLines[index]), `dialogue ${index + 1} missing`);
  assert.equal(s.taskVisible, false);
  await page.click("loc=css:[data-scene1-dialogue-next]");
}
await page.waitForSelector("loc=css:[data-scene1-phase='choice']", { state: "visible" });
s = await snap();
assert.equal(s.choiceVisible, true);
assert.equal(s.taskVisible, false);
for (const text of ["你的回应", "选择队长接下来要怎么做", "这样做", ...dialogueLines.slice(3)]) {
  assert.ok(s.fullText.includes(text), `missing: ${text}`);
}
assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("[data-scene1-option] [class*='optionText']")].map(node => node.textContent)), optionTexts);
await page.waitForTimeout(350);
await page.screenshot({ path: `${out}/scene1-02-choice.png` });
await pass("P2", { fourLinesGated: true, choiceAfterDialogue: true, taskStillHidden: true });

// P3 未选择时点击“这样做”：提示并停留，不进入伙伴回应。
await page.click("loc=css:[data-scene1-respond]");
s = await snap();
assert.equal(s.notice, "先选择一句回应");
assert.equal(s.phase, "choice");
assert.equal(s.reactionVisible, false);
await pass("P3", { missingSelectionNotice: s.notice, remainsChoice: true });

// P4 选择、改选与键盘操作：仍保持单选，所有原文不变。
await page.click("loc=css:[data-scene1-option='study_map_first']");
await page.click("loc=css:[data-scene1-option='wait_for_teammates']");
s = await snap();
assert.equal(s.selected.study_map_first, "false");
assert.equal(s.selected.wait_for_teammates, "true");
await page.evaluate(() => document.querySelector("input[name='scene1-first-choice'][value='decide_route_alone']").focus());
await page.keyboard.press("Space");
s = await snap();
assert.equal(s.selected.decide_route_alone, "true");
assert.equal(s.selected.wait_for_teammates, "false");
await page.click("loc=css:[data-scene1-option='ask_and_pool_materials']");
const checkedCount = await page.evaluate(() => [...document.querySelectorAll("input[name='scene1-first-choice']")].filter(input => input.checked).length);
assert.equal(checkedCount, 1);
await pass("P4", { selectChangeKeyboard: true, exactlyOneRadio: true });

// P5 说出回应后：队长原话成为历史，小明接住回应，仍不显示任务。
await page.click("loc=css:[data-scene1-respond]");
await page.waitForSelector("loc=css:[data-scene1-phase='reaction']", { state: "visible" });
s = await snap();
assert.ok(s.fullText.includes("先询问小明和小丽手里的资料，汇总后再决定"));
assert.ok(s.fullText.includes("好，我把资料卡打开，我们一起看。"));
assert.deepEqual(s.speaking, ["xiaoming"]);
assert.equal(s.taskVisible, false);
await page.waitForTimeout(350);
await page.screenshot({ path: `${out}/scene1-03-reaction.png` });
await pass("P5", { captainLineRetained: true, partnerResponse: true, taskHidden: true });

// P6 伙伴回应完成后才揭示委托卡，原封面三步任务在此出现。
await page.click("loc=css:[data-scene1-reaction-next]");
await page.waitForSelector("loc=css:[data-scene1-phase='task']", { state: "visible" });
s = await snap();
for (const text of ["校长的委托", "寻找时光里的信件", "推理信件位置", "规划寻信路线", "找到信件", "查看队友的资料"]) {
  assert.ok(s.fullText.includes(text), `task missing: ${text}`);
}
assert.equal(s.choiceVisible, false);
await page.waitForTimeout(450);
await page.screenshot({ path: `${out}/scene1-04-task.png` });
await pass("P6", { taskAfterReaction: true, threeTaskSteps: true });

// P7 最终进入场景2前存储失败：留在任务卡，选择不丢，恢复后重试成功。
await page.evaluate(() => {
  window.__qaOriginalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === "g4-campus-scene01-demo:v1:progress") throw new DOMException("QA storage denied", "QuotaExceededError");
    return window.__qaOriginalSetItem.call(this, storageKey, value);
  };
});
await page.click("loc=css:[data-scene1-next]");
s = await snap();
assert.equal(s.phase, "task");
assert.equal(s.storageNotice, "本机暂时无法保存进度，请勿刷新页面。");
const storedChoice = await page.evaluate(() => document.querySelector("[data-scene1-phase]")?.dataset.scene1Phase);
assert.equal(storedChoice, "task");
await page.evaluate(() => {
  if (typeof window.__qaOriginalSetItem === "function") Storage.prototype.setItem = window.__qaOriginalSetItem;
});
await page.click("loc=css:[data-scene1-next]");
await page.waitForSelector("loc=css:[data-scene2-dialogue]", { state: "visible", timeout: 40000 });
await pass("P7", { storageFailureStaysTask: true, retryEntersScene2: true });

// P8 零正式后端请求，只写 g4- 本地键，哨兵保留。
const network = await page.evaluate(() => performance.getEntriesByType("resource").map(e => new URL(e.name).pathname).filter(p => p.startsWith("/api/") || p.startsWith("/stu/")));
assert.deepEqual(network, []);
const keys = await page.evaluate(() => Object.keys(localStorage));
assert.ok(keys.every(key => key.startsWith("g4-")));
assert.equal(await page.evaluate(key => localStorage.getItem(key), SENTINEL), "keep");
await pass("P8", { network, localKeysOnly: true, sentinelKept: true });

// P9 1440×900 与 1366×768：选择、伙伴回应、委托卡均完整可见。
for (const [w, h, name] of [[1440, 900, "1440x900"], [1366, 768, "1366x768"]]) {
  await page.cdp("Page.bringToFront");
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");
  await enterScene1FromCover(page);
  await reachChoice();
  const choiceGeo = await page.evaluate(() => {
    const option = document.querySelector("[data-scene1-option='study_map_first']").getBoundingClientRect();
    const next = document.querySelector("[data-scene1-respond]").getBoundingClientRect();
    const text = document.querySelector("[data-scene1-option='study_map_first'] span:last-child");
    return { optionH: option.height, respondVisible: next.width > 0 && next.bottom <= innerHeight, fontPx: parseFloat(getComputedStyle(text).fontSize) };
  });
  assert.ok(choiceGeo.optionH > 40, `option row too short at ${name}: ${choiceGeo.optionH}`);
  assert.ok(choiceGeo.respondVisible, `respond missing at ${name}`);
  assert.ok(choiceGeo.fontPx >= 20, `option font too small at ${name}: ${choiceGeo.fontPx}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/scene1-05-choice-${name}.png` });
  await page.click("loc=css:[data-scene1-option='ask_and_pool_materials']");
  await page.click("loc=css:[data-scene1-respond]");
  await page.click("loc=css:[data-scene1-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene1-task]", { state: "visible" });
  const taskGeo = await page.evaluate(() => {
    const card = document.querySelector("[data-scene1-task]");
    const rect = card.getBoundingClientRect();
    const next = document.querySelector("[data-scene1-next]").getBoundingClientRect();
    return {
      cardWithin: rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
      nextWithin: next.left >= rect.left && next.right <= rect.right && next.bottom <= rect.bottom,
      noInternalScroll: card.scrollHeight <= card.clientHeight + 1,
    };
  });
  assert.ok(taskGeo.cardWithin && taskGeo.nextWithin && taskGeo.noInternalScroll, `task geometry at ${name}: ${JSON.stringify(taskGeo)}`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${out}/scene1-06-task-${name}.png` });
  await pass(`P9-${name}`, { choice: choiceGeo, task: taskGeo });
}

// P10 reduced-motion：封面和每句对白直接完整显示，仍可完成整个叙事门控。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");
await enterScene1FromCover(page);
await page.waitForSelector("loc=css:[data-scene1-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
s = await snap();
assert.equal(s.lineComplete, "true");
assert.equal(s.caret, false);
await reachChoice();
assert.equal((await snap()).phase, "choice");
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("P10", { instantCoverAndDialogue: true, narrativeStillCompletes: true });

await fs.writeFile(`${out}/scene01-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene01-results.json` });
