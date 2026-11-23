const { openCampusFlow, failNextSubmission, waitForSubmissionFailure } = await import("./flow-fixture.mjs");
const { completeScene5 } = await import("./opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-verify-scene05");
const page = task.page("p1");
const out = `${process.cwd()}/test-screenshots/g4-campus/scene05`;
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);

async function enterScene5() {
  await openCampusFlow(page, { pageNumber: 6 });
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForSelector("loc=css:[data-scene5-phase='dialogue']", { state: "visible", timeout: 30000 });
}
async function enterResponse() {
  for (let index = 0; index < 2; index += 1) {
    await page.evaluate(() => {
      const button = document.querySelector("[data-scene5-dialogue-next]");
      if (button?.dataset.complete !== "true") button?.click();
    });
    await page.waitForSelector("loc=css:[data-scene5-dialogue-next][data-complete='true']", { state: "visible" });
    await page.click("loc=css:[data-scene5-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene5-response]", { state: "visible" });
}
async function scene6Signature() {
  await page.waitForSelector("loc=css:[data-scene6-dialogue-next][data-complete='true']", { state: "visible" });
  return page.evaluate(() => ({
    phase: document.querySelector("[data-scene6-phase]")?.dataset.scene6Phase,
    line: document.querySelector("[data-scene6-dialogue]")?.dataset.scene6Dialogue,
    text: document.querySelector("[data-scene6-dialogue]")?.innerText,
    characters: [...document.querySelectorAll("[data-scene6-character]")].map(node => node.dataset.scene6Character),
    cluesOpen: Boolean(document.querySelector("[data-scene6-clues-panel]")),
    places: document.querySelectorAll("[data-scene6-place]").length,
    reasonExists: Boolean(document.querySelector("[data-scene6-reason]")),
    hintMentioned: document.body.innerText.includes("查看提示"),
    distanceLabels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
  }));
}

// M1 前置对白不消耗提示计时：停留超过10秒仍无输入和提示入口。
await enterScene5();
await page.waitForTimeout(10500);
let initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene5-phase]").dataset.scene5Phase,
  line: document.querySelector("[data-scene5-dialogue]")?.dataset.scene5Dialogue,
  characters: [...document.querySelectorAll("[data-scene5-character]")].map(node => node.dataset.scene5Character),
  reasonExists: Boolean(document.querySelector("[data-scene5-reason]")),
  hintExists: Boolean(document.querySelector("[data-scene5-hint-trigger]")),
  cluesOpen: Boolean(document.querySelector("[data-scene5-clues-panel]")),
  labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
}));
assert.equal(initial.phase, "dialogue");
assert.equal(initial.line, "captain_open_map");
assert.deepEqual(initial.characters, ["xiaoming", "captain", "xiaoli"]);
assert.equal(initial.reasonExists, false);
assert.equal(initial.hintExists, false);
assert.deepEqual(initial.labels, []);
await pass("M1", { fixedDialogue: true, hintNotConsumedByDialogue: true, characters: initial.characters });

// M2 两句原对白完成后才出现空输入；提示从此时重新计时。
await enterResponse();
assert.equal(await page.evaluate(() => document.querySelector("[data-scene5-reason]")?.value), "");
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene5-hint-trigger]"))), false);
assert.equal(await page.evaluate(() => document.querySelectorAll("input[name='scene4-understanding']").length), 0);
const xiaomingHistory = await page.evaluate(() => document.querySelector("[data-scene5-history='xiaoming_straight_path']")?.innerText);
assert.ok(xiaomingHistory.includes("你们看，食堂到教学楼的这条路就是笔直的！所以“直接到达”肯定就是走直线、不拐弯！"));
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene5-history]").length), 1);
await pass("M2", { responseGated: true, emptyReason: true, hintTimerStartsAtResponse: true, xiaomingOriginalRetained: true });

// M3 线索、10秒提示与地图操作保持，草稿不丢失。
await page.click("loc=css:[data-scene5-clue-trigger]");
assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("[data-scene5-clues-panel] li span")].map(node => node.textContent)), ["信件不在操场和体育馆", "信件不在上课的地方", "信件所在地从食堂能直接到达"]);
await page.click("loc=css:[data-scene5-clues-close]");
await page.waitForSelector("loc=css:[data-scene5-hint-trigger]", { state: "visible", timeout: 15000 });
await page.click("loc=css:[data-scene5-hint-trigger]");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene5-hint-panel]")?.textContent.includes("先想")));
await page.screenshot({ path: `${out}/scene5-narrative-hint.png` });
await page.click("loc=css:[data-scene5-hint-close]");
await page.fill("loc=css:[data-scene5-reason]", "这条直路通向教学楼，但线索排除了上课的地方。");
await page.click("loc=css:[data-scene5-rotate-left]");
await page.click("loc=css:[data-scene5-zoom-in]");
await page.click("loc=css:[data-scene5-reset-view]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene5-reason]")?.value), "这条直路通向教学楼，但线索排除了上课的地方。");
await pass("M3", { cluesHintAndCameraPreserveDraft: true });

// M4 不同、无关、空和白空格文本都进入相同事实复盘与下一步。
const variants = ["我支持小明，直线就是直接到达。", "随便写一句。", "", "   "];
const handoffs = [];
for (const reason of variants) {
  await enterScene5();
  await completeScene5(page, reason, { goNext: false });
  const handoff = await page.evaluate(() => document.querySelector("[data-scene5-handoff]")?.innerText);
  assert.ok(handoff.includes("用线索逐项排除地点"));
  assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene5-response]") || document.body.innerText.includes("返回修改"))), false);
  handoffs.push(handoff);
}
assert.ok(handoffs.every(value => value === handoffs[0]));
await pass("M4", { arbitraryAndEmptyResponsesConverge: true, variants: variants.length });

// M5 两种相反文本之后，场景6固定首句与空白初态一致。
await enterScene5();
await completeScene5(page, variants[0]);
const signatureA = await scene6Signature();
await enterScene5();
await completeScene5(page, variants[1]);
const signatureB = await scene6Signature();
assert.deepEqual(signatureA, signatureB);
assert.equal(signatureA.line, "captain_analyze");
assert.equal(signatureA.places, 0);
assert.equal(signatureA.reasonExists, false);
assert.deepEqual(signatureA.characters, ["xiaoming", "captain", "xiaoli"]);
await pass("M5", { fixedScene6RegardlessOfText: true, signature: signatureA });

// M6 提交失败留在场景5便笺，恢复后重试进入场景6。
await enterScene5();
await completeScene5(page, "提交失败也不丢这段文字", { goNext: false });
await failNextSubmission(page);
await page.click("loc=css:[data-scene5-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene5-phase]")?.dataset.scene5Phase), "handoff");
await waitForSubmissionFailure(page);
await page.click("loc=css:[data-scene5-next]");
await page.waitForSelector("loc=css:[data-scene6-phase='dialogue']", { state: "visible" });
await pass("M6", { submissionFailureStaysAndRetries: true });

// M7 减少动态直接完整，仍可进入事实复盘。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene5();
await page.waitForSelector("loc=css:[data-scene5-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene5-dialogue] [class*='typeCaret']"))), false);
await completeScene5(page, "", { goNext: false });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("M7", { reducedMotionInstantAndReviewReachable: true });

// M8 当前场景的草稿未写入逐场景存储。
assert.equal(await page.evaluate(() => window.campusFlowTest.sceneStorageWrites.length > 0), false);
await pass("M8", { noPerSceneStorage: true });
await fs.writeFile(`${out}/scene05-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene05-results.json` });
