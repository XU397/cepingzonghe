const { completeThroughScene5, completeScene6 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-map-evidence-lock-20261105");
const page = task.page("p1");
const KEY4 = "g4-campus-scene04-demo:v1:progress";
const KEY5 = "g4-campus-scene05-demo:v1:progress";
const KEY6 = "g4-campus-scene06-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene06-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterScene6() {
  await page.evaluate(key => localStorage.removeItem(key), KEY6);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene5(page);
  await page.waitForSelector("loc=css:[data-scene6-phase='dialogue']", { state: "visible", timeout: 30000 });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") !== null, undefined, { timeout: 30000 });
}
async function enterReasoning() {
  for (let index = 0; index < 3; index += 1) {
    await page.evaluate(() => {
      const button = document.querySelector("[data-scene6-dialogue-next]");
      if (button?.dataset.complete !== "true") button?.click();
    });
    await page.waitForSelector("loc=css:[data-scene6-dialogue-next][data-complete='true']", { state: "visible" });
    await page.click("loc=css:[data-scene6-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene6-reasoning]", { state: "visible" });
}
async function advanceReview() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene6-review-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene6-review-dialogue-next][data-complete='true']", { state: "visible" });
  await page.click("loc=css:[data-scene6-review-dialogue-next]");
}
async function scene7Signature() {
  return page.evaluate(() => ({
    intro: document.body.innerText.includes("原来，信件在图书馆！接下来要规划去图书馆的路线！"),
    filledRows: [...document.querySelectorAll("[data-scene7-row]")].filter(row => row.dataset.rowFilled === "true").length,
    judgments: [...document.querySelectorAll("[data-scene7-row] input:checked")].map(input => input.value),
    labels: [...document.querySelectorAll("[data-distance-edge]")].map(node => node.textContent),
    rulesOpen: Boolean(document.querySelector("[data-scene7-rules-panel]")),
  }));
}

// R1 固定对白开始，地点任务尚未出现，三人与地图在场。
await enterScene6();
const initial = await page.evaluate(() => ({
  phase: document.querySelector("[data-scene6-phase]").dataset.scene6Phase,
  line: document.querySelector("[data-scene6-dialogue]")?.dataset.scene6Dialogue,
  characters: [...document.querySelectorAll("[data-scene6-character]")].map(node => node.dataset.scene6Character),
  places: document.querySelectorAll("[data-scene6-place]").length,
  reasonExists: Boolean(document.querySelector("[data-scene6-reason]")),
  cluesOpen: Boolean(document.querySelector("[data-scene6-clues-panel]")),
  hintMentioned: document.body.innerText.includes("查看提示"),
}));
assert.equal(initial.phase, "dialogue");
assert.equal(initial.line, "captain_analyze");
assert.deepEqual(initial.characters, ["xiaoming", "captain", "xiaoli"]);
assert.equal(initial.places, 0);
assert.equal(initial.reasonExists, false);
assert.equal(initial.hintMentioned, false);
await pass("R1", initial);

// R2 三句原对白后六地点按原顺序出现；选择、改选、理由和地图/线索契约保留。
await enterReasoning();
const placeOrder = await page.evaluate(() => [...document.querySelectorAll("[data-scene6-place]")].map(node => node.dataset.scene6Place));
assert.deepEqual(placeOrder, ["teaching", "library", "cafeteria", "lab", "playground", "gym"]);
assert.equal(await page.evaluate(() => document.querySelectorAll("input[name='scene6-place']:checked").length), 0);
const clueHistory = await page.evaluate(() => ({
  ids: [...document.querySelectorAll("[data-scene6-history]")].map(node => node.dataset.scene6History),
  text: document.querySelector("[data-scene6-dialogue-review]")?.innerText,
  taskVisible: document.querySelector("[data-scene6-reasoning]")?.innerText.includes("你认为信件最可能在哪？并写出理由。"),
}));
assert.deepEqual(clueHistory.ids, ["xiaoli_clue1", "xiaoming_clue2"]);
assert.ok(clueHistory.text.includes("线索1说信件不在操场和体育馆。"));
assert.ok(clueHistory.text.includes("线索2说从食堂能直接到达。食堂连着教学楼、图书馆、操场。"));
assert.equal(clueHistory.taskVisible, true);
await page.click("loc=css:[data-scene6-place='cafeteria']");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene6-reason]")?.value), "");
await page.fill("loc=css:[data-scene6-reason]", "先怀疑食堂，再一起核对。");
await page.click("loc=css:[data-scene6-place='library']");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene6-reason]")?.value), "先怀疑食堂，再一起核对。");
await page.click("loc=css:[data-scene6-clue-trigger]");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene6-clues-panel] li").length), 3);
await page.click("loc=css:[data-scene6-clues-close]");
await page.click("loc=css:[data-scene6-rotate-left]");
await page.click("loc=css:[data-scene6-zoom-out]");
await page.click("loc=css:[data-scene6-reset-view]");
assert.equal(await page.evaluate(() => document.querySelector("input[name='scene6-place']:checked")?.value), "library");
await page.screenshot({ path: `${out}/scene6-narrative-reasoning.png` });
await pass("R2", { sixPlacesOrder: placeOrder, reselectKeepsReason: true, cluesAndCameraKeepAnswer: true, twoCluesRetainedWithTask: true });

// R3 六地点逐一实际提交，全部进入同一固定图书馆复盘与结果卡。
const handoffs = [];
for (const placeId of placeOrder) {
  await enterScene6();
  await completeScene6(page, placeId, `我选择${placeId}，先保留猜想。`, { goNext: false });
  const handoff = await page.evaluate(() => document.querySelector("[data-scene6-handoff]")?.innerText);
  assert.ok(handoff.includes("信件位置已锁定：图书馆"));
  handoffs.push(handoff);
}
assert.ok(handoffs.every(value => value === handoffs[0]));
await pass("R3", { allSixPlacesConverge: true, places: placeOrder });

// R4 提交后立即锁定：复盘和结果卡均无返回修改，也不能再编辑地点或理由。
await enterScene6();
await enterReasoning();
await page.click("loc=css:[data-scene6-place='playground']");
await page.fill("loc=css:[data-scene6-reason]", "提交后不再修改。");
await page.click("loc=css:[data-scene6-respond]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene6-phase]")?.dataset.scene6Phase), "review");
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene6-reasoning]") || document.querySelector("[data-scene6-return]"))), false);
for (let index = 0; index < 4; index += 1) await advanceReview();
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene6-return]") || document.body.innerText.includes("返回修改"))), false);
assert.ok(await page.evaluate(() => document.querySelector("[data-scene6-handoff]")?.innerText.includes("信件位置已锁定：图书馆")));
await pass("R4", { noReturnAfterSubmission: true, answerControlsRemoved: true });

// R5 不同地点之后，场景7固定引言和未作答路线表一致。
await enterScene6();
await completeScene6(page, "gym", "体育馆猜想。");
const signatureA = await scene7Signature();
await enterScene6();
await completeScene6(page, "library", "图书馆猜想。");
const signatureB = await scene7Signature();
assert.deepEqual(signatureA, signatureB);
assert.equal(signatureA.intro, true);
assert.equal(signatureA.filledRows, 0);
assert.deepEqual(signatureA.judgments, []);
assert.deepEqual(signatureA.labels, []);
await pass("R5", { fixedScene7RegardlessOfPlace: true, signature: signatureA });

// R6 存储失败留在结果卡；恢复后重试进场景7，全程无返回修改。
await enterScene6();
await completeScene6(page, "teaching", "存储失败时保留理由。", { goNext: false });
await page.evaluate(key => {
  window.__scene6OriginalSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (storageKey, value) {
    if (storageKey === key) throw new DOMException("QA denied", "QuotaExceededError");
    return window.__scene6OriginalSet.call(this, storageKey, value);
  };
}, KEY6);
await page.click("loc=css:[data-scene6-next]");
assert.equal(await page.evaluate(() => document.querySelector("[data-scene6-phase]")?.dataset.scene6Phase), "handoff");
assert.ok(await page.evaluate(() => document.querySelector("[data-scene6-notice]")?.textContent.includes("本机暂时无法保存")));
await page.evaluate(() => { Storage.prototype.setItem = window.__scene6OriginalSet; });
await page.click("loc=css:[data-scene6-next]");
await page.waitForSelector("loc=css:[data-scene7-table]", { state: "visible" });
await pass("R6", { storageFailureStaysAndRetries: true });

// R7 减少动态下固定复盘可直接完成。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterScene6();
await page.waitForSelector("loc=css:[data-scene6-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene6-dialogue] [class*='typeCaret']"))), false);
await completeScene6(page, null, null, { goNext: false });
assert.ok(await page.evaluate(() => document.querySelector("[data-scene6-handoff]")?.innerText.includes("图书馆")));
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("R7", { reducedMotionAndNoAnswerReachable: true });

// R8 三页本地键独立，理由明文不入存储，零正式请求。
const boundary = await page.evaluate(({ k4, k5, k6 }) => ({
  keys: Object.keys(localStorage).filter(key => [k4, k5, k6].includes(key)),
  record: JSON.parse(localStorage.getItem(k6)),
  network: performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")),
}), { k4: KEY4, k5: KEY5, k6: KEY6 });
assert.deepEqual(boundary.keys.sort(), [KEY4, KEY5, KEY6].sort());
assert.equal(Object.hasOwn(boundary.record, "reason"), false);
assert.deepEqual(boundary.network, []);
await pass("R8", boundary);
await fs.writeFile(`${out}/scene06-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene06-results.json` });
