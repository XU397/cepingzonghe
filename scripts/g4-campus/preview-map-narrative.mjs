const { openCampusFlow } = await import("./flow-fixture.mjs");
const { completeThroughScene3 } = await import("./opening-helpers.mjs");
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-preview-map-narrative");
const page = task.page("p1");
const out = `${process.cwd()}/test-screenshots/g4-campus/map-narrative`;
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);
await completeThroughScene3(page);

async function finish(selector) {
  await page.evaluate(target => {
    const button = document.querySelector(target);
    if (button?.dataset.complete !== "true") button?.click();
  }, selector);
  await page.waitForSelector(`loc=css:${selector}[data-complete='true']`, { state: "visible" });
}
async function advance(selector) {
  await finish(selector);
  await page.click(`loc=css:${selector}`);
}
async function shot(name) {
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${out}/${name}.png` });
}

await finish("[data-scene4-dialogue-next]");
await shot("01-scene4-dialogue");
for (let i = 0; i < 3; i += 1) await advance("[data-scene4-dialogue-next]");
await page.click("loc=css:[data-scene4-option='trust_my_own']");
await shot("02-scene4-choice");
await page.click("loc=css:[data-scene4-respond]");
await shot("03-scene4-reaction");
await page.click("loc=css:[data-scene4-reaction-next]");
await shot("04-scene4-handoff");
await page.click("loc=css:[data-scene4-next]");
await page.waitForSelector("loc=css:[data-scene5-phase='dialogue']", { state: "visible" });

await finish("[data-scene5-dialogue-next]");
await shot("05-scene5-dialogue");
for (let i = 0; i < 2; i += 1) await advance("[data-scene5-dialogue-next]");
await page.fill("loc=css:[data-scene5-reason]", "这条直路通向教学楼，但线索已经排除上课的地方。");
await shot("06-scene5-response");
await page.click("loc=css:[data-scene5-respond]");
await finish("[data-scene5-review-dialogue-next]");
await shot("07-scene5-review");
for (let i = 0; i < 3; i += 1) await advance("[data-scene5-review-dialogue-next]");
await shot("08-scene5-handoff");
await page.click("loc=css:[data-scene5-next]");
await page.waitForSelector("loc=css:[data-scene6-phase='dialogue']", { state: "visible" });

await finish("[data-scene6-dialogue-next]");
await shot("09-scene6-dialogue");
for (let i = 0; i < 3; i += 1) await advance("[data-scene6-dialogue-next]");
await page.click("loc=css:[data-scene6-place='playground']");
await page.fill("loc=css:[data-scene6-reason]", "我先猜想操场，接下来一起核对线索。");
await shot("10-scene6-reasoning");
await page.click("loc=css:[data-scene6-respond]");
for (let i = 0; i < 3; i += 1) await advance("[data-scene6-review-dialogue-next]");
await finish("[data-scene6-review-dialogue-next]");
await shot("11-scene6-review");
await page.click("loc=css:[data-scene6-review-dialogue-next]");
await shot("12-scene6-handoff");
console.log({ taskSpaceId: task.spaceId, result: "CAPTURED", out });
