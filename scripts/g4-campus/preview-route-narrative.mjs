const { openCampusFlow } = await import("./flow-fixture.mjs");
const { completeThroughScene6, enterScene7Tutorial, composeScene7Route } = await import("./opening-helpers.mjs");
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-preview-route-narrative");
const page = task.page("p1");
const out = `${process.cwd()}/test-screenshots/g4-campus/route-narrative`;
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);

async function advance(selector) {
  await page.evaluate(target => {
    const button = document.querySelector(target);
    if (button?.dataset.complete !== "true") button?.click();
  }, selector);
  await page.waitForSelector(`loc=css:${selector}[data-complete='true']`, { state: "visible" });
  await page.click(`loc=css:${selector}`);
}
async function shot(name) {
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") && !document.body.innerText.includes("正在搭建精细卡通校园"), undefined, { timeout: 30000 });
  await page.waitForFunction(() => [...document.querySelectorAll("[class*='handoffCard'], [class*='reactionCard']")].every(node => getComputedStyle(node).opacity === "1"), undefined, { timeout: 5000 });
  await page.waitForTimeout(400);
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.screenshot({ path: `${out}/${name}.png` });
}

await completeThroughScene6(page);
await shot("01-scene7-dialogue");
await enterScene7Tutorial(page);
await shot("scene7-tutorial-01-start");
await page.click("loc=css:[data-campus-node='teaching']");
await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='1']", { state: "visible" });
await shot("scene7-tutorial-02-first-click");
await page.click("loc=css:[data-campus-node='library']");
await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='2']", { state: "visible" });
await shot("scene7-tutorial-03-complete");
await page.click("loc=css:[data-scene7-tutorial-start]");
await page.waitForSelector("loc=css:[data-scene7-phase='judge']", { state: "visible" });
await shot("02-scene7-judge");
for (const steps of [
  ["teaching", "library"],
  ["teaching", "cafeteria", "library"],
  ["teaching", "lab", "library"],
  ["teaching", "playground", "cafeteria", "library"],
  ["gym", "playground", "cafeteria", "library"],
]) await composeScene7Route(page, steps);
for (const route of ["route1", "route2", "route3", "route4", "route5"]) {
  await page.click(`loc=css:[data-scene7-row='${route}'] input[value='unfit']`);
}
await shot("03-scene7-all-judged");
await page.click("loc=css:[data-scene7-all-judged-cta]");
await page.click("loc=css:input[name='scene7-best-route'][value='route3']");
await page.fill("loc=css:[data-scene7-reason]", "对照距离、签到和打卡点，保留当前选择。");
await shot("04-scene7-choice");
await page.click("loc=css:[data-scene7-submit]");
await shot("05-scene7-review");
for (let index = 0; index < 2; index += 1) await advance("[data-scene7-review-dialogue-next]");
await shot("06-scene7-handoff");
await page.click("loc=css:[data-scene7-next]");

await shot("07-scene8-dialogue");
for (let index = 0; index < 2; index += 1) await advance("[data-scene8-dialogue-next]");
await page.fill("loc=css:[data-scene8-reason]", "两条路线各有特点，先按路线2准备，也为意外想好备选。");
await shot("08-scene8-response");
await page.click("loc=css:[data-scene8-respond]");
await shot("09-scene8-review");
for (let index = 0; index < 3; index += 1) await advance("[data-scene8-review-dialogue-next]");
await shot("10-scene8-handoff");
await page.click("loc=css:[data-scene8-next]");

await shot("11-scene9-dialogue");
for (let index = 0; index < 2; index += 1) await advance("[data-scene9-dialogue-next]");
await page.click("loc=css:[data-scene9-option='option3']");
await shot("12-scene9-choice");
await page.click("loc=css:[data-scene9-respond]");
await shot("13-scene9-reaction");
await page.click("loc=css:[data-scene9-reaction-next]");
await shot("14-scene9-handoff");
await page.click("loc=css:[data-scene9-next]");

await shot("15-scene10-dialogue");
for (let index = 0; index < 2; index += 1) await advance("[data-scene10-dialogue-next]");
await page.click("loc=css:[data-scene10-option='option4']");
await shot("16-scene10-choice");
await page.click("loc=css:[data-scene10-respond]");
await shot("17-scene10-reaction");
await page.click("loc=css:[data-scene10-reaction-next]");
await shot("18-scene10-handoff");
await page.click("loc=css:[data-scene10-next]");
await page.waitForSelector("loc=css:[data-scene11-phase='dialogue']", { state: "visible" });
await shot("19-scene11-fixed-start");
console.log({ taskSpaceId: task.spaceId, result: "CAPTURED", screenshots: 22, out });
