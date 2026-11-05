const { advanceControlledLine, completeThroughScene10 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const out = "D:/myproject/cp/test-screenshots/g4-final-narrative";
await fs.mkdir(out, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function inspect(name) {
  await page.waitForFunction(() => {
    if (!document.querySelector("[data-scene11-phase]")) return true;
    return document.querySelector("[class*='mapWrap'] canvas") && !document.body.innerText.includes("正在搭建精细卡通校园");
  }, undefined, { timeout: 30000 });
  await page.waitForTimeout(300);
  const report = await page.evaluate(() => {
    const frame = document.querySelector("[data-nav-mode]")?.getBoundingClientRect();
    const buttons = [...document.querySelectorAll("button")].filter(button => button.getBoundingClientRect().width > 0).map(button => {
      const rect = button.getBoundingClientRect();
      return { text: button.innerText || button.getAttribute("aria-label"), inside: !frame || (rect.left >= frame.left - 1 && rect.right <= frame.right + 1 && rect.top >= frame.top - 1 && rect.bottom <= frame.bottom + 1) };
    });
    const texts = [...document.querySelectorAll("[class*='taskText'], [class*='optionText'], [class*='dialogueReview'], [class*='handoffCard'], [class*='story'], [class*='letterParagraph'], [class*='partnerCard'], [class*='assignmentReview']")].map(node => ({ text: node.textContent, font: parseFloat(getComputedStyle(node).fontSize), overflow: node.scrollWidth > node.clientWidth + 2 }));
    const panels = [...document.querySelectorAll("[data-scene11-phase], [data-scene12-phase], [data-scene14-phase]")].map(node => ({ phase: node.dataset.scene11Phase || node.dataset.scene12Phase || node.dataset.scene14Phase, verticalOverflow: node.scrollHeight > node.clientHeight + 2, horizontalOverflow: node.scrollWidth > node.clientWidth + 2, clientHeight: node.clientHeight, scrollHeight: node.scrollHeight, clientWidth: node.clientWidth, scrollWidth: node.scrollWidth }));
    const optionList = document.querySelector("[data-scene11-options]");
    const assignmentOffset = [...document.querySelectorAll("[data-scene12-line-cancel]")].map(cancel => {
      const taskId = cancel.dataset.scene12LineCancel;
      const task = document.querySelector(`[data-scene12-task='${taskId}']`);
      const memberId = task?.dataset.scene12Assigned;
      const dot = document.querySelector(`[data-scene12-member-dot='${memberId}']`);
      if (!dot) return null;
      const a = cancel.getBoundingClientRect();
      const b = dot.getBoundingClientRect();
      return Math.hypot(a.left + a.width / 2 - (b.left + b.width / 2), a.top + a.height / 2 - (b.top + b.height / 2));
    }).filter(value => value !== null);
    return { documentWidth: document.documentElement.scrollWidth, buttons, texts, panels, optionListNoScroll: optionList ? optionList.scrollHeight <= optionList.clientHeight + 2 : true, assignmentOffset };
  });
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.screenshot({ path: `${out}/1366-${name}.png` });
  assert.equal(report.documentWidth, 1366, name);
  assert.ok(report.buttons.every(button => button.inside), `${name}: ${JSON.stringify(report.buttons)}`);
  assert.ok(report.texts.every(node => !node.overflow), `${name}: ${JSON.stringify(report.texts)}`);
  assert.ok(report.panels.every(panel => !panel.verticalOverflow && !panel.horizontalOverflow), `${name}: ${JSON.stringify(report.panels)}`);
  assert.equal(report.optionListNoScroll, true, name);
  assert.ok(report.assignmentOffset.every(offset => offset < 3), `${name}: ${JSON.stringify(report.assignmentOffset)}`);
  return report;
}

await completeThroughScene10(page);
const reports = {};
reports.scene11Dialogue = await inspect("scene11-dialogue");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene11-dialogue-next]");
await page.click("loc=css:[data-scene11-option='option1']");
await page.click("loc=css:[data-scene11-option='option3']");
reports.scene11Audit = await inspect("scene11-audit");
await page.click("loc=css:[data-scene11-rules-toggle]");
reports.scene11Rules = await inspect("scene11-rules");
await page.click("loc=css:[data-scene11-rules-close]");
await page.click("loc=css:[data-scene11-submit]");
reports.scene11Reaction = await inspect("scene11-reaction");
await page.click("loc=css:[data-scene11-reaction-next]");
reports.scene11Review = await inspect("scene11-review");
for (let index = 0; index < 3; index += 1) await advanceControlledLine(page, "[data-scene11-review-dialogue-next]");
reports.scene11Handoff = await inspect("scene11-handoff");
await page.click("loc=css:[data-scene11-next]");

reports.scene12Dialogue = await inspect("scene12-dialogue");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene12-dialogue-next]");
for (const [taskId, memberId] of [["task_a", "xiaoming"], ["task_b", "xiaoli"], ["task_c", "captain"]]) {
  await page.click(`loc=css:[data-scene12-task='${taskId}'] button`);
  await page.click(`loc=css:[data-scene12-member='${memberId}']`);
}
reports.scene12Assignment = await inspect("scene12-assignment");
await page.click("loc=css:[data-scene12-submit]");
reports.scene12Reaction = await inspect("scene12-reaction");
await page.click("loc=css:[data-scene12-reaction-next]");
reports.scene12Handoff = await inspect("scene12-handoff");
await page.click("loc=css:[data-scene12-next]");

reports.scene14Discovery = await inspect("scene14-discovery");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-dialogue-next]");
await page.click("loc=css:[data-scene14-open]");
await page.waitForSelector("loc=css:[data-scene14-video]", { state: "attached" });
reports.scene14Playing = await inspect("scene14-playing");
await page.click("loc=css:[data-scene14-skip]");
await page.waitForSelector("loc=css:[data-scene14-phase='reading']", { state: "visible" });
reports.scene14Reading = await inspect("scene14-reading");
await page.click("loc=css:[data-scene14-read]");
reports.scene14Closing = await inspect("scene14-closing");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-closing-dialogue-next]");
reports.scene14Done = await inspect("scene14-done");

await fs.writeFile(`${out}/final-layout-1366-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", viewport: "1366x768", views: Object.keys(reports).length, reports }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", views: Object.keys(reports).length, output: `${out}/final-layout-1366-results.json` });
