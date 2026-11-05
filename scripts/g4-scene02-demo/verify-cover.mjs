const { completeScene1 } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-g4-scene02-frame-motion-20261103");
const page = task.page("p1");
const KEY = "g4-campus-scene02-demo:v1:progress";
const outputRoot = "D:/myproject/cp/test-screenshots/g4-scene02-demo";
const results = [];
const STORY = "校庆日快到了，校长在校园里藏起了一个“时光胶囊”。";
const PROLOGUE = "胶囊里装着往届毕业生写给同学们的信。今天，你和小明、小丽约在校门口，准备一起找到它。";

const pass = (id, details) => { results.push({ id, result: "PASS", ...details }); console.log(id, "PASS", details); };
const viewIs = async view => page.waitForFunction(expected => document.querySelector("[data-view]")?.dataset.view === expected, view, { timeout: 10000 });
const revealCover = async () => {
  await page.evaluate(() => document.querySelector("[data-cover-reveal]")?.click());
};

await fs.mkdir(outputRoot, { recursive: true });
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.bringToFront");
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html");
await page.evaluate(key => localStorage.removeItem(key), KEY);
await page.reload();
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.waitForFunction(() => [...document.images].every(image => image.complete), undefined, { timeout: 30000 });
await viewIs("cover");
await page.waitForFunction(() => (document.querySelector("[class*='coverStoryLine'] > span[aria-hidden='true']")?.textContent.length ?? 0) > 2, undefined, { timeout: 10000 });

// C01 封面仍保留逐字质感，但首屏没有任务清单，也没有提前出现开始按钮。
const typing = await page.evaluate(expectedLength => {
  const typed = document.querySelector("[class*='coverStoryLine'] > span[aria-hidden='true']");
  return {
    typedLength: typed?.textContent.length ?? 0,
    storyLength: expectedLength,
    caretVisible: Boolean(document.querySelector("[class*='typeCaret']")),
    startAbsentDuringTyping: !document.querySelector("[data-cover-start]"),
    taskAbsentDuringTyping: !document.body.innerText.includes("这次的任务"),
  };
}, STORY.length);
assert.ok(typing.typedLength > 0 && typing.typedLength < typing.storyLength);
assert.ok(typing.caretVisible && typing.startAbsentDuringTyping && typing.taskAbsentDuringTyping);
await pass("C01-typing", typing);

// 点击故事文字先显示完整，再点击“开始故事”，避免强制等待。
await page.click("loc=css:[data-cover-reveal]");
await page.waitForSelector("loc=css:[data-cover-start]", { state: "visible", timeout: 5000 });
const coverInfo = await page.evaluate(storyText => {
  const text = document.body.innerText;
  const frame = document.querySelector("[data-nav-mode]").getBoundingClientRect();
  const within = el => {
    const r = el.getBoundingClientRect();
    return r.left >= frame.left - 1 && r.right <= frame.right + 1 && r.top >= frame.top - 1 && r.bottom <= frame.bottom + 1;
  };
  const images = [...document.querySelectorAll("img[class*='coverCharacter']")];
  const start = document.querySelector("[data-cover-start]");
  return {
    hasBadge: text.includes("校门口 · 集结"),
    hasTitle: text.includes("寻找时光里的信件"),
    taskAbsent: !["这次的任务", "推理信件位置", "规划寻信路线", "找到信件"].some(item => text.includes(item)),
    hasStory: text.includes(storyText),
    hasStoryBadge: text.includes("故事"),
    scene2Absent: !text.includes("场景2") && !text.includes("看看队友的资料"),
    themeBarNodes: document.querySelectorAll("[class*='themeBar']").length,
    sceneHeadingNodes: document.querySelectorAll("[class*='sceneHeading']").length,
    media: document.querySelectorAll("audio, video").length,
    characterCount: images.length,
    undistorted: images.every(img => Math.abs(img.clientWidth / img.clientHeight - img.naturalWidth / img.naturalHeight) < 0.01),
    coverPosesOnly: images.every(img => !img.currentSrc.includes("neutral") && !img.currentSrc.includes("speaking")),
    nameTags: [...document.querySelectorAll("span[class*='coverNameTag']")].map(tag => tag.textContent),
    startText: start?.innerText,
    startInFrame: within(start),
    storyPanelInFrame: within(document.querySelector("[class*='coverStoryPanel']")),
    taskPanelCount: document.querySelectorAll("[class*='coverTaskPanel']").length,
    storyLineNoHorizontalOverflow: [...document.querySelectorAll("[class*='coverStoryLine']")].every(line => line.scrollWidth <= line.clientWidth + 1),
  };
}, STORY);
assert.ok(coverInfo.hasBadge && coverInfo.hasTitle && coverInfo.taskAbsent && coverInfo.hasStory && coverInfo.hasStoryBadge);
assert.ok(coverInfo.scene2Absent);
assert.equal(coverInfo.themeBarNodes, 0);
assert.equal(coverInfo.sceneHeadingNodes, 0);
assert.equal(coverInfo.media, 0);
assert.equal(coverInfo.characterCount, 3);
assert.ok(coverInfo.undistorted && coverInfo.coverPosesOnly);
assert.deepEqual(coverInfo.nameTags, ["小明", "你 · 队长", "小丽"]);
assert.equal(coverInfo.startText, "开始故事");
assert.ok(coverInfo.startInFrame && coverInfo.storyPanelInFrame);
assert.equal(coverInfo.taskPanelCount, 0);
assert.ok(coverInfo.storyLineNoHorizontalOverflow);
await page.waitForTimeout(700);
await page.screenshot({ path: `${outputRoot}/cover-01-1672.png` });
await fs.copyFile(`${outputRoot}/cover-01-1672.png`, `${outputRoot}/actual-00-cover-1672.png`);
await pass("C01", { cover: coverInfo });

// C02 开始故事后仍在同一校门口场景展开序幕，不提前进入答题页。
await page.click("loc=css:[data-cover-start]");
await viewIs("prologue");
assert.equal(await page.evaluate(() => document.querySelector("[data-cover-phase]")?.dataset.coverPhase), "prologue");
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene1-phase]"))), false);
await revealCover();
await page.waitForSelector("loc=css:[data-cover-meet]", { state: "visible", timeout: 5000 });
const prologue = await page.evaluate(expected => {
  const button = document.querySelector("[data-cover-meet]");
  const label = button.querySelector("span");
  const style = getComputedStyle(label);
  return {
    fullText: document.body.innerText.includes(expected),
    label: button.innerText,
    singleLine: label.getBoundingClientRect().height <= parseFloat(style.fontSize) * 1.5,
    noTaskSteps: !["推理信件位置", "规划寻信路线", "找到信件"].some(text => document.body.innerText.includes(text)),
    noThemeBar: document.querySelectorAll("[class*='themeBar']").length === 0,
  };
}, PROLOGUE);
assert.ok(prologue.fullText && prologue.singleLine && prologue.noTaskSteps && prologue.noThemeBar);
assert.equal(prologue.label, "和队友会合");
await page.waitForTimeout(500);
await page.screenshot({ path: `${outputRoot}/cover-02-prologue.png` });
await pass("C02", { prologue });

// C03 会合进入场景1；完成叙事、回应和任务揭示后才进入场景2对白。
await page.click("loc=css:[data-cover-meet]");
await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible", timeout: 15000 });
assert.equal(await page.evaluate(() => Boolean(document.querySelector("[data-scene1-task]"))), false);
await completeScene1(page, "ask_and_pool_materials");
await viewIs("dialogue");
await page.waitForSelector("loc=css:[data-scene2-dialogue]", { state: "visible", timeout: 15000 });
await pass("C03", { coverToPrologueToScene1: true, taskGatedBeforeScene2: true });

// C04 键盘 Enter 可依次开始故事、会合；固定入口仍不恢复旧视图。
await page.evaluate(key => localStorage.setItem(key, JSON.stringify({
  packageVersion: "1.0.0", demoId: "g4-campus-scene02-demo", view: "prologue", responseVisited: false, confirmedOptionId: null,
})), KEY);
await page.reload();
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await viewIs("cover");
await revealCover();
await page.focus("loc=css:[data-cover-start]");
await page.keyboard.press("Enter");
await viewIs("prologue");
await revealCover();
await page.focus("loc=css:[data-cover-meet]");
await page.keyboard.press("Enter");
await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible" });
await pass("C04", { keyboardStartsAndMeets: true, storedPrologueIgnored: true });

// C05 减少动态效果：封面与序幕立即完整，不需要等待或额外点击显示全文。
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
await page.reload();
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.waitForSelector("loc=css:[data-cover-start]", { state: "visible", timeout: 5000 });
const reduced = await page.evaluate(() => ({
  duration: getComputedStyle(document.querySelector("[class*='cover_captain']")).animationDuration,
  allVisible: [...document.querySelectorAll("img[class*='coverCharacter']")].every(img => getComputedStyle(img).opacity === "1"),
  revealAbsent: !document.querySelector("[data-cover-reveal]"),
}));
assert.ok(parseFloat(reduced.duration) <= 0.0001);
assert.ok(reduced.allVisible && reduced.revealAbsent);
await page.click("loc=css:[data-cover-start]");
await page.waitForSelector("loc=css:[data-cover-meet]", { state: "visible", timeout: 5000 });
assert.equal(await page.evaluate(text => document.body.innerText.includes(text), PROLOGUE), true);
await page.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "no-preference" }] });
await pass("C05", { reducedMotionInstantCoverAndPrologue: true });

// C06 整个开场无正式测评请求。
const network = await page.evaluate(() => performance.getEntriesByType("resource").map(entry => entry.name).filter(url => {
  const pathname = new URL(url).pathname;
  return pathname.startsWith("/stu/") || pathname.startsWith("/api/");
}));
assert.deepEqual(network, []);
await pass("C06", { formalApiRequests: network });

await fs.writeFile(`${outputRoot}/cover-results.json`, JSON.stringify(results, null, 2));
console.log({ taskSpaceId: task.spaceId, result: "PASS", checks: results.length, output: `${outputRoot}/cover-results.json` });
