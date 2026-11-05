const { advanceControlledLine, completeThroughScene12 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-route-narrative-20261105");
const page = task.page("p1");
const KEY14 = "g4-campus-scene14-demo:v1:progress";
const out = "D:/myproject/cp/test-screenshots/g4-scene14-demo";
const results = [];
const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
await fs.mkdir(out, { recursive: true });

await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");

async function enterEnding() {
  await page.evaluate(key => localStorage.removeItem(key), KEY14);
  await page.reload();
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await completeThroughScene12(page);
  await page.waitForSelector("loc=css:[data-scene14-phase='discovery']", { state: "visible", timeout: 30000 });
}
async function readyToOpen() {
  for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene14-open]", { state: "visible" });
}
async function startVideo() {
  await readyToOpen();
  await page.click("loc=css:[data-scene14-open]");
  await page.waitForSelector("loc=css:[data-scene14-video]", { state: "attached", timeout: 15000 });
}
async function finishReading() {
  await page.click("loc=css:[data-scene14-read]");
  await page.waitForSelector("loc=css:[data-scene14-phase='closing']", { state: "visible" });
  for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-closing-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene14-done]", { state: "visible" });
}
async function shot(name) {
  const { windowId } = await page.cdp("Browser.getWindowForTarget");
  await page.cdp("Browser.setWindowBounds", { windowId, bounds: { windowState: "normal" } });
  await page.cdp("Page.bringToFront");
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}.png` });
}

const snap14 = () => page.evaluate(() => ({
  view: document.querySelector("[data-scene14-phase]")?.dataset.scene14Phase,
  dialogue: document.querySelector("[data-scene14-dialogue]")?.dataset.scene14Dialogue,
  closingDialogue: document.querySelector("[data-scene14-closing-dialogue]")?.dataset.scene14ClosingDialogue,
  fullText: document.body.innerText,
  video: (() => {
    const video = document.querySelector("[data-scene14-video]");
    return video ? { muted: video.muted, playsInline: video.playsInline, paused: video.paused, ended: video.ended, error: video.error ? video.error.code : null, readyState: video.readyState } : null;
  })(),
  posterBg: document.querySelector("[class*='stage']")?.style.backgroundImage || "",
  letter: (() => {
    const card = document.querySelector("[data-scene14-letter]");
    if (!card) return null;
    return {
      title: card.querySelector("[class*='letterTitle']")?.textContent ?? null,
      salutation: card.querySelector("[class*='letterSalutation']")?.textContent ?? null,
      paragraphs: [...card.querySelectorAll("[class*='letterParagraph']")].map(p => p.textContent),
      emphasisBold: [...card.querySelectorAll("[class*='letterEmphasis']")].map(node => ({ text: node.textContent, bold: getComputedStyle(node).fontWeight })),
      closing: card.querySelector("[class*='letterClosing']")?.textContent ?? null,
      fullyVisible: card.scrollHeight <= card.clientHeight + 2,
    };
  })(),
  openBtn: Boolean(document.querySelector("[data-scene14-open]")),
  readBtn: Boolean(document.querySelector("[data-scene14-read]")),
  skipBtn: Boolean(document.querySelector("[data-scene14-skip]")),
  notice: document.querySelector("[data-scene14-notice]")?.textContent ?? null,
}));

// W1 固定抵达对白：原发现铁盒旁白保留，未由玩家推进前不出现打开按钮或信件。
await enterEnding();
await page.waitForTimeout(500);
let s = await snap14();
assert.equal(s.view, "discovery");
assert.equal(s.dialogue, "xiaoming_arrival");
assert.equal(s.openBtn, false);
assert.equal(s.letter, null);
for (const text of ["寻找时光里的信件", "图书馆", "尾声", "时光里的来信", "你们小组分工合作，最终顺利到达图书馆，在书架后发现了一个旧铁盒……", "终于到图书馆了"]) assert.ok(s.fullText.includes(text), `missing: ${text}`);
assert.ok(s.posterBg.includes("ending-poster"));
await shot("scene14-01-discovery-dialogue");
await pass("W1", { fixedDiscoveryDialogue: true, openGated: true, originalStoryKept: true });

// W2 两句自控对白后主动打开，视频真实无声内联播放，跳过入口可用。
await startVideo();
await page.waitForTimeout(1400);
s = await snap14();
assert.equal(s.view, "playing");
assert.ok(s.video && !s.video.error && s.video.readyState >= 2, JSON.stringify(s.video));
assert.equal(s.video.muted, true);
assert.equal(s.video.playsInline, true);
assert.equal(s.video.paused, false);
assert.equal(s.skipBtn, true);
await shot("scene14-02-playing");
await pass("W2", { actuallyPlaying: true, muted: true, playsInline: true, skipAvailable: true });

// W3 自然结束进入完整读信：四段原文、重点加粗、落款、末帧背景与读完按钮均保留。
await page.waitForSelector("loc=css:[data-scene14-letter]", { state: "visible", timeout: 20000 });
s = await snap14();
assert.equal(s.view, "reading");
assert.equal(s.letter.title, "一封来自第一届毕业生的信");
assert.equal(s.letter.salutation, "亲爱的学弟学妹们：");
assert.equal(s.letter.paragraphs.length, 4);
assert.ok(s.letter.paragraphs[2].includes("一个人跑得再快，也不如三个人一起把规则理清楚、把时间算明白"));
assert.equal(s.letter.emphasisBold.filter(item => item.bold >= 900 && item.text.includes("三个人一起")).length, 1);
assert.equal(s.letter.closing, "—— 你们的学长学姐");
assert.ok(s.posterBg.includes("ending-reading-bg"));
assert.equal(s.readBtn, true);
assert.equal(s.letter.fullyVisible, true);
await shot("scene14-03-reading");
await pass("W3", { naturalEnded: true, letterComplete: true, emphasisKept: true, bgFromLastFrame: true });

// W4 读完后两句伙伴收束，再主动完成任务；完成卡修正为寻信结局，重新体验回场景1。
await page.click("loc=css:[data-scene14-read]");
await page.waitForSelector("loc=css:[data-scene14-phase='closing']", { state: "visible" });
s = await snap14();
assert.equal(s.closingDialogue, "xiaoming_together");
assert.ok(s.letter);
const closingLines = [];
for (let index = 0; index < 2; index += 1) {
  closingLines.push((await snap14()).closingDialogue);
  await advanceControlledLine(page, "[data-scene14-closing-dialogue-next]");
}
assert.deepEqual(closingLines, ["xiaoming_together", "xiaoli_memory"]);
await page.waitForSelector("loc=css:[data-scene14-done]", { state: "visible" });
s = await snap14();
assert.equal(s.view, "done");
assert.equal(s.readBtn, false);
assert.ok(s.fullText.includes("寻信之旅完成"));
assert.ok(s.fullText.includes("找到并读完了时光里的信件"));
assert.equal(s.fullText.includes("任务分配完成"), false);
assert.ok(s.fullText.includes("重新体验"));
await shot("scene14-04-done");
const keyBefore = await page.evaluate(key => localStorage.getItem(key), KEY14);
await page.click("loc=css:[data-scene14-restart]");
await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible", timeout: 30000 });
const keyAfter = await page.evaluate(key => localStorage.getItem(key), KEY14);
assert.ok(keyBefore);
assert.equal(keyAfter, null);
await pass("W4", { closingDialogue: closingLines, doneCardCorrected: true, restartClearsAndBackToScene1: true });

// W5 主动跳过与自然结束进入同一读信和完成收束。
await enterEnding();
await startVideo();
await page.click("loc=css:[data-scene14-skip]");
await page.waitForSelector("loc=css:[data-scene14-phase='reading']", { state: "visible" });
await finishReading();
assert.ok((await snap14()).fullText.includes("寻信之旅完成"));
await pass("W5", { skipConvergesToReadingAndDone: true });

// W6 实际强制play()失败：不卡在播放页，直接读信并显示降级提示。
await enterEnding();
await readyToOpen();
await page.evaluate(() => {
  window.__scene14OriginalPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException("QA codec unavailable", "NotSupportedError")); };
});
await page.click("loc=css:[data-scene14-open]");
await page.waitForSelector("loc=css:[data-scene14-phase='reading']", { state: "visible" });
s = await snap14();
assert.equal(s.video, null);
assert.ok(s.letter);
assert.ok(s.notice.includes("动画暂时无法播放"));
await page.evaluate(() => { HTMLMediaElement.prototype.play = window.__scene14OriginalPlay; });
await pass("W6", { playFailureDirectReading: true, fallbackNotice: true });

// W7 减少动态：固定对白直显，打开后不挂载视频而直接读信，播放观测仍为false。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await enterEnding();
await page.waitForSelector("loc=css:[data-scene14-dialogue-next][data-complete='true']", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene14-dialogue] [class*='typeCaret']"))), false);
await readyToOpen();
await page.click("loc=css:[data-scene14-open]");
await page.waitForSelector("loc=css:[data-scene14-phase='reading']", { state: "visible" });
assert.equal((await snap14()).video, null);
const reducedRecord = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY14);
assert.equal(reducedRecord.playedOnce, false);
assert.equal(reducedRecord.view, "reading");
await pass("W7", { reducedMotionDirectReading: true, playedOnce: false });

// W8 1366×768实际尾声：发现、读信、伙伴收束和完成卡均可见，按钮在标准框内，信纸可滚动阅读。
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await page.waitForTimeout(350);
const narrowReading = await page.evaluate(() => {
  const frame = document.querySelector("[data-nav-mode]").getBoundingClientRect();
  const card = document.querySelector("[data-scene14-letter]");
  const button = document.querySelector("[data-scene14-read]").getBoundingClientRect();
  return { documentWidth: document.documentElement.scrollWidth, buttonInside: button.left >= frame.left && button.right <= frame.right && button.top >= frame.top && button.bottom <= frame.bottom, cardHeight: card.clientHeight, cardScrollHeight: card.scrollHeight, scrollable: card.scrollHeight >= card.clientHeight };
});
assert.equal(narrowReading.documentWidth, 1366);
assert.ok(narrowReading.buttonInside);
assert.ok(narrowReading.cardHeight > 100 && narrowReading.scrollable);
await shot("scene14-05-narrow-reading");
await page.click("loc=css:[data-scene14-read]");
await page.waitForSelector("loc=css:[data-scene14-phase='closing']", { state: "visible" });
const narrowClosing = await page.evaluate(() => {
  const panel = document.querySelector("[class*='closingPanel']").getBoundingClientRect();
  return { left: panel.left, right: panel.right, top: panel.top, bottom: panel.bottom, viewportWidth: innerWidth, viewportHeight: innerHeight };
});
assert.ok(narrowClosing.left >= 0 && narrowClosing.right <= narrowClosing.viewportWidth && narrowClosing.bottom <= narrowClosing.viewportHeight, JSON.stringify(narrowClosing));
await shot("scene14-06-narrow-closing");
for (let index = 0; index < 2; index += 1) await advanceControlledLine(page, "[data-scene14-closing-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene14-done]", { state: "visible" });
const doneBounds = await page.evaluate(() => {
  const card = document.querySelector("[class*='doneCard']").getBoundingClientRect();
  const restart = document.querySelector("[data-scene14-restart]").getBoundingClientRect();
  return { cardBottom: card.bottom, restartBottom: restart.bottom, documentWidth: document.documentElement.scrollWidth };
});
assert.ok(doneBounds.cardBottom <= 768 && doneBounds.restartBottom <= 768);
assert.equal(doneBounds.documentWidth, 1366);
await shot("scene14-07-narrow-done");
const network = await page.evaluate(() => performance.getEntriesByType("resource").map(entry => new URL(entry.name).pathname).filter(path => path.startsWith("/api/") || path.startsWith("/stu/")));
assert.deepEqual(network, []);
await pass("W8", { narrow1366: { reading: narrowReading, closing: narrowClosing, done: doneBounds }, network });

await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await fs.writeFile(`${out}/scene14-results.json`, JSON.stringify({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, results }, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${out}/scene14-results.json` });
