const { openCampusFlow, submissions } = await import("./flow-fixture.mjs");
const { completeOpening } = await import("./opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-verify-rapid");
const page = task.page("p1");
const output = `${process.cwd()}/test-screenshots/g4-campus/scene02/rapid-results.json`;
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await completeOpening(page);

// 同位置快速点击：第一句已进入下一句时，第二次只应显示完整，不能连跳进资料区。
await page.evaluate(() => {
  const button = document.querySelector("[data-scene2-dialogue-next]");
  if (button?.dataset.complete !== "true") button?.click();
});
await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible" });
const point = await page.evaluate(() => {
  const rect = document.querySelector("[data-scene2-dialogue-next]").getBoundingClientRect();
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
});
await page.mouse.click(point.x, point.y);
await page.mouse.click(point.x, point.y);
const afterDouble = await page.evaluate(() => ({
  view: document.querySelector("[data-view]").dataset.view,
  progress: document.querySelector("[class*='narrativeProgress']")?.textContent,
}));
assert.equal(afterDouble.view, "dialogue");
assert.ok(afterDouble.progress.includes("02"));

// 翻卡按钮消失后，同位置第二次点击不会误触其他操作。
await page.click("loc=css:[data-scene2-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene2-material-open='xiaoming_materials']", { state: "visible" });
const materialPoint = await page.evaluate(() => {
  const rect = document.querySelector("[data-scene2-material-open='xiaoming_materials']").getBoundingClientRect();
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
});
await page.mouse.click(materialPoint.x, materialPoint.y);
await page.mouse.click(materialPoint.x, materialPoint.y);
assert.equal(await page.evaluate(() => document.querySelectorAll("[data-scene2-material][data-opened='true']").length), 1);

await page.click("loc=css:[data-scene2-material-open='xiaoli_materials']");
await page.click("loc=css:[data-scene2-open-response]");
await page.click("text=信息有点乱，咱们先把信息分分类。");
await page.click("text=你们看完告诉我信在哪，我跟着走就行。");
await page.click("loc=css:[data-scene2-respond]");
await page.waitForSelector("loc=css:[data-scene2-reaction]", { state: "visible" });
const finalState = await page.evaluate(() => ({
  reactionVisible: document.querySelector("[data-scene2-reaction]") !== null,
  scene3Absent: document.querySelector("[data-scene3-phase]") === null,
}));
assert.equal(finalState.reactionVisible, true);
assert.equal(finalState.scene3Absent, true);
await page.click("loc=css:[data-scene2-reaction-next]");
await page.click("loc=css:[data-scene2-next]");
await page.waitForSelector("loc=css:[data-scene3-phase='briefing']", { state: "visible" });
assert.ok(JSON.stringify((await submissions(page)).at(-1).mark).includes("follow_teammates"));
await fs.mkdir(new URL(".", (await import("node:url")).pathToFileURL(output)), { recursive: true });
const result = { id: "T08", result: "PASS", afterDouble, afterMaterialDouble: "oneOpened", rapidChangeAndConfirm: finalState };
await fs.writeFile(output, JSON.stringify(result, null, 2));
console.log({ taskSpaceId: task.spaceId, ...result, output });
