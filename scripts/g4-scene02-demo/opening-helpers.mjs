// 供各场景 ego-browser 验收复用的真实开场链路。
export async function advanceControlledLine(page, selector) {
  await page.waitForSelector(`loc=css:${selector}`, { state: "visible", timeout: 15000 });
  await page.evaluate(target => {
    const button = document.querySelector(target);
    if (button?.dataset.complete !== "true") button?.click();
  }, selector);
  await page.waitForSelector(`loc=css:${selector}[data-complete='true']`, { state: "visible", timeout: 10000 });
  await page.click(`loc=css:${selector}`);
}

export async function enterScene1FromCover(page) {
  await page.waitForSelector("loc=css:[data-cover-reveal], [data-cover-start]", { state: "visible", timeout: 30000 });
  await page.evaluate(() => document.querySelector("[data-cover-reveal]")?.click());
  await page.waitForSelector("loc=css:[data-cover-start]", { state: "visible", timeout: 10000 });
  await page.click("loc=css:[data-cover-start]");
  await page.waitForSelector("loc=css:[data-cover-reveal], [data-cover-meet]", { state: "visible", timeout: 10000 });
  await page.evaluate(() => document.querySelector("[data-cover-reveal]")?.click());
  await page.waitForSelector("loc=css:[data-cover-meet]", { state: "visible", timeout: 10000 });
  await page.click("loc=css:[data-cover-meet]");
  await page.waitForSelector("loc=css:[data-scene1-phase='dialogue']", { state: "visible", timeout: 15000 });
}

export async function completeScene1(page, optionId = "study_map_first") {
  for (let index = 0; index < 4; index += 1) {
    await advanceControlledLine(page, "[data-scene1-dialogue-next]");
  }
  await page.waitForSelector(`loc=css:[data-scene1-option='${optionId}']`, { state: "visible", timeout: 15000 });
  await page.click(`loc=css:[data-scene1-option='${optionId}']`);
  await page.click("loc=css:[data-scene1-respond]");
  await page.waitForSelector("loc=css:[data-scene1-reaction-next]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene1-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene1-task]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene1-next]");
  await page.waitForSelector("loc=css:[data-view='dialogue']", { state: "visible", timeout: 30000 });
}

export async function completeOpening(page, optionId = "study_map_first") {
  await enterScene1FromCover(page);
  await completeScene1(page, optionId);
}

export async function completeScene2(page, optionId = "organize_information") {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene2-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene2-materials]", { state: "visible", timeout: 15000 });
  for (const materialId of ["xiaoming_materials", "xiaoli_materials"]) {
    if (await page.evaluate(id => document.querySelector(`[data-scene2-material='${id}']`)?.dataset.opened !== "true", materialId)) {
      await page.click(`loc=css:[data-scene2-material-open='${materialId}']`);
    }
  }
  await page.waitForSelector("loc=css:[data-scene2-open-response]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene2-open-response]");
  await page.waitForSelector(`loc=css:[data-scene2-option='${optionId}']`, { state: "visible", timeout: 15000 });
  await page.click(`loc=css:[data-scene2-option='${optionId}']`);
  await page.click("loc=css:[data-scene2-respond]");
  await page.waitForSelector("loc=css:[data-scene2-reaction-next]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene2-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene2-next]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene2-next]");
  await page.waitForSelector("loc=css:[data-scene3-phase='briefing']", { state: "visible", timeout: 30000 });
}

export async function startScene3Sorting(page) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene3-briefing-next]");
  }
  await page.waitForSelector("loc=css:[data-scene3-phase='sorting']", { state: "visible", timeout: 15000 });
}

export async function completeScene3(page, { goNext = true } = {}) {
  await startScene3Sorting(page);
  const cardIds = [
    "exclude_sports", "start_gate", "exclude_classrooms", "time_and_speed",
    "teaching_checkin", "direct_from_cafeteria", "minimum_checkpoints", "team_consent",
  ];
  for (let index = 0; index < cardIds.length; index += 1) {
    await page.click(`loc=css:[data-scene3-card='${cardIds[index]}']`);
    await page.click(`loc=css:[data-scene3-zone='${index % 2 === 0 ? "letter_clues" : "route_planning"}']`);
  }
  await page.waitForSelector("loc=css:[data-scene3-complete]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene3-complete]");
  await page.waitForSelector("loc=css:[data-scene3-complete-view]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene3-next]");
    await page.waitForSelector("loc=css:[data-scene4-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene4(page, optionId = "check_map_together", { goNext = true } = {}) {
  for (let index = 0; index < 3; index += 1) {
    await advanceControlledLine(page, "[data-scene4-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene4-choice]", { state: "visible", timeout: 15000 });
  if (optionId !== null) await page.click(`loc=css:[data-scene4-option='${optionId}']`);
  await page.click("loc=css:[data-scene4-respond]");
  await page.waitForSelector("loc=css:[data-scene4-reaction]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene4-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene4-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene4-next]");
    await page.waitForSelector("loc=css:[data-scene5-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene5(page, reason = "直线通向教学楼，但线索排除了上课的地方。", { goNext = true } = {}) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene5-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene5-response]", { state: "visible", timeout: 15000 });
  if (reason !== null) await page.fill("loc=css:[data-scene5-reason]", reason);
  await page.click("loc=css:[data-scene5-respond]");
  await page.waitForSelector("loc=css:[data-scene5-phase='review']", { state: "visible", timeout: 15000 });
  for (let index = 0; index < 3; index += 1) {
    await advanceControlledLine(page, "[data-scene5-review-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene5-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene5-next]");
    await page.waitForSelector("loc=css:[data-scene6-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene6(page, placeId = "library", reason = "符合全部线索。", { goNext = true } = {}) {
  for (let index = 0; index < 3; index += 1) {
    await advanceControlledLine(page, "[data-scene6-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene6-reasoning]", { state: "visible", timeout: 15000 });
  if (placeId !== null) await page.click(`loc=css:[data-scene6-place='${placeId}']`);
  if (reason !== null && placeId !== null) await page.fill("loc=css:[data-scene6-reason]", reason);
  await page.click("loc=css:[data-scene6-respond]");
  await page.waitForSelector("loc=css:[data-scene6-phase='review']", { state: "visible", timeout: 15000 });
  for (let index = 0; index < 4; index += 1) {
    await advanceControlledLine(page, "[data-scene6-review-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene6-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene6-next]");
    await page.waitForSelector("loc=css:[data-scene7-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function composeScene7Route(page, steps) {
  let currentId = "gate";
  for (const node of steps) {
    const beforeFilled = await page.evaluate(() => document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length);
    let advanced = false;
    for (let attempt = 0; attempt < 2 && !advanced; attempt += 1) {
      await page.waitForFunction(({ current, target }) => {
        const currentNode = document.querySelector(`[data-campus-node='${current}']`);
        const targetNode = document.querySelector(`[data-campus-node='${target}']`);
        return currentNode?.dataset.nodeState === "current" && targetNode?.dataset.nodeState === "available";
      }, { current: currentId, target: node }, { timeout: 10000 });
      await page.click(`loc=css:[data-campus-node='${node}']`);
      try {
        await page.waitForFunction(({ target, previousFilled }) => {
          if (document.querySelector(`[data-campus-node='${target}']`)?.dataset.nodeState === "current") return true;
          const gateIsCurrent = document.querySelector("[data-campus-node='gate']")?.dataset.nodeState === "current";
          const filled = document.querySelectorAll("[data-scene7-row][data-row-filled='true']").length;
          return gateIsCurrent && filled > previousFilled;
        }, { target: node, previousFilled: beforeFilled }, { timeout: 2500 });
        advanced = true;
      } catch {
        // 仅当节点状态确认未推进时重试一次；第二次失败则保留真实错误并停止。
      }
    }
    if (!advanced) throw new Error(`地图节点点击后未推进：${currentId} → ${node}`);
    currentId = node;
  }
  await page.waitForTimeout(350);
}

export async function enterScene7Tutorial(page) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene7-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene7-phase='tutorial']", { state: "visible", timeout: 15000 });
  // 冷启动或刷新后 GLB 仍在加载，等待 3D 画布就绪再断言节点状态。
  await page.waitForFunction(() => document.querySelector("[data-campus-3d-canvas]")?.dataset.sceneReady === "true", undefined, { timeout: 30000 });
}

export async function completeScene7Tutorial(page, { goNext = true } = {}) {
  await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='0']", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-campus-node='teaching'][data-tutorial-target='true']");
  await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='1']", { state: "visible", timeout: 10000 });
  await page.click("loc=css:[data-campus-node='library'][data-tutorial-target='true']");
  await page.waitForSelector("loc=css:[data-scene7-tutorial][data-step='2']", { state: "visible", timeout: 10000 });
  if (goNext) {
    await page.click("loc=css:[data-scene7-tutorial-start]");
    await page.waitForSelector("loc=css:[data-scene7-phase='judge']", { state: "visible", timeout: 15000 });
  }
}

export async function startScene7Judge(page, { tutorial = "skip" } = {}) {
  await enterScene7Tutorial(page);
  if (tutorial === "complete") {
    await completeScene7Tutorial(page);
  } else {
    await page.click("loc=css:[data-scene7-tutorial-skip]");
    await page.waitForSelector("loc=css:[data-scene7-phase='judge']", { state: "visible", timeout: 15000 });
  }
}

export async function completeScene7(page, {
  judgments = {},
  selectedRouteId = "route2",
  reason = "对照路线数据后，保留当前选择。",
  goNext = true,
  tutorial = "skip",
} = {}) {
  await startScene7Judge(page, { tutorial });
  const routes = [
    ["route1", ["teaching", "library"]],
    ["route2", ["teaching", "cafeteria", "library"]],
    ["route3", ["teaching", "lab", "library"]],
    ["route4", ["teaching", "playground", "cafeteria", "library"]],
    ["route5", ["gym", "playground", "cafeteria", "library"]],
  ];
  for (const [routeId, steps] of routes) {
    await composeScene7Route(page, steps);
    await page.click(`loc=css:[data-scene7-row='${routeId}'] input[value='${judgments[routeId] ?? "unfit"}']`);
  }
  await page.waitForSelector("loc=css:[data-scene7-all-judged-cta]", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene7-all-judged-cta]");
  await page.waitForSelector("loc=css:[data-scene7-choice-form]", { state: "visible", timeout: 15000 });
  if (selectedRouteId !== null) await page.click(`loc=css:input[name='scene7-best-route'][value='${selectedRouteId}']`);
  if (reason !== null) await page.fill("loc=css:[data-scene7-reason]", reason);
  await page.click("loc=css:[data-scene7-submit]");
  await page.waitForSelector("loc=css:[data-scene7-phase='review']", { state: "visible", timeout: 15000 });
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene7-review-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene7-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene7-next]");
    await page.waitForSelector("loc=css:[data-scene8-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene8(page, reason = "先按路线2准备，也为意外想好备选。", { goNext = true } = {}) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene8-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene8-response]", { state: "visible", timeout: 15000 });
  if (reason !== null) await page.fill("loc=css:[data-scene8-reason]", reason);
  await page.click("loc=css:[data-scene8-respond]");
  await page.waitForSelector("loc=css:[data-scene8-phase='review']", { state: "visible", timeout: 15000 });
  for (let index = 0; index < 3; index += 1) {
    await advanceControlledLine(page, "[data-scene8-review-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene8-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene8-next]");
    await page.waitForSelector("loc=css:[data-scene9-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene9(page, optionId = "option3", { goNext = true } = {}) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene9-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene9-choice]", { state: "visible", timeout: 15000 });
  if (optionId !== null) await page.click(`loc=css:[data-scene9-option='${optionId}']`);
  await page.click("loc=css:[data-scene9-respond]");
  await page.waitForSelector("loc=css:[data-scene9-phase='reaction']", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene9-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene9-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene9-next]");
    await page.waitForSelector("loc=css:[data-scene10-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene10(page, optionId = "option4", { goNext = true } = {}) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene10-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene10-choice]", { state: "visible", timeout: 15000 });
  if (optionId !== null) await page.click(`loc=css:[data-scene10-option='${optionId}']`);
  await page.click("loc=css:[data-scene10-respond]");
  await page.waitForSelector("loc=css:[data-scene10-phase='reaction']", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene10-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene10-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene10-next]");
    await page.waitForSelector("loc=css:[data-scene11-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene11(page, selectedOptionIds = ["option1", "option3"], { goNext = true } = {}) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene11-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene11-phase='audit']", { state: "visible", timeout: 15000 });
  for (const optionId of selectedOptionIds) await page.click(`loc=css:[data-scene11-option='${optionId}']`);
  await page.click("loc=css:[data-scene11-submit]");
  await page.waitForSelector("loc=css:[data-scene11-phase='reaction']", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene11-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene11-phase='review']", { state: "visible", timeout: 15000 });
  for (let index = 0; index < 3; index += 1) {
    await advanceControlledLine(page, "[data-scene11-review-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene11-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene11-next]");
    await page.waitForSelector("loc=css:[data-scene12-phase='dialogue']", { state: "visible", timeout: 30000 });
  }
}

export async function completeScene12(page, assignments = [["task_a", "xiaoming"], ["task_b", "xiaoli"], ["task_c", "captain"]], { goNext = true } = {}) {
  for (let index = 0; index < 2; index += 1) {
    await advanceControlledLine(page, "[data-scene12-dialogue-next]");
  }
  await page.waitForSelector("loc=css:[data-scene12-phase='assignment']", { state: "visible", timeout: 15000 });
  for (const [taskId, memberId] of assignments) {
    await page.click(`loc=css:[data-scene12-task='${taskId}'] button`);
    await page.click(`loc=css:[data-scene12-member='${memberId}']`);
  }
  await page.click("loc=css:[data-scene12-submit]");
  await page.waitForSelector("loc=css:[data-scene12-phase='reaction']", { state: "visible", timeout: 15000 });
  await page.click("loc=css:[data-scene12-reaction-next]");
  await page.waitForSelector("loc=css:[data-scene12-handoff]", { state: "visible", timeout: 15000 });
  if (goNext) {
    await page.click("loc=css:[data-scene12-next]");
    await page.waitForSelector("loc=css:[data-scene14-phase='discovery']", { state: "visible", timeout: 30000 });
  }
}

export async function completeThroughScene4(page) {
  await completeThroughScene3(page);
  await completeScene4(page);
}

export async function completeThroughScene5(page) {
  await completeThroughScene4(page);
  await completeScene5(page);
}

export async function completeThroughScene6(page) {
  await completeThroughScene5(page);
  await completeScene6(page);
}

export async function completeThroughScene7(page, options = {}) {
  await completeThroughScene6(page);
  await completeScene7(page, options);
}

export async function completeThroughScene8(page, reason, options = {}) {
  await completeThroughScene7(page);
  await completeScene8(page, reason, options);
}

export async function completeThroughScene9(page, optionId = "option3", options = {}) {
  await completeThroughScene8(page);
  await completeScene9(page, optionId, options);
}

export async function completeThroughScene10(page, optionId = "option4", options = {}) {
  await completeThroughScene9(page);
  await completeScene10(page, optionId, options);
}

export async function completeThroughScene11(page, selectedOptionIds = ["option1", "option3"], options = {}) {
  await completeThroughScene10(page);
  await completeScene11(page, selectedOptionIds, options);
}

export async function completeThroughScene12(page, assignments = [["task_a", "xiaoming"], ["task_b", "xiaoli"], ["task_c", "captain"]], options = {}) {
  await completeThroughScene11(page);
  await completeScene12(page, assignments, options);
}

export async function completeThroughScene2(page, scene1OptionId = "study_map_first", scene2OptionId = "organize_information") {
  await completeOpening(page, scene1OptionId);
  await completeScene2(page, scene2OptionId);
}

export async function completeThroughScene3(page) {
  await completeThroughScene2(page);
  await completeScene3(page);
}
