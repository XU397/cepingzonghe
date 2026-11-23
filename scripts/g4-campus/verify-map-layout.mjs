const { openCampusFlow } = await import("./flow-fixture.mjs");
const { completeThroughScene3 } = await import("./opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-verify-map-layout");
const page = task.page("p1");
const out = `${process.cwd()}/test-screenshots/g4-campus/map-narrative`;
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);
await completeThroughScene3(page);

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
  await page.waitForFunction(() => [...document.querySelectorAll("[class*='handoffCard'], [class*='reactionCard']")].every(node => getComputedStyle(node).opacity === "1"), undefined, { timeout: 5000 });
  await page.waitForTimeout(300);
  const report = await page.evaluate(() => {
    const frame = document.querySelector("[data-nav-mode]")?.getBoundingClientRect();
    const buttons = [...document.querySelectorAll("button")].filter(button => button.getBoundingClientRect().width > 0).map(button => {
      const rect = button.getBoundingClientRect();
      return { text: button.innerText || button.getAttribute("aria-label"), inside: !frame || (rect.left >= frame.left - 1 && rect.right <= frame.right + 1 && rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1) };
    });
    const text = [...document.querySelectorAll("[class*='taskText'], [class*='optionText'], [class*='placeName'], [class*='reasonInput'], [class*='dialogueReview']")].map(node => ({ text: node.textContent || node.value, font: parseFloat(getComputedStyle(node).fontSize), overflow: node.scrollWidth > node.clientWidth + 2 }));
    const panels = [...document.querySelectorAll("[data-scene4-choice], [data-scene5-response], [data-scene6-reasoning], [data-scene6-handoff]")].map(node => ({ verticalOverflow: node.scrollHeight > node.clientHeight + 2, horizontalOverflow: node.scrollWidth > node.clientWidth + 2, clientHeight: node.clientHeight, scrollHeight: node.scrollHeight }));
    return { viewport: { width: innerWidth, height: innerHeight }, documentWidth: document.documentElement.scrollWidth, buttons, text, panels };
  });
  await page.screenshot({ path: `${out}/1366-${name}.png` });
  assert.equal(report.documentWidth, 1366);
  assert.ok(report.buttons.every(button => button.inside), JSON.stringify(report.buttons));
  assert.ok(report.text.every(node => !node.overflow), JSON.stringify(report.text));
  assert.ok(report.panels.every(panel => !panel.verticalOverflow && !panel.horizontalOverflow), JSON.stringify(report.panels));
  return report;
}

for (let i = 0; i < 3; i += 1) await advance("[data-scene4-dialogue-next]");
await page.click("loc=css:[data-scene4-option='follow_xiaoli']");
const scene4 = await inspect("scene4-choice");
await page.click("loc=css:[data-scene4-respond]");
await page.click("loc=css:[data-scene4-reaction-next]");
await page.click("loc=css:[data-scene4-next]");
await page.waitForSelector("loc=css:[data-scene5-phase='dialogue']", { state: "visible" });
for (let i = 0; i < 2; i += 1) await advance("[data-scene5-dialogue-next]");
await page.fill("loc=css:[data-scene5-reason]", "这条直路通向教学楼，但线索已经排除上课的地方。");
await page.waitForSelector("loc=css:[data-scene5-hint-trigger]", { state: "visible", timeout: 15000 });
const scene5 = await inspect("scene5-response-hint");
await page.click("loc=css:[data-scene5-hint-trigger]");
await inspect("scene5-hint-open");
await page.click("loc=css:[data-scene5-hint-close]");
await page.click("loc=css:[data-scene5-respond]");
for (let i = 0; i < 3; i += 1) await advance("[data-scene5-review-dialogue-next]");
await page.click("loc=css:[data-scene5-next]");
await page.waitForSelector("loc=css:[data-scene6-phase='dialogue']", { state: "visible" });
for (let i = 0; i < 3; i += 1) await advance("[data-scene6-dialogue-next]");
await page.click("loc=css:[data-scene6-place='library']");
await page.fill("loc=css:[data-scene6-reason]", "排除其他地点后，图书馆符合全部线索。");
const scene6 = await inspect("scene6-reasoning");
await page.click("loc=css:[data-scene6-respond]");
for (let i = 0; i < 4; i += 1) await advance("[data-scene6-review-dialogue-next]");
const handoff = await inspect("scene6-handoff");
const result = { result: "PASS", viewport: "1366x768", scene4, scene5, scene6, handoff };
await fs.writeFile(`${out}/layout-1366-results.json`, JSON.stringify(result, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", minFont: Math.min(...[...scene4.text, ...scene5.text, ...scene6.text].map(node => node.font)), out });
