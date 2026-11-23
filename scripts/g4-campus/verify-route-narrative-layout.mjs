const { openCampusFlow } = await import("./flow-fixture.mjs");
const {
  completeThroughScene6,
  enterScene7Tutorial,
  composeScene7Route,
} = await import("./opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-verify-route-narrative-layout");
const page = task.page("p1");
const out = `${process.cwd()}/test-screenshots/g4-campus/route-narrative`;
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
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
async function inspect(name) {
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForFunction(() => document.querySelector("[class*='mapWrap'] canvas") && !document.body.innerText.includes("正在搭建精细卡通校园"), undefined, { timeout: 30000 });
  await page.waitForTimeout(350);
  const report = await page.evaluate(() => {
    const frame = document.querySelector("[data-nav-mode]")?.getBoundingClientRect();
    const buttons = [...document.querySelectorAll("button")].filter(button => button.getBoundingClientRect().width > 0).map(button => {
      const rect = button.getBoundingClientRect();
      return { text: button.innerText || button.getAttribute("aria-label"), inside: !frame || (rect.left >= frame.left - 1 && rect.right <= frame.right + 1 && rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1) };
    });
    const text = [...document.querySelectorAll("[class*='taskText'], [class*='optionText'], [class*='reasonInput'], [class*='responseInput'], [class*='dialogueReview'], [class*='handoffCard'], [class*='tutorialCopy'], [class*='tutorialResetNote'], [class*='routeStatus']")].map(node => ({ text: node.textContent || node.value, font: parseFloat(getComputedStyle(node).fontSize), overflow: node.scrollWidth > node.clientWidth + 2 }));
    const panels = [...document.querySelectorAll("[data-scene7-view], [data-scene7-tutorial], [data-scene7-rules-panel], [data-scene7-help-panel], [data-scene8-response], [data-scene8-handoff], [data-scene9-phase], [data-scene10-phase]")].map(node => ({ verticalOverflow: node.scrollHeight > node.clientHeight + 2, horizontalOverflow: node.scrollWidth > node.clientWidth + 2, clientHeight: node.clientHeight, scrollHeight: node.scrollHeight }));
    return { viewport: { width: innerWidth, height: innerHeight }, documentWidth: document.documentElement.scrollWidth, buttons, text, panels };
  });
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.screenshot({ path: `${out}/1366-${name}.png` });
  assert.equal(report.documentWidth, 1366);
  assert.ok(report.buttons.every(button => button.inside), JSON.stringify(report.buttons));
  assert.ok(report.text.every(node => !node.overflow), JSON.stringify(report.text));
  assert.ok(report.panels.every(panel => !panel.verticalOverflow && !panel.horizontalOverflow), JSON.stringify(report.panels));
  return report;
}

await completeThroughScene6(page);
await enterScene7Tutorial(page);
const scene7TutorialStart = await inspect("scene7-tutorial-start");
await page.click("loc=css:[data-campus-node='teaching']");
await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='1']", { state: "visible" });
const scene7TutorialFirst = await inspect("scene7-tutorial-first-click");
await page.click("loc=css:[data-campus-node='library']");
await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='2']", { state: "visible" });
const scene7TutorialComplete = await inspect("scene7-tutorial-complete");
await page.click("loc=css:[data-scene7-tutorial-start]");
await page.waitForSelector("loc=css:[data-scene7-phase='judge']", { state: "visible" });
const scene7Judge = await inspect("scene7-judge");
await page.click("loc=css:[data-scene7-help-toggle]");
const scene7Help = await inspect("scene7-help");
await page.click("loc=css:[data-scene7-help-close]");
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
await page.waitForSelector("loc=css:[data-scene7-all-judged-cta]", { state: "visible" });
const scene7JudgeAllJudged = await inspect("scene7-judge-all-judged");
const allJudgedGeometry = await page.evaluate(() => {
  const column = document.querySelector("[data-scene7-view]");
  const button = document.querySelector("[data-scene7-all-judged-cta]");
  const rect = button.getBoundingClientRect();
  return {
    columnOverflow: column.scrollHeight > column.clientHeight + 2,
    columnScrollable: column.scrollHeight - column.clientHeight,
    buttonHeight: rect.height,
    buttonInside: rect.bottom <= column.getBoundingClientRect().bottom + 1,
    fontPx: parseFloat(getComputedStyle(button).fontSize),
  };
});
assert.equal(allJudgedGeometry.columnOverflow, false, JSON.stringify(allJudgedGeometry));
assert.equal(allJudgedGeometry.columnScrollable, 0, JSON.stringify(allJudgedGeometry));
assert.ok(allJudgedGeometry.buttonInside, JSON.stringify(allJudgedGeometry));
await page.click("loc=css:[data-scene7-all-judged-cta]");
await page.waitForSelector("loc=css:[data-scene7-choice-form]", { state: "visible" });
await page.click("loc=css:input[name='scene7-best-route'][value='route3']");
await page.fill("loc=css:[data-scene7-reason]", "对照距离、签到和打卡点，保留当前选择。");
const scene7Choice = await inspect("scene7-choice");
await page.click("loc=css:[data-scene7-rules-toggle]");
const scene7Rules = await inspect("scene7-choice-rules");
await page.click("loc=css:[data-scene7-rules-close]");
await page.click("loc=css:[data-scene7-submit]");
for (let index = 0; index < 2; index += 1) await advance("[data-scene7-review-dialogue-next]");
const scene7Handoff = await inspect("scene7-handoff");
await page.click("loc=css:[data-scene7-next]");

for (let index = 0; index < 2; index += 1) await advance("[data-scene8-dialogue-next]");
await page.fill("loc=css:[data-scene8-reason]", "两条路线各有特点，先按路线2准备，也为意外想好备选。");
const scene8Response = await inspect("scene8-response");
await page.click("loc=css:[data-scene8-respond]");
for (let index = 0; index < 3; index += 1) await advance("[data-scene8-review-dialogue-next]");
const scene8Handoff = await inspect("scene8-handoff");
await page.click("loc=css:[data-scene8-next]");

for (let index = 0; index < 2; index += 1) await advance("[data-scene9-dialogue-next]");
await page.click("loc=css:[data-scene9-option='option3']");
const scene9Choice = await inspect("scene9-choice");
await page.click("loc=css:[data-scene9-respond]");
const scene9Reaction = await inspect("scene9-reaction");
await page.click("loc=css:[data-scene9-reaction-next]");
const scene9Handoff = await inspect("scene9-handoff");
await page.click("loc=css:[data-scene9-next]");

for (let index = 0; index < 2; index += 1) await advance("[data-scene10-dialogue-next]");
await page.click("loc=css:[data-scene10-option='option4']");
const scene10Choice = await inspect("scene10-choice");
await page.click("loc=css:[data-scene10-respond]");
const scene10Reaction = await inspect("scene10-reaction");
await page.click("loc=css:[data-scene10-reaction-next]");
const scene10Handoff = await inspect("scene10-handoff");

const reports = { scene7TutorialStart, scene7TutorialFirst, scene7TutorialComplete, scene7Judge, scene7Help, scene7JudgeAllJudged, scene7Choice, scene7Rules, scene7Handoff, scene8Response, scene8Handoff, scene9Choice, scene9Reaction, scene9Handoff, scene10Choice, scene10Reaction, scene10Handoff, allJudgedGeometry };
await fs.writeFile(`${out}/route-layout-1366-results.json`, JSON.stringify({ result: "PASS", viewport: "1366x768", reports }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", views: Object.keys(reports).length, output: `${out}/route-layout-1366-results.json` });
