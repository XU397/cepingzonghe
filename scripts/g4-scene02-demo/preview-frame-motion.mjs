const { completeOpening } = await import("file:///D:/myproject/cp/scripts/g4-scene02-demo/opening-helpers.mjs");
const task = await taskSpace("cp-g4-scene02-frame-motion-20261103");
const page = task.page("p1");
await page.cdp("Emulation.setDeviceMetricsOverride", { width: 1672, height: 941, deviceScaleFactor: 1, mobile: false });
await page.cdp("Page.setWebLifecycleState", { state: "active" });
await page.goto("http://127.0.0.1:4188/g4-scene02-demo.html", { timeout: 30000 });
await page.evaluate(() => localStorage.removeItem("g4-campus-scene02-demo:v1:progress"));
await page.reload();
await completeOpening(page);

async function finishLine() {
  await page.evaluate(() => {
    const button = document.querySelector("[data-scene2-dialogue-next]");
    if (button?.dataset.complete !== "true") button?.click();
  });
  await page.waitForSelector("loc=css:[data-scene2-dialogue-next][data-complete='true']", { state: "visible" });
}

await finishLine();
await page.screenshot({ path: "D:/myproject/cp/test-screenshots/g4-scene02-demo/framed-01-dialogue.png" });
console.log("dialogue", await page.evaluate(() => {
  const frame = document.querySelector("[data-nav-mode]");
  const scene = document.querySelector("[data-view]");
  const frameRect = frame.getBoundingClientRect();
  const sceneRect = scene.getBoundingClientRect();
  return {
    viewport: { width: innerWidth, height: innerHeight },
    frame: { x: frameRect.x, y: frameRect.y, width: frameRect.width, height: frameRect.height },
    scene: { x: sceneRect.x, y: sceneRect.y, width: sceneRect.width, height: sceneRect.height },
    bodyScroll: { width: document.body.scrollWidth, height: document.body.scrollHeight },
    navigationDisplay: getComputedStyle(frame.querySelector("aside")).display,
  };
}));
await page.click("loc=css:[data-scene2-dialogue-next]");
await finishLine();
await page.click("loc=css:[data-scene2-dialogue-next]");
await page.waitForSelector("loc=css:[data-scene2-materials]", { state: "visible" });
await page.screenshot({ path: "D:/myproject/cp/test-screenshots/g4-scene02-demo/framed-transition-materials.png" });
await page.click("loc=css:[data-scene2-material-open='xiaoming_materials']");
await page.click("loc=css:[data-scene2-material-open='xiaoli_materials']");
await page.waitForSelector("loc=css:[data-scene2-open-response]", { state: "visible" });
await page.screenshot({ path: "D:/myproject/cp/test-screenshots/g4-scene02-demo/framed-02-materials.png" });
await page.click("loc=css:[data-scene2-open-response]");
await page.screenshot({ path: "D:/myproject/cp/test-screenshots/g4-scene02-demo/framed-transition-response.png" });
await page.waitForTimeout(750);
await page.screenshot({ path: "D:/myproject/cp/test-screenshots/g4-scene02-demo/framed-03-response.png" });
console.log("response", await page.evaluate(() => ({
  view: document.querySelector("[data-view]").dataset.view,
  materialOverflow: [...document.querySelectorAll("li")].filter(item => item.scrollWidth > item.clientWidth + 2 || item.scrollHeight > item.clientHeight + 2).map(item => item.textContent),
  optionOverflow: [...document.querySelectorAll("label")].filter(label => label.scrollWidth > label.clientWidth + 2 || label.scrollHeight > label.clientHeight + 2).map(label => label.textContent),
})));
