const { advanceControlledLine, completeThroughScene10 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const out = "D:/myproject/cp/test-screenshots/g4-final-narrative";
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function shot(name) {
  await page.waitForFunction(() => {
    if (!document.querySelector("[data-scene11-phase]")) return true;
    return document.querySelector("[class*='mapWrap'] canvas") && !document.body.innerText.includes("正在搭建精细卡通校园");
  }, undefined, { timeout: 30000 });
  await page.waitForTimeout(400);
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.screenshot({ path: `${out}/${name}.png` });
}

await completeThroughScene10(page);
await shot("01-scene11-dialogue");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene11-dialogue-next]");
await page.click("loc=css:[data-scene11-option='option1']");
await page.click("loc=css:[data-scene11-option='option3']");
await shot("02-scene11-audit");
await page.click("loc=css:[data-scene11-rules-toggle]");
await shot("03-scene11-rules");
await page.click("loc=css:[data-scene11-rules-close]");
await page.click("loc=css:[data-scene11-submit]");
await shot("04-scene11-reaction");
await page.click("loc=css:[data-scene11-reaction-next]");
await shot("05-scene11-review");
for (let index = 0; index < 3; index += 1) await advanceControlledLine(page, "[data-scene11-review-dialogue-next]");
await shot("06-scene11-handoff");
await page.click("loc=css:[data-scene11-next]");

await shot("07-scene12-dialogue");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene12-dialogue-next]");
await shot("08-scene12-assignment-empty");
for (const [taskId, memberId] of [["task_a", "xiaoming"], ["task_b", "xiaoli"], ["task_c", "captain"]]) {
  await page.click(`loc=css:[data-scene12-task='${taskId}'] button`);
  await page.click(`loc=css:[data-scene12-member='${memberId}']`);
}
await page.waitForFunction(() => document.querySelector("[data-scene12-progress]")?.textContent === "已分配 3/3 项任务");
await shot("09-scene12-assignment-full");
await page.click("loc=css:[data-scene12-submit]");
await shot("10-scene12-reaction");
await page.click("loc=css:[data-scene12-reaction-next]");
await shot("11-scene12-handoff");
await page.click("loc=css:[data-scene12-next]");

await shot("12-scene14-discovery");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-dialogue-next]");
await page.click("loc=css:[data-scene14-open]");
await page.waitForSelector("loc=css:[data-scene14-video]", { state: "attached" });
await page.waitForFunction(() => {
  const video = document.querySelector("[data-scene14-video]");
  return video && !video.paused && video.readyState >= 2;
}, undefined, { timeout: 15000 });
await shot("13-scene14-playing");
await page.click("loc=css:[data-scene14-skip]");
await page.waitForSelector("loc=css:[data-scene14-phase='reading']", { state: "visible" });
await shot("14-scene14-reading");
await page.click("loc=css:[data-scene14-read]");
await shot("15-scene14-closing");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-closing-dialogue-next]");
await shot("16-scene14-done");
await page.click("loc=css:[data-scene14-restart]");
await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible" });
await shot("17-restart-scene1");
console.log({ taskSpaceId: task.spaceId, result: "CAPTURED", screenshots: 17, out });
