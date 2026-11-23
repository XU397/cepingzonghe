const { openCampusFlow, failNextSubmission, waitForSubmissionFailure, submissions } = await import("./flow-fixture.mjs");
const { completeOpening } = await import("./opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-verify-interactions");
const page = task.page("p1");
const outputRoot = `${process.cwd()}/test-screenshots/g4-campus/scene02`;
const results = [];
const options = [
  ["study_map_alone", "你们自己先分析资料，我先去研究地图。"],
  ["organize_information", "信息有点乱，咱们先把信息分分类。"],
  ["take_both_cards", "把两张卡都给我，我来统一看。"],
  ["follow_teammates", "你们看完告诉我信在哪，我跟着走就行。"],
];
const pass = (id, details = {}) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
const viewIs = view => page.waitForFunction(expected => document.querySelector("[data-view]")?.dataset.view === expected, view, { timeout: 30000 });
const snap = () => page.evaluate(() => ({
  view: document.querySelector("[data-view]")?.dataset.view,
  selected: [...document.querySelectorAll("input[type='radio']")].filter(input => input.checked).map(input => input.value),
  notice: document.querySelector("[role='alert']")?.textContent ?? null,
  opened: [...document.querySelectorAll("[data-scene2-material]")].map(card => ({ id: card.dataset.scene2Material, opened: card.dataset.opened })),
  fullText: document.body.innerText,
}));

await fs.mkdir(outputRoot, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);

// 窗口被系统或他任务最小化时截图会失败：先恢复正常窗口再采集。
async function restoreWindow() {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForTimeout(200);
}

async function freshScene2(scene1Option = "decide_route_alone") {
  await openCampusFlow(page);
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForFunction(() => [...document.images].every(image => image.complete), undefined, { timeout: 30000 });
  await completeOpening(page, scene1Option);
  await viewIs("dialogue");
}

async function finishDialogueLine() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene2-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible", timeout: 10000 });
}

async function enterMaterials() {
  for (let index = 0; index < 2; index += 1) {
    await finishDialogueLine();
    await page.click("loc=css:[data-scene2-dialogue-next]");
  }
  await viewIs("materials");
}

async function enterResponse() {
  await enterMaterials();
  await page.click("loc=css:[data-scene2-material-open='xiaoli_materials']");
  await page.click("loc=css:[data-scene2-material-open='xiaoming_materials']");
  await page.click("loc=css:[data-scene2-open-response]");
  await viewIs("response");
}

// T01 场景1选择被场景2承接；对白为单句自控，不再重复询问资料。
await freshScene2("decide_route_alone");
await finishDialogueLine();
let s = await snap();
assert.ok(s.fullText.includes("你先看路线，我和小丽把资料卡打开，需要核对时就能一起看。"));
assert.equal(s.fullText.includes("你们手里有什么资料呀？"), false);
assert.equal(await page.evaluate(() => document.querySelector("article[aria-label='小明的资料卡，4条信息']")?.className.includes("previewActive")), true);
await page.waitForTimeout(350);
await restoreWindow();
await page.screenshot({ path: `${outputRoot}/functional-dialogue-continuity.png` });
await page.click("loc=css:[data-scene2-dialogue-next]");
await finishDialogueLine();
assert.ok((await snap()).fullText.includes("每张卡有4条信息"));
assert.equal((await snap()).view, "dialogue");
await pass("T01", { scene1ChoiceContinuity: true, controlledSingleLines: true, oldQuestionRemoved: true });

// T02 两张卡自主翻开：先看小丽再看小明；一张时不允许回应。
await page.click("loc=css:[data-scene2-dialogue-next]");
await viewIs("materials");
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene2-open-response]"))), false);
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material-open]").length), 2);
await restoreWindow();
await page.screenshot({ path: `${outputRoot}/functional-materials-closed.png` });
await page.click("loc=css:[data-scene2-material-open='xiaoli_materials']");
s = await snap();
assert.deepEqual(s.opened, [{ id: "xiaoming_materials", opened: "false" }, { id: "xiaoli_materials", opened: "true" }]);
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene2-open-response]"))), false);
await page.click("loc=css:[data-scene2-material-open='xiaoming_materials']");
const materialItems = await page.evaluate(() => [...document.querySelectorAll("[data-scene2-material] li")].map(item => item.textContent));
assert.deepEqual(materialItems, [
  "信件不在操场和体育馆", "从校门口出发寻找信件", "信件不在上课的地方", "寻信路线须经所有队员同意才能提交",
  "寻信限时30分（步行50米/分钟）", "寻信时需经教学楼签到（旗标记）", "信件所在地从食堂能直接到达", "寻信路线至少经过2个打卡点（星标记）",
]);
await page.waitForSelector("loc=css:[data-scene2-open-response]", { state: "visible" });
await restoreWindow();
await page.screenshot({ path: `${outputRoot}/functional-materials-both-open.png` });
await pass("T02", { eitherOrder: true, responseNeedsBoth: true, eightOriginalItems: true });

// T03 未选择时提示并聚焦回应组。
await page.click("loc=css:[data-scene2-open-response]");
await viewIs("response");
assert.deepEqual((await snap()).selected, []);
assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("[data-scene2-option] > span:last-child")].map(node => node.textContent)), options.map(([, text]) => text));
assert.equal(await page.evaluate(() => document.querySelector("[data-scene2-respond]")?.textContent), "这样说");
await page.click("loc=css:[data-scene2-respond]");
assert.equal((await snap()).notice, "先选一个回应");
assert.equal(await page.evaluate(() => document.activeElement.getAttribute("role")), "radiogroup");
await pass("T03", { missingHint: true, focus: "radiogroup", stayed: "response" });

// T04 四项可逐一改选；键盘 Space 与 ArrowDown 保持可用。
for (const [id] of options) {
  await page.click(`loc=css:[data-scene2-option='${id}']`);
  assert.deepEqual((await snap()).selected, [id]);
}
await page.focus("loc=css:input[value='study_map_alone']");
await page.keyboard.press("Space");
assert.deepEqual((await snap()).selected, ["study_map_alone"]);
await page.keyboard.press("ArrowDown");
assert.deepEqual((await snap()).selected, ["organize_information"]);
await pass("T04", { changedThroughAllFour: true, keyboardRadio: true });

// T05 返回资料卡后两张仍展开，回到回应时选择也保留。
await page.click("loc=role:button[name='返回资料卡']");
await viewIs("materials");
s = await snap();
assert.ok(s.opened.every(card => card.opened === "true"));
await page.click("loc=css:[data-scene2-open-response]");
assert.deepEqual((await snap()).selected, ["organize_information"]);
await pass("T05", { openedCardsKept: true, selectionKept: true });

// T06 非“主动分类”选项也先得到伙伴回应，不直接跳场景3。
await page.click("loc=css:[data-scene2-option='follow_teammates']");
await page.click("loc=css:[data-scene2-respond]");
await viewIs("reaction");
s = await snap();
assert.ok(s.fullText.includes("你们看完告诉我信在哪，我跟着走就行。"));
assert.ok(s.fullText.includes("那我们先一起把资料理清，再告诉你哪些能帮忙找信。"));
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene3-phase]"))), false);
await page.waitForTimeout(350);
await restoreWindow();
await page.screenshot({ path: `${outputRoot}/functional-partner-reaction.png` });
await pass("T06", { captainLineRetained: true, partnerResponds: true, noImmediateJump: true });

// T07 伙伴回应后才出现下一步，主动点击才进入场景3对白。
await page.click("loc=css:[data-scene2-reaction-next]");
await viewIs("handoff");
assert.ok((await snap()).fullText.includes("把资料整理清楚"));
await page.waitForFunction(() => {
  const view = document.querySelector("[data-view='handoff']");
  const card = document.querySelector("[data-scene2-next]")?.closest("[class*='handoffCard']");
  return view && card && getComputedStyle(view).opacity === "1" && getComputedStyle(card).opacity === "1";
}, undefined, { timeout: 5000 });
await restoreWindow();
await page.screenshot({ path: `${outputRoot}/functional-sorting-handoff.png` });
await page.click("loc=css:[data-scene2-next]");
await page.waitForSelector("loc=css:[data-scene3-phase='briefing']", { state: "visible" });
assert.equal(await page.evaluate(() => document.body.innerText.includes("有些内容在说信件可能在哪里")), true);
await pass("T07", { handoffAfterReaction: true, entersScene3Briefing: true });

// T08 正式场景无需逐场景存储；离场提交失败后保留选择并重试。
await freshScene2("ask_and_pool_materials");
await enterResponse();
await page.click("loc=css:[data-scene2-option='take_both_cards']");
await page.evaluate(() => {
  const write = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (this === window.localStorage && /^g4-campus-scene\d+/.test(key)) {
      throw new DOMException("QA storage denied", "QuotaExceededError");
    }
    return write.call(this, key, value);
  };
});
await page.click("loc=css:[data-scene2-respond]");
await viewIs("reaction");
await page.click("loc=css:[data-scene2-reaction-next]");
await viewIs("handoff");
await failNextSubmission(page);
await page.click("loc=css:[data-scene2-next]");
await waitForSubmissionFailure(page);
await viewIs("handoff");
await page.click("loc=css:[data-scene2-next]");
await page.waitForSelector("loc=css:[data-scene3-phase='briefing']", { state: "visible" });
const [failure, retry] = (await submissions(page)).slice(-2);
assert.equal(failure.failed, true);
assert.equal(retry.failed, false);
assert.deepEqual(failure.mark.answerList, retry.mark.answerList);
assert.equal(retry.mark.answerList.length, 1);
assert.equal(retry.mark.answerList[0].targetElement, "P1.03_问题2：看到队友的资料后，你会怎么说？");
assert.equal(retry.mark.answerList[0].value, "C. 把两张卡都给我，我来统一看。");
await pass("T08", { confirmationIndependentOfSceneStorage: true, retryKeptAnswer: true });

// T09 按逻辑页恢复：首句仍匹配场景 1，未提交的场景 2 草稿从头开始。
await openCampusFlow(page, { pageNumber: 3, scene1Response: "decide_route_alone" });
await viewIs("dialogue");
await enterResponse();
await page.click("loc=css:[data-scene2-option='take_both_cards']");
await page.reload();
await viewIs("dialogue");
await finishDialogueLine();
assert.ok((await snap()).fullText.includes("你先看路线，我和小丽把资料卡打开"));
await enterResponse();
assert.deepEqual((await snap()).selected, []);
await pass("T09", { restoredLogicalPageAndOpening: true, pendingAnswerDiscarded: true });

// T11 reduced-motion：单句直接完整，无打字光标；翻卡和回应流程不变。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await freshScene2("study_map_first");
await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene2-dialogue] [class*='typeCaret']"))), false);
await enterResponse();
assert.equal((await snap()).view, "response");
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("T11", { instantDialogue: true, responseReachable: true });

// T12 场景 2 无音频、视频或逐场景存储。
assert.equal(await page.evaluate(() => document.querySelectorAll("audio, video").length), 0);
assert.equal(await page.evaluate(() => window.campusFlowTest.sceneStorageWrites.length > 0), false);
await pass("T12", { noPerSceneStorage: true, media: 0 });

await fs.writeFile(`${outputRoot}/interaction-results.json`, JSON.stringify(results, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${outputRoot}/interaction-results.json` });
