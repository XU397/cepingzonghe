const { openCampusFlow } = await import("./flow-fixture.mjs");
const { completeOpening } = await import("./opening-helpers.mjs");
const assert = (await import("node:assert/strict")).default;
const fs = await import("node:fs/promises");
const task = await taskSpace("cp-campus-verify-viewports");
const page = task.page("p1");
await page.cdp("Page.setWebLifecycleState", { state: "active" }); // 后台遮挡时解除封面打字机定时器节流
await openCampusFlow(page);
const outputRoot = `${process.cwd()}/test-screenshots/g4-campus/scene02`;
await fs.mkdir(outputRoot, { recursive: true });
const results = [];

async function ready() {
  await page.waitForFunction(() => [...document.images].every(image => image.complete), undefined, { timeout: 30000 });
  await page.waitForTimeout(320);
}

async function capture(state, width, height) {
  const directory = `${outputRoot}/${width}x${height}`;
  await fs.mkdir(directory, { recursive: true });
  const file = `${directory}/${state}.png`;
  await page.screenshot({ path: file });
  if (width === 1672) {
    const aliases = {
      "00-cover": "actual-00-cover-1672.png",
      "01-dialogue": "actual-01-dialogue-1672.png",
      "02-materials": "actual-02-materials-1672.png",
      "03-response-selected": "actual-03-response-selected-1672.png",
    };
    await fs.copyFile(file, `${outputRoot}/${aliases[state]}`);
  }
}

async function checkLayout(view, width, height) {
  const report = await page.evaluate(() => ({
    view: document.querySelector('[data-view]').dataset.view,
    viewport: { width: innerWidth, height: innerHeight },
    documentWidth: document.documentElement.scrollWidth,
    frame: (() => {
      const frame = document.querySelector('[data-nav-mode]');
      const scene = document.querySelector('[data-view]');
      const frameRect = frame?.getBoundingClientRect();
      const sceneRect = scene?.getBoundingClientRect();
      return {
        present: Boolean(frame && scene),
        navDisplay: getComputedStyle(frame?.querySelector('aside')).display,
        sceneContained: Boolean(frameRect && sceneRect && sceneRect.left >= frameRect.left && sceneRect.top >= frameRect.top && sceneRect.right <= frameRect.right + 1 && sceneRect.bottom <= frameRect.bottom + 1),
        borderColor: frame ? getComputedStyle(frame).borderTopColor : null,
      };
    })(),
    materialOverflow: [...document.querySelectorAll('li')].filter(item => item.scrollWidth > item.clientWidth + 2).map(item => item.textContent),
    optionOverflow: [...document.querySelectorAll('label')].filter(label => label.scrollHeight > label.clientHeight + 2).map(label => label.textContent),
    materialContainment: [...document.querySelectorAll('li')].filter(item => {
      const card = item.closest('article')?.getBoundingClientRect();
      const rect = item.getBoundingClientRect();
      return card && (rect.top < card.top - 1 || rect.bottom > card.bottom + 1);
    }).map(item => item.textContent),
    optionContainment: [...document.querySelectorAll('label')].filter(label => {
      const card = label.closest('section')?.getBoundingClientRect();
      const rect = label.getBoundingClientRect();
      return card && (rect.top < card.top - 1 || rect.bottom > card.bottom + 1);
    }).map(label => label.textContent),
    buttons: [...document.querySelectorAll('button')].filter(button => button.getBoundingClientRect().width > 0).map(button => ({
      text: button.innerText,
      left: button.getBoundingClientRect().left,
      top: button.getBoundingClientRect().top,
      right: button.getBoundingClientRect().right,
      bottom: button.getBoundingClientRect().bottom,
    })),
  }));
  assert.equal(report.view, view);
  assert.equal(report.documentWidth, width);
  assert.equal(report.frame.present, true);
  assert.equal(report.frame.sceneContained, true);
  assert.equal(report.frame.navDisplay, "none");
  assert.equal(report.frame.borderColor, "rgb(255, 217, 61)");
  assert.deepEqual(report.materialOverflow, []);
  assert.deepEqual(report.optionOverflow, []);
  assert.deepEqual(report.materialContainment, []);
  assert.deepEqual(report.optionContainment, []);
  for (const button of report.buttons) {
    assert.ok(button.left >= -1 && button.right <= width + 1, `${button.text} horizontal bounds`);
    assert.ok(button.top >= -1 && button.bottom <= height + 1, `${button.text} vertical bounds`);
  }
  results.push(report);
}

async function finishDialogueLine() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene2-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible" });
}

for (const [width, height] of [[1672, 941], [1440, 900], [1366, 768], [1280, 800]]) {
  await page.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await page.cdp("Page.setWebLifecycleState", { state: "active" });
  await openCampusFlow(page);
  await ready();
  await page.waitForSelector("loc=role:button[name='开始故事']", { state: "visible", timeout: 15000 });
  await page.waitForTimeout(780);
  await capture("00-cover", width, height);
  await checkLayout("cover", width, height);
  await completeOpening(page);
  await finishDialogueLine();
  await page.waitForTimeout(350);
  await capture("01-dialogue", width, height);
  await checkLayout("dialogue", width, height);
  await page.click("loc=css:[data-scene2-dialogue-next]");
  await finishDialogueLine();
  await page.click("loc=css:[data-scene2-dialogue-next]");
  await page.waitForSelector("loc=css:[data-scene2-materials]", { state: "visible" });
  await page.click("loc=css:[data-scene2-material-open='xiaoming_materials']");
  await page.click("loc=css:[data-scene2-material-open='xiaoli_materials']");
  await page.waitForSelector("loc=css:[data-scene2-open-response]", { state: "visible" });
  await page.waitForTimeout(350);
  await capture("02-materials", width, height);
  await checkLayout("materials", width, height);
  await page.click("loc=css:[data-scene2-open-response]");
  await page.waitForSelector("loc=role:radiogroup[name='看到队友的资料后，你会怎么说？']", { state: "visible" });
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input[type="radio"]')].filter(input => input.checked).map(input => input.value)), []);
  await page.click("loc=css:[data-scene2-option='take_both_cards']");
  await page.waitForFunction(() => document.querySelector('input[value="take_both_cards"]')?.checked);
  await page.waitForTimeout(300);
  await capture("03-response-selected", width, height);
  await checkLayout("response", width, height);
}

await fs.writeFile(`${outputRoot}/viewport-results.json`, JSON.stringify(results, null, 2));
console.log({ taskSpaceId: task.spaceId, checks: results.length, result: "PASS", outputRoot });
