const { completeOpening } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-scene02-auto-reveal-20261103");
const page = task.page("p1");
const outputRoot = "D:/myproject/cp/test-screenshots/g4-scene02-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function finishLine() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene2-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible" });
}

// A1 场景2实际显示后才开始首句逐字播放，不在场景1后台提前完成。
await completeOpening(page, "study_map_first");
await page.evaluate(() => {
  window.__openingLengths = [];
  const read = () => {
    const text = document.querySelector("[data-scene2-dialogue] [class*='narrativeText'] span[aria-hidden='true']")?.textContent;
    if (text !== undefined && window.__openingLengths.at(-1) !== text.length) window.__openingLengths.push(text.length);
  };
  new MutationObserver(read).observe(document.getElementById("root"), { subtree: true, childList: true, characterData: true });
  read();
});
await page.waitForFunction(() => window.__openingLengths.some(length => length > 0), undefined, { timeout: 10000 });
const lengths = await page.evaluate(() => window.__openingLengths);
assert.ok(lengths.some(length => length > 0));
assert.equal(await page.evaluate(() => document.querySelector("[data-view]")?.dataset.view), "dialogue");
await pass("A1", { startsWhenVisible: true, observedLengths: lengths });

// A2 显示完整只完成当前句，不自动跳下一句；继续后切换说话人和资料预览高亮。
await finishLine();
const auxiliary = await task.newPage();
await auxiliary.goto("about:blank");
await auxiliary.close();
await page.cdp("Page.bringToFront");
await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelector("[data-scene2-dialogue]")?.innerText.includes("地图先放在你这儿")), true);
assert.equal(await page.evaluate(() => document.querySelector("[data-scene2-dialogue-next]")?.dataset.complete), "true");
await page.click("loc=css:[data-scene2-dialogue-next]");
await finishLine();
assert.equal(await page.evaluate(() => document.querySelector("[data-scene2-dialogue]")?.innerText.includes("每张卡有4条信息")), true);
assert.equal(await page.evaluate(() => document.querySelector("article[aria-label='小丽的资料卡，4条信息']")?.className.includes("previewActive")), true);
assert.equal(await page.evaluate(() => document.querySelector("[data-scene2-dialogue]")?.innerText.includes("地图先放在你这儿")), false);
await pass("A2", { finishDoesNotAdvance: true, completedLineSurvivesTabReturn: true, speakerAndPreviewSwitch: true });

// A3 第二句由用户继续后才进入资料区。
await page.click("loc=css:[data-scene2-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene2-materials]", { state: "visible" });
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material-open]").length), 2);
await pass("A3", { materialsRequireSecondLineContinue: true });

// A4 翻卡立即完整显示四条，不再经过八次定时揭示。
await page.click("loc=css:[data-scene2-material-open='xiaoming_materials']");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material='xiaoming_materials'] li").length), 4);
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene2-open-response]"))), false);
await page.click("loc=css:[data-scene2-material-open='xiaoli_materials']");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material] li").length), 8);
await page.waitForSelector("loc=css:[data-scene2-open-response]", { state: "visible" });
await page.screenshot({ path: `${outputRoot}/auto-04-materials-opened.png` });
await pass("A4", { instantFourPerCard: true, noEightStepTimer: true });

// A5 返回资料不重置已读状态，也不重新播放对白。
await page.click("loc=css:[data-scene2-open-response]");
await page.click("loc=role:button[name='返回资料卡']");
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material][data-opened='true']").length), 2);
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material] li").length), 8);
assert.equal(await page.evaluate(() => document.querySelector("[data-view]")?.dataset.view), "materials");
await pass("A5", { openedStateKept: true, noDialogueReplay: true });

// A6 reduced-motion 下每句直接完整，无需等待逐字计时器。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");
await completeOpening(page, "ask_and_pool_materials");
await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => document.querySelector("[data-scene2-dialogue]")?.innerText.includes("两张卡都打开了")), true);
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene2-dialogue] [class*='typeCaret']"))), false);
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("A6", { reducedMotionInstant: true });

const network = await page.evaluate(() => performance.getEntriesByType("resource").map(e => new URL(e.name).pathname).filter(p => p.startsWith("/api/") || p.startsWith("/stu/")));
assert.deepEqual(network, []);
await fs.writeFile(`${outputRoot}/auto-playback-results.json`, JSON.stringify({ result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${outputRoot}/auto-playback-results.json` });
