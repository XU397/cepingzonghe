const { completeThroughScene2, startScene3Sorting, completeScene3 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-scene03-verify-20261104");
const page = task.page("p1");
const KEY2 = "g4-campus-scene02-demo:v1:progress";
const KEY3 = "g4-campus-scene03-demo:v1:progress";
const SENTINEL = "g4-scene03-demo:qa-sentinel";
const out = "D:/myproject/cp/test-screenshots/g4-scene03-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
const cardIds = ["exclude_sports", "start_gate", "exclude_classrooms", "time_and_speed", "teaching_checkin", "direct_from_cafeteria", "minimum_checkpoints", "team_consent"];

await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene3() {
  await page.evaluate(({ k2, k3, sentinel }) => {
    localStorage.removeItem(k2);
    localStorage.removeItem(k3);
    localStorage.setItem(sentinel, "keep");
  }, { k2: KEY2, k3: KEY3, sentinel: SENTINEL });
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene2(page, "ask_and_pool_materials", "organize_information");
  await page.waitForSelector("loc=css:[data-scene3-phase='briefing']", { state: "visible", timeout: 30000 });
  await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
}

async function finishBriefingLine() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene3-briefing-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene3-briefing-next][data-complete='true']", { state: "visible", timeout: 10000 });
}

const snapshot = () => page.evaluate(() => ({
  phase: document.querySelector("[data-scene3-phase]")?.dataset.scene3Phase ?? null,
  cards: [...document.querySelectorAll("[data-scene3-card]")].map(card => ({
    id: card.dataset.scene3Card,
    location: card.dataset.scene3Location,
    owner: card.dataset.scene3Owner,
    text: card.querySelector("[class*='cardText']")?.textContent,
  })),
  progress: document.querySelector("[data-scene3-progress]")?.textContent ?? null,
  counts: Object.fromEntries([...document.querySelectorAll("[data-scene3-count]")].map(el => [el.dataset.scene3Count, el.textContent])),
  selected: document.querySelector("[data-scene3-card][aria-pressed='true']")?.dataset.scene3Card ?? null,
  pickHint: document.querySelector("[data-scene3-pick-hint]")?.textContent ?? null,
  feedback: document.querySelector("[data-scene3-feedback]")?.textContent ?? null,
  completeButton: Boolean(document.querySelector("[data-scene3-complete]")),
  nextButton: Boolean(document.querySelector("[data-scene3-next]")),
  fullText: document.body.innerText,
}));

async function dragCard(cardId, zone) {
  await page.evaluate(({ id, target }) => {
    const card = document.querySelector(`[data-scene3-card='${id}']`);
    const zoneEl = document.querySelector(`[data-scene3-zone='${target}']`);
    const transfer = new DataTransfer();
    card.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: transfer }));
    zoneEl.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer: transfer }));
    zoneEl.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, { id: cardId, target: zone });
  await page.waitForTimeout(120);
}

const clickCard = async cardId => page.click(`loc=css:[data-scene3-card='${cardId}']`);

// N1 对白先于工作台：两句分类依据完成后才允许开始整理。
await enterScene3();
let snap = await snapshot();
assert.equal(snap.phase, "briefing");
assert.equal(snap.cards.length, 0);
assert.equal(snap.completeButton, false);
assert.equal(snap.nextButton, false);
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene3-character]").length), 3);
await finishBriefingLine();
assert.ok((await snapshot()).fullText.includes("有些内容在说信件可能在哪里"));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/scene3-01-briefing.png` });
await page.click("loc=css:[data-scene3-briefing-next]");
await finishBriefingLine();
assert.ok((await snapshot()).fullText.includes("也有些在告诉我们路线该怎么走"));
await page.click("loc=css:[data-scene3-briefing-next]");
await page.waitForSelector("loc=css:[data-scene3-phase='sorting']", { state: "visible" });
await pass("N1", { briefingBeforeWorkspace: true, twoLines: true, taskGated: true });

// N2 初始八卡全在候选区，来源归属完整，无完成/下一页按钮。
snap = await snapshot();
assert.equal(snap.cards.length, 8);
assert.ok(snap.cards.every(card => card.location === "bank"));
assert.equal(snap.progress, "已整理 0/8 条信息");
assert.deepEqual(snap.counts, { letter_clues: "0条", route_planning: "0条" });
assert.equal(snap.cards.filter(card => card.owner === "xiaoming").length, 4);
assert.equal(snap.cards.filter(card => card.owner === "xiaoli").length, 4);
assert.equal(snap.completeButton, false);
assert.equal(snap.nextButton, false);
assert.equal(snap.fullText.includes("你们决定先分类"), false);
await page.waitForTimeout(350);
await page.screenshot({ path: `${out}/scene3-02-initial.png` });
await pass("N2", { eightInBank: true, sourceOwners: true, completionHidden: true });

// N3 点击等价操作：选中→放入→拖回候选，计数同步增减。
await clickCard("exclude_sports");
snap = await snapshot();
assert.equal(snap.selected, "exclude_sports");
assert.ok(snap.pickHint?.includes("已选中"));
await page.click("loc=css:[data-scene3-zone='letter_clues']");
snap = await snapshot();
assert.equal(snap.cards.find(card => card.id === "exclude_sports")?.location, "letter_clues");
assert.equal(snap.progress, "已整理 1/8 条信息");
assert.ok(snap.feedback.includes("第一张放好了"));
await clickCard("exclude_sports");
await page.click("loc=css:[data-scene3-zone='bank']");
snap = await snapshot();
assert.equal(snap.cards.find(card => card.id === "exclude_sports")?.location, "bank");
assert.equal(snap.progress, "已整理 0/8 条信息");
await pass("N3", { clickPlaceAndReturn: true, firstFeedback: true });

// N4 拖拽移动而非复制，来源仍为小丽。
await dragCard("time_and_speed", "route_planning");
snap = await snapshot();
assert.equal(snap.cards.filter(card => card.id === "time_and_speed").length, 1);
assert.equal(snap.cards.find(card => card.id === "time_and_speed")?.location, "route_planning");
assert.equal(snap.cards.find(card => card.id === "time_and_speed")?.owner, "xiaoli");
await page.screenshot({ path: `${out}/scene3-03-dragged.png` });
await pass("N4", { dragMove: true, ownerKept: true });

// N5 跨区改放。
await dragCard("time_and_speed", "letter_clues");
snap = await snapshot();
assert.equal(snap.cards.find(card => card.id === "time_and_speed")?.location, "letter_clues");
assert.equal(snap.counts.letter_clues, "1条");
assert.equal(snap.counts.route_planning, "0条");
await pass("N5", { crossCategoryMove: true });

// N6 取消拖拽位置不变。
await page.evaluate(() => {
  const card = document.querySelector("[data-scene3-card='start_gate']");
  card.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() }));
});
snap = await snapshot();
assert.equal(snap.cards.find(card => card.id === "start_gate")?.location, "bank");
assert.equal(snap.progress, "已整理 1/8 条信息");
await pass("N6", { cancelledDragKeepsPlace: true });

// N7 4/8 时出现中途反馈，仍不能完成。
for (const id of ["start_gate", "exclude_classrooms", "teaching_checkin"]) await dragCard(id, "route_planning");
snap = await snapshot();
assert.equal(snap.progress, "已整理 4/8 条信息");
assert.ok(snap.feedback.includes("已经整理一半了"));
assert.equal(snap.completeButton, false);
assert.equal(snap.nextButton, false);
await page.screenshot({ path: `${out}/scene3-04-half.png` });
await pass("N7", { halfFeedback: true, completionStillHidden: true });

// N8 容量不设限：八条均可放入同一分类；8/8 才出现完成整理。
for (const id of cardIds) await dragCard(id, "route_planning");
snap = await snapshot();
assert.equal(snap.progress, "已整理 8/8 条信息");
assert.equal(snap.counts.route_planning, "8条");
assert.equal(snap.completeButton, true);
assert.equal(snap.nextButton, false);
assert.ok(snap.feedback.includes("八条都放进分类框了"));
await page.screenshot({ path: `${out}/scene3-05-all-in-one.png` });
await pass("N8", { allInOneCategory: true, completeOnlyAtEight: true });

// N9 分类卡保留完整原文与旗星，不含正确性反馈。
const zoneTexts = await page.evaluate(() => [...document.querySelectorAll("[data-scene3-zone='route_planning'] [data-scene3-card] [class*='cardText']")].map(el => el.textContent));
assert.ok(zoneTexts.includes("寻信路线须经所有队员同意才能提交"));
assert.ok(zoneTexts.every(text => text.length > 6));
assert.equal(await page.evaluate(() => /回答正确|答对|错误答案/.test(document.body.innerText)), false);
await pass("N9", { fullTextInCategory: zoneTexts.length, noCorrectnessFeedback: true });

// N10 本地记录保持原结构，不含选择态、视图或答案映射；刷新回封面。
const stored = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY3);
assert.equal(stored.placedCount, 8);
assert.ok(!("selectedCardId" in stored) && !("view" in stored));
assert.ok(!JSON.stringify(stored).match(/answer|correct|正确/));
assert.equal(await page.evaluate(key => localStorage.getItem(key), SENTINEL), "keep");
await page.reload();
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.waitForSelector("loc=role:button[name='开始故事']", { state: "visible", timeout: 30000 });
await pass("N10", { storedPlacementObserved: true, reloadReturnsCover: true });

// N11 完整分类→完成对白→返回调整→存储失败重试→场景4。
await enterScene3();
await completeScene3(page, { goNext: false });
snap = await snapshot();
assert.equal(snap.phase, "complete");
assert.ok(snap.fullText.includes("现在，我们可以拿着这些线索继续讨论了"));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/scene3-06-complete.png` });
await page.click("loc=css:[data-scene3-return]");
assert.equal((await snapshot()).progress, "已整理 8/8 条信息");
await page.click("loc=css:[data-scene3-complete]");
await page.evaluate(() => {
  window.__qaOriginalSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (key === "g4-campus-scene03-demo:v1:progress") throw new DOMException("QA denied", "QuotaExceededError");
    return window.__qaOriginalSetItem.call(this, key, value);
  };
});
await page.click("loc=css:[data-scene3-next]");
assert.equal((await snapshot()).phase, "complete");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene3-notice]")?.textContent), "本机暂时无法保存进度，请勿刷新页面。");
await page.evaluate(() => { Storage.prototype.setItem = window.__qaOriginalSetItem; });
await page.click("loc=css:[data-scene3-next]");
await page.waitForSelector("loc=css:[data-scene4-next]", { state: "visible", timeout: 30000 });
await pass("N11", { completeDialogue: true, returnKeepsPlacement: true, storageRetry: true, nextScene4: true });

// N12 reduced-motion 下两句对白直接完整，工作台仍可进入。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");
await completeThroughScene2(page);
await page.waitForSelector("loc=css:[data-scene3-briefing-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene3-briefing] [class*='typeCaret']"))), false);
await startScene3Sorting(page);
assert.equal((await snapshot()).phase, "sorting");
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("N12", { instantBriefing: true, sortingReachable: true });

// N13 零正式后端请求，哨兵键保留。
const network = await page.evaluate(() => performance.getEntriesByType("resource").map(e => new URL(e.name).pathname).filter(p => p.startsWith("/api/") || p.startsWith("/stu/")));
assert.deepEqual(network, []);
assert.equal(await page.evaluate(key => localStorage.getItem(key), SENTINEL), "keep");
await pass("N13", { network, sentinelKept: true });

await fs.writeFile(`${out}/scene03-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene03-results.json` });
