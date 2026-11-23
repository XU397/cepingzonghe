const { openCampusFlow } = await import("./flow-fixture.mjs");
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import {
  advanceControlledLine,
  completeThroughScene3,
  startScene7Judge,
  composeScene7Route,
  completeScene8,
  completeScene9,
  completeScene10,
} from "./opening-helpers.mjs";

const out = `${process.cwd()}/test-screenshots/g4-campus/material-entry-hints`;
await mkdir(out, { recursive: true });
const task = await taskSpace("cp-campus-verify-material-entry-hints");
const page = task.page("p1");
const results = [];

async function viewport(width, height) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await page.waitForTimeout(350);
}

async function readHint(selector) {
  return page.evaluate(target => {
    const node = document.querySelector(target);
    if (!node) return { present: false };
    const style = getComputedStyle(node);
    const after = getComputedStyle(node, "::after");
    const rect = node.getBoundingClientRect();
    return {
      present: true,
      expanded: node.getAttribute("aria-expanded"),
      hintText: after.content,
      animationName: style.animationName,
      outlineStyle: style.outlineStyle,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
      rect: { top: rect.top, right: rect.right, bottom: rect.bottom, left: rect.left, width: rect.width, height: rect.height },
    };
  }, selector);
}

async function checkHint(scene, selector, panelSelector, closeSelector, shotName) {
  await page.waitForSelector(`loc=css:${selector}`, { state: "visible", timeout: 15000 });
  const closed = await readHint(selector);
  assert.equal(closed.present, true);
  assert.equal(closed.expanded, "false");
  assert.match(closed.hintText, /点击查看/);
  assert.match(closed.animationName, /material-entry-hint-outline/);
  assert.equal(closed.horizontalOverflow, false);
  if (shotName) await page.screenshot({ path: `${out}/${shotName}.png` });
  await page.click(`loc=css:${selector}`);
  await page.waitForSelector(`loc=css:${panelSelector}`, { state: "visible", timeout: 10000 });
  const opened = await readHint(selector);
  assert.equal(opened.expanded, "true");
  assert.equal(opened.hintText, "none");
  assert.equal(opened.animationName, "none");
  await page.click(`loc=css:${closeSelector}`);
  await page.waitForFunction(target => !document.querySelector(target), panelSelector, { timeout: 10000 });
  const closedAgain = await readHint(selector);
  assert.match(closedAgain.hintText, /点击查看/);
  results.push({ scene, selector, closed, opened, closedAgain, pass: true });
}

async function checkClueClearance(scene, selector) {
  const geometry = await page.evaluate(target => {
    const button = document.querySelector(target);
    const stage = button.closest("[class*='stage']");
    const theme = stage?.querySelector("[class*='themeBar']");
    const rect = button.getBoundingClientRect();
    const themeRect = theme?.getBoundingClientRect();
    const unit = rect.height / 64;
    return {
      bubbleTop: rect.top - 22 * unit,
      themeBottom: themeRect?.bottom ?? 0,
      clear: !themeRect || rect.top - 22 * unit >= themeRect.bottom - 1,
    };
  }, selector);
  assert.equal(geometry.clear, true, `${scene} clue bubble overlaps theme bar`);
  results.push({ scene, check: "clue-clearance", geometry, pass: true });
}

async function checkScene7Clearance(phase) {
  const geometry = await page.evaluate(() => {
    const button = document.querySelector("[data-scene7-rules-toggle]");
    const previous = button.previousElementSibling;
    const rect = button.getBoundingClientRect();
    const previousRect = previous?.getBoundingClientRect();
    const unit = rect.height / 56;
    return {
      previousClass: previous?.className,
      bubbleTop: rect.top - 22 * unit,
      previousBottom: previousRect?.bottom ?? 0,
      clear: !previousRect || rect.top - 22 * unit >= previousRect.bottom - 1,
    };
  });
  assert.equal(geometry.clear, true, `scene7 ${phase} rule bubble overlaps previous content`);
  results.push({ scene: "scene7", phase, check: "rules-clearance", geometry, pass: true });
}

async function checkScene11Geometry(label) {
  const geometry = await page.evaluate(() => {
    const task = document.querySelector("[data-scene11-task]").getBoundingClientRect();
    const buttons = document.querySelector("[data-scene11-rules-toggle]").parentElement;
    const rules = document.querySelector("[data-scene11-rules-toggle]").getBoundingClientRect();
    const firstOption = document.querySelector("[data-scene11-option='option1']").getBoundingClientRect();
    const lastOption = document.querySelector("[data-scene11-option='option5']").getBoundingClientRect();
    const submit = document.querySelector("[data-scene11-submit]").getBoundingClientRect();
    const unit = rules.height / 40;
    return {
      unit,
      taskToButtonsUnits: (buttons.getBoundingClientRect().top - task.bottom) / unit,
      buttonsToOptionsUnits: (firstOption.top - rules.bottom) / unit,
      lastOptionToSubmit: submit.top - lastOption.bottom,
      submitInsideViewport: submit.bottom <= innerHeight,
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  assert.ok(geometry.taskToButtonsUnits >= 22, `${label}: scene11 bubble still overlaps task text`);
  assert.ok(geometry.buttonsToOptionsUnits >= 8, `${label}: options did not move with buttons`);
  assert.ok(geometry.lastOptionToSubmit >= 0, `${label}: last option overlaps submit`);
  assert.equal(geometry.submitInsideViewport, true);
  assert.equal(geometry.horizontalOverflow, false);
  results.push({ scene: "scene11", check: "layout-clearance", label, geometry, pass: true });
}

await viewport(1672, 941);
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await openCampusFlow(page);
await completeThroughScene3(page);

for (let index = 0; index < 3; index += 1) await advanceControlledLine(page, "[data-scene4-dialogue-next]");
await checkHint("scene4", "[data-scene4-clue-trigger]", "[data-scene4-clues-panel]", "[data-scene4-clues-close]", "scene4-clue-hint");
await checkClueClearance("scene4", "[data-scene4-clue-trigger]");
await page.click("loc=css:[data-scene4-option='check_map_together']");
await page.click("loc=css:[data-scene4-respond]");
await page.click("loc=css:[data-scene4-reaction-next]");
await page.click("loc=css:[data-scene4-next]");

for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene5-dialogue-next]");
await checkHint("scene5", "[data-scene5-clue-trigger]", "[data-scene5-clues-panel]", "[data-scene5-clues-close]", "scene5-clue-hint");
await checkClueClearance("scene5", "[data-scene5-clue-trigger]");
await page.fill("loc=css:[data-scene5-reason]", "直线通向教学楼，但线索排除了上课的地方。");
await page.click("loc=css:[data-scene5-respond]");
for (let index = 0; index < 3; index += 1) await advanceControlledLine(page, "[data-scene5-review-dialogue-next]");
await page.click("loc=css:[data-scene5-next]");

for (let index = 0; index < 3; index += 1) await advanceControlledLine(page, "[data-scene6-dialogue-next]");
await checkHint("scene6", "[data-scene6-clue-trigger]", "[data-scene6-clues-panel]", "[data-scene6-clues-close]", "scene6-clue-hint");
await checkClueClearance("scene6", "[data-scene6-clue-trigger]");
await page.click("loc=css:[data-scene6-place='library']");
await page.click("loc=css:[data-scene6-respond]");
for (let index = 0; index < 4; index += 1) await advanceControlledLine(page, "[data-scene6-review-dialogue-next]");
await page.click("loc=css:[data-scene6-next]");

await startScene7Judge(page, { tutorial: "skip" });
await checkHint("scene7-judge", "[data-scene7-rules-toggle]", "[data-scene7-rules-panel]", "[data-scene7-rules-close]", "scene7-judge-rules-hint");
await checkScene7Clearance("judge");
const routes = [
  ["route1", ["teaching", "library"]],
  ["route2", ["teaching", "cafeteria", "library"]],
  ["route3", ["teaching", "lab", "library"]],
  ["route4", ["teaching", "playground", "cafeteria", "library"]],
  ["route5", ["gym", "playground", "cafeteria", "library"]],
];
for (const [routeId, steps] of routes) {
  await composeScene7Route(page, steps);
  await page.click(`loc=css:[data-scene7-row='${routeId}'] input[value='unfit']`);
}
await page.click("loc=css:[data-scene7-all-judged-cta]");
await page.waitForSelector("loc=css:[data-scene7-choice-form]", { state: "visible" });
await checkHint("scene7-choice", "[data-scene7-rules-toggle]", "[data-scene7-rules-panel]", "[data-scene7-rules-close]", "scene7-choice-rules-hint");
await checkScene7Clearance("choice");
await page.click("loc=css:input[name='scene7-best-route'][value='route2']");
await page.fill("loc=css:[data-scene7-reason]", "对照路线数据后，保留当前选择。");
await page.click("loc=css:[data-scene7-submit]");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene7-review-dialogue-next]");
await page.click("loc=css:[data-scene7-next]");

await completeScene8(page);
await completeScene9(page);
await completeScene10(page);
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene11-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene11-phase='audit']", { state: "visible" });
await checkScene11Geometry("1672x941");
await page.screenshot({ path: `${out}/scene11-material-hints-1672.png` });
await checkHint("scene11-rules", "[data-scene11-rules-toggle]", "[data-scene11-rules-panel]", "[data-scene11-rules-close]", null);
await checkHint("scene11-clues", "[data-scene11-clues-toggle]", "[data-scene11-clues-panel]", "[data-scene11-clues-close]", null);

await viewport(1366, 768);
await checkScene11Geometry("1366x768");
await page.screenshot({ path: `${out}/scene11-material-hints-1366.png` });
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await page.waitForTimeout(100);
const reduced = await readHint("[data-scene11-rules-toggle]");
assert.match(reduced.hintText, /点击查看/);
assert.equal(reduced.animationName, "none");
results.push({ scene: "scene11", check: "reduced-motion", reduced, pass: true });

await writeFile(`${out}/material-entry-hints-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/material-entry-hints-results.json` });
await task.finish({ keep: [] });
