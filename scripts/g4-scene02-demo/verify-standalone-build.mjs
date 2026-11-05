const { completeThroughScene2, completeScene3, completeScene4, completeScene5, completeScene6, startScene7Judge, composeScene7Route, completeScene8, completeScene9, completeScene10, completeScene11, completeScene12 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const out = "D:/myproject/cp/test-screenshots/g4-scene02-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };

// 独立部署形态：纯静态产物，无 Vite dev、无代理、无后端。
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4189/g4-scene02-demo.html");
await page.waitForFunction(() => [...document.images].every(image => image.complete), undefined, { timeout: 30000 });
await page.waitForSelector("loc=role:button[name='开始故事']", { state: "visible", timeout: 30000 });
assert.equal(await page.evaluate(() => document.body.innerText.includes("寻找时光里的信件")), true);
await pass("B1", { staticCover: true });

// 全流程：封面→序幕→场景1叙事与任务→场景2→…→尾声。
await completeThroughScene2(page);await pass("B2", { scene2SubmitWithoutBackend: true });

// 场景3：两句整理对白 → 八卡真实分类 → 完成整理 → 场景4固定对白。
await completeScene3(page);
await pass("B3", { scene3SortingAndScene4Dialogue: true });

// 场景4/5/6：选择分歧 → 看地图回应 → 地点推理与共同复盘 → 场景7。
await completeScene4(page, "trust_my_own");
await completeScene5(page, "静态部署冒烟：先核对道路与线索。");
await completeScene6(page, "playground", "静态部署冒烟：保留猜想再复盘。");
await page.waitForTimeout(1200);
await pass("B4", { scene4To6AnyAnswerFixedHandoff: true });

// 场景7：固定对白 → 两次真实点击完成不计分教学 → 五条路线 → 重选保留表格 → 全部判断 → 选择 → 固定复盘。
const advance = async selector => {
  await page.evaluate(target => {
    const button = document.querySelector(target);
    if (button?.dataset.complete !== "true") button?.click();
  }, selector);
  await page.waitForSelector(`loc=css:${selector}[data-complete='true']`, { state: "visible" });
  await page.click(`loc=css:${selector}`);
};
await startScene7Judge(page, { tutorial: "complete" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length), 0);
await composeScene7Route(page, ["teaching", "library"]);
await composeScene7Route(page, ["teaching", "cafeteria", "library"]);
await composeScene7Route(page, ["teaching", "lab", "library"]);
await composeScene7Route(page, ["teaching", "playground", "cafeteria", "library"]);
await composeScene7Route(page, ["gym", "playground", "cafeteria", "library"]);
const composedAll = await page.evaluate(() => [...document.querySelectorAll("[data-scene7-row]")].filter(row => row.dataset.rowFilled === "true").length);
assert.equal(composedAll, 5);
await page.click("loc=css:[data-scene7-row='route1'] input[value='fit']");
await page.click("loc=css:[data-scene7-reset]");
await page.waitForFunction(() => document.querySelectorAll("[data-distance-edge]").length === 0, undefined, { timeout: 5000 });
const afterReset = await page.evaluate(() => ({
  rows: [...document.querySelectorAll("[data-scene7-row]")].filter(row => row.dataset.rowFilled === "true").length,
  labels: document.querySelectorAll("[data-distance-edge]").length,
}));
assert.equal(afterReset.rows, 5);
assert.equal(afterReset.labels, 0);
await pass("B5", { scene7TutorialDoesNotFill: true, scene7ComposeJudgeReset: afterReset });

for (const route of ["route2", "route3", "route4", "route5"]) {
  await page.click(`loc=css:[data-scene7-row='${route}'] input[value='unfit']`);
}
await page.click("loc=css:[data-scene7-all-judged-cta]");
await page.waitForSelector("loc=css:[data-scene7-choice-form]", { state: "visible", timeout: 15000 });
await page.click("loc=css:input[name='scene7-best-route'][value='route2']");
await page.fill("loc=css:[data-scene7-reason]", "独立构建：对照路线数据后保留选择。");
await page.click("loc=css:[data-scene7-submit]");
for (let index = 0; index < 2; index += 1) await advance("[data-scene7-review-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene7-handoff]", { state: "visible" });
await page.click("loc=css:[data-scene7-next]");
await page.waitForSelector("loc=css:[data-scene8-phase='dialogue']", { state: "visible" });
await completeScene8(page, "独立构建：先按路线2准备，也想好备选。");
await completeScene9(page, "option1");
await completeScene10(page, "option2");
// 场景11非默认多选与场景12部分分工均真实穿过新叙事链路。
await completeScene11(page, ["option2", "option4"]);
assert.equal(await page.evaluate(() => document.body.innerText.includes("出发前，分好工")), true);
await completeScene12(page, [["task_a", "xiaoming"]]);
// 尾声：固定抵达对白 → 打开 → 视频/跳过 → 阅读 → 伙伴收束 → 完成卡。
await page.waitForSelector("loc=css:[data-scene14-phase='discovery']", { state: "visible", timeout: 30000 });
for (let index = 0; index < 2; index += 1) await advance("[data-scene14-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene14-open]", { state: "visible", timeout: 15000 });
await page.click("loc=css:[data-scene14-open]");
await page.waitForTimeout(2500);
const inReading = await page.evaluate(() => !!document.querySelector("[data-scene14-letter]"));
if (!inReading) {
  const skip = await page.evaluate(() => !!document.querySelector("[data-scene14-skip]"));
  if (skip) await page.click("loc=css:[data-scene14-skip]");
}
await page.waitForSelector("loc=css:[data-scene14-letter]", { state: "visible", timeout: 20000 });
assert.equal(await page.evaluate(() => document.body.innerText.includes("一封来自第一届毕业生的信")), true);
await page.screenshot({ path: `${out}/standalone-ending-reading.png` });
await page.click("loc=css:[data-scene14-read]");
for (let index = 0; index < 2; index += 1) await advance("[data-scene14-closing-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene14-done]", { state: "visible", timeout: 15000 });
assert.equal(await page.evaluate(() => document.body.innerText.includes("寻信之旅完成")), true);
assert.equal(await page.evaluate(() => document.body.innerText.includes("任务分配完成")), false);
await page.screenshot({ path: `${out}/standalone-done.png` });
await page.click("loc=css:[data-scene14-restart]");
// 重新体验回到场景1的会合对白起点。
await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible", timeout: 30000 });
assert.equal(await page.evaluate(() => document.body.innerText.includes("校门口，三人会合")), true);
await pass("B6", { scene7ToScene12ToEndingFullLoop: true });

// 边界：无登录跳转、无正式请求、仅本地观测键
const network = await page.evaluate(() => performance.getEntriesByType("resource").map(e => new URL(e.name, location.href).pathname).filter(p => p.startsWith("/api/") || p.startsWith("/stu/")));
assert.deepEqual(network, []);
assert.equal(await page.evaluate(() => document.body.innerText.includes("登录")), false);
const keys = await page.evaluate(() => Object.keys(localStorage));
assert.ok(keys.every(key => key.startsWith("g4-")));
await pass("B7", { noBackendCalls: network, noLoginGate: true, localKeysOnly: keys });

await fs.writeFile(`${out}/standalone-smoke-results.json`, JSON.stringify(results, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/standalone-smoke-results.json` });