import { installTimelineGeometry } from './timelineGeometry';
import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react';

/**
 * HCI-CP-09 E1/E2 修复回归（页 8/9）。
 *
 * Base 前证据（RED）：本文件在 Base（23947d2）的形态断言旧缺陷并全部
 * 通过（页 8 提交 answerList 仍是初始空 solution / 页 9 提交 answerList
 * 完全为空 / 未完成尝试零结局），实跑输出随票归档：
 * repo-results/HCI-CP-09/base-evidence/base-forensics-run.md。
 *
 * 迁移后（GREEN）：真实 Component + Frame 链路（mock 最底层
 * submitPageMarkData）+ 真实共享编排板拖拽，断言——
 * - E1 修复：放置整组进入提交 answerList（画面=答案，两方案独立）；
 * - E1' 修复：页 9 是否最优与改进方案都进入提交答案（Base 为全空）；
 * - E2 修复：cancel/outside_target 未完成尝试保留 DRAG_START+DRAG_END
 *   成对结局事实；
 * - AC03：局部（板画面）/context（G4Context state）/提交派生一致，
 *   页面重挂后三一致保持（initialPlacements 恢复路径）。
 *
 * 口径说明：真实提交链的 answerList code 会被 Frame 管线重排为 index+1
 * （Base 同；CP-07 实录）——断言按 targetElement（映射题干）定位，
 * 不混用 markOverride 层的映射 code 口径。
 */

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: vi.fn().mockResolvedValue({ success: true }),
}));

import { submitPageMarkData } from '@shared/services/apiService.js';
import AppContext from '@/context/AppContext';
import { G4ExperimentComponent } from '../Component';
import { G4Provider } from '../context/G4Context';
import SolutionDesignPage from '../pages/SolutionDesignPage';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import {
  g4FieldRegistry,
  g4ContentRegistry,
  G4_SCHEMA_VERSION_LITERAL,
} from '../trace/taskRegistries';

const g4TaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: g4FieldRegistry,
  contentRegistry: g4ContentRegistry,
  schemaVersionLiteral: G4_SCHEMA_VERSION_LITERAL,
});

const renderModule = initialPageId =>
  render(
    <AppContext.Provider value={{ shouldHideTimer: false }}>
      <G4ExperimentComponent
        userContext={{ batchCode: 'B01', examNo: 'E01' }}
        initialPageId={initialPageId}
      />
    </AppContext.Provider>
  );

const lastMark = () => {
  const calls = submitPageMarkData.mock.calls;
  const payload = calls[calls.length - 1][0];
  return payload.mark ?? payload;
};

const clickFrameNext = async utils => {
  const button = utils.getByTestId('frame-next-button');
  await act(async () => {
    fireEvent.click(button);
  });
  await act(async () => {});
};

/** 按映射题干定位答案（Frame 层 code 重排为 index+1，不用 code 定位） */
const answerByQuestionText = (mark, questionTextFragment) =>
  mark.answerList.find(answer => answer.targetElement.includes(questionTextFragment))?.value;

// ---------- 共享编排板驱动（真实 pointer 事件，板坐标=client 坐标） ----------

const boardIn = (root, instanceId) => root.querySelector(`[data-timeline-board="${instanceId}"]`);

const paletteItemIn = (root, instanceId, itemId) =>
  boardIn(root, instanceId)?.querySelector(`[data-timeline-item="${itemId}"]`) ??
  root.querySelector(`[data-timeline-common-palette] [data-timeline-item="${itemId}"]`);

const placedItemsIn = (root, instanceId) =>
  Array.from(boardIn(root, instanceId)?.querySelectorAll('[data-timeline-placement]') ?? []);

/** 按板坐标驱动一次完整拖拽（CP-03 页面集成同款形态） */
const dragTo = (root, instanceId, itemId, from, to, startElOverride) => {
  // Preserve the fixture's logical target track while deriving its new visual position.
  const trackIndex = Math.floor((to.y - 120) / 80);
  const track =
    to.y >= 120 && to.y < 280
      ? boardIn(root, instanceId)?.querySelectorAll('[data-timeline-track]')[trackIndex]
      : null;
  const targetY = track
    ? boardIn(root, instanceId).getBoundingClientRect().top +
      Number.parseFloat(track.style.top) +
      (Number.parseFloat(track.style.height) || 80) / 2
    : to.y === 95
      ? Number.parseFloat(
          boardIn(root, instanceId).querySelector('[data-timeline-track]').style.top
        ) -
        4 +
        boardIn(root, instanceId).getBoundingClientRect().top
      : to.y;
  const el = startElOverride ?? paletteItemIn(root, instanceId, itemId);
  expect(el).toBeTruthy();
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 7, clientX: from.x, clientY: from.y });
    fireEvent.pointerMove(el, { pointerId: 7, clientX: to.x - 10, clientY: targetY });
    fireEvent.pointerUp(el, { pointerId: 7, clientX: to.x, clientY: targetY });
  });
};

/** g4 调色板几何（board buildGeometry：x 起 40、宽=时长×40、间距 12） */
const PALETTE_FROM = {
  'task-1': { x: 60, y: 40 },
  'task-2': { x: 120, y: 40 },
  'task-3': { x: 530, y: 40 },
  'task-4': { x: 620, y: 40 },
  'task-5': { x: 700, y: 40 },
};

beforeAll(() => {
  if (typeof window.HTMLElement.prototype.scrollTo !== 'function') {
    window.HTMLElement.prototype.scrollTo = () => {};
  }
});

beforeEach(() => {
  submitPageMarkData.mockClear();
});

describe('E1 修复回归（页 8 双方案）：放置整组进提交答案，画面=答案', () => {
  it('两方案独立放置+总用时 → answerList 含各自 placements（Base 前证据为初始空 solution）', async () => {
    const utils = renderModule('user-solution-design');
    const root = utils.container;
    await waitFor(() => expect(boardIn(root, 'inst_solution_plan_one')).toBeTruthy());

    // 方案一：洗水壶 → 主线 minute 5（complete）
    dragTo(root, 'inst_solution_plan_one', 'task-1', PALETTE_FROM['task-1'], { x: 260, y: 160 });
    // 方案一：烧热水 → 并行线 minute 0（complete，跨轨道并行事实进 relationships）
    dragTo(root, 'inst_solution_plan_one', 'task-2', PALETTE_FROM['task-2'], { x: 68, y: 240 });
    // 方案二：吃早饭 → 主线 minute 4（complete；两方案互不串用）
    dragTo(root, 'inst_solution_plan_two', 'task-5', PALETTE_FROM['task-5'], { x: 220, y: 160 });

    // 总用时输入（TEXT_* 链）
    await act(async () => {
      const timeOne = root.querySelector('#inst_solution_one_time');
      fireEvent.focus(timeOne);
      fireEvent.change(timeOne, { target: { value: '15' } });
      fireEvent.blur(timeOne);
      const timeTwo = root.querySelector('#inst_solution_two_time');
      fireEvent.focus(timeTwo);
      fireEvent.change(timeTwo, { target: { value: '19' } });
      fireEvent.blur(timeTwo);
    });

    // 画面一致：方案一 2 项放置、方案二 1 项
    expect(placedItemsIn(root, 'inst_solution_plan_one')).toHaveLength(2);
    expect(placedItemsIn(root, 'inst_solution_plan_two')).toHaveLength(1);

    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.08');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();

    // Q5a（方案一）：画面两项放置进入提交答案（Base 前证据 tasks 恒为 []）
    const planOne = JSON.parse(answerByQuestionText(mark, '问题5a'));
    expect(planOne.tasks.map(t => t.itemId).sort()).toEqual(['task-1', 'task-2']);
    expect(planOne.tasks.every(t => t.durationMinutes > 0)).toBe(true);
    expect(planOne.userInputTime).toBe('15');
    // 跨轨道时间重叠（并行线 task-2 minute 0 与主线 task-1 minute 5）
    expect(planOne.relationships.some(r => r.kind === 'parallel')).toBe(true);
    // Q5b（方案二）：独立快照（不含方案一放置）
    const planTwo = JSON.parse(answerByQuestionText(mark, '问题5b'));
    expect(planTwo.tasks.map(t => t.itemId)).toEqual(['task-5']);
    expect(planTwo.userInputTime).toBe('19');
    expect(planTwo.tasks[0]).toMatchObject({
      trackId: 'track_main',
      startMinute: 4,
      durationMinutes: 6,
    });
    // 时间输入 TEXT 链进入 mark（字段在 registry）
    const textEvents = mark.operationList.filter(op => op.eventType === 'TEXT_BLUR');
    expect(textEvents.map(op => op.value.field_id).sort()).toEqual([
      'solution_one_time',
      'solution_two_time',
    ]);
  }, 15000);

  it('context 与画面同源：单放置方案的 track/startMinute 与投放坐标一致', async () => {
    const utils = renderModule('user-solution-design');
    const root = utils.container;
    await waitFor(() => expect(boardIn(root, 'inst_solution_plan_one')).toBeTruthy());
    // 指针 x=220、抓取偏移 20 → blockLeft=200 → (200-40)/40 = minute 4
    dragTo(root, 'inst_solution_plan_one', 'task-1', PALETTE_FROM['task-1'], { x: 220, y: 160 });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const planOne = JSON.parse(answerByQuestionText(lastMark(), '问题5a'));
    // 画面（板渲染 left=200px）与提交派生一致：track_main + startMinute 4
    expect(planOne.tasks[0]).toMatchObject({
      itemId: 'task-1',
      trackId: 'track_main',
      startMinute: 4,
      durationMinutes: 1,
    });
  }, 15000);
});

describe('E2 修复回归（页 8）：未完成尝试保留成对结局事实', () => {
  it('cancel（放回调色板）与 outside_target（空白带）均有 DRAG_END 结局；答案不含未放置', async () => {
    const utils = renderModule('user-solution-design');
    const root = utils.container;
    await waitFor(() => expect(boardIn(root, 'inst_solution_plan_one')).toBeTruthy());

    // cancel：拿起吃早饭放回调色板（y<80 调色板带）
    dragTo(root, 'inst_solution_plan_one', 'task-5', PALETTE_FROM['task-5'], { x: 700, y: 40 });
    // outside_target：拿起整理背包释放在调色板与主线之间空白带（y=95）
    dragTo(root, 'inst_solution_plan_one', 'task-4', PALETTE_FROM['task-4'], { x: 300, y: 95 });

    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    const dragStarts = mark.operationList.filter(op => op.eventType === 'DRAG_START');
    const dragEnds = mark.operationList.filter(op => op.eventType === 'DRAG_END');
    expect(dragStarts).toHaveLength(2);
    expect(dragEnds).toHaveLength(2);
    expect(dragEnds.map(op => op.value.drag_outcome)).toEqual(['cancel', 'outside_target']);
    expect(dragEnds[1].value.drop_zone_id).toBe('zone_board_void');
    // 未放置尝试不改变答案：方案一快照无放置
    const planOne = JSON.parse(answerByQuestionText(mark, '问题5a'));
    expect(planOne.tasks).toEqual([]);
    // Base 前证据形态：旧链路只有 drag_start 小写事件且无结局
    expect(mark.operationList.some(op => op.eventType === 'drag_start')).toBe(false);
  }, 15000);
});

describe('E1’ 修复回归（页 9）：是否最优与改进方案进入提交答案（Base 前证据为 answerList 全空）', () => {
  it('选“否”→ 改进方案放置+总用时 → Q6a/Q6b 均在提交答案（分支条件保留）', async () => {
    let utils = renderModule('plan-optimization');
    let root = utils.container;
    await waitFor(() => expect(root.textContent).toContain('如下图，小明也提出了一种安排方案。'));
    // 未选择时：改进方案分支不显示（原条件分支保留）
    expect(boardIn(root, 'inst_improved_plan')).toBeNull();
    // 无必答：直接推进不被拦截（提交后跳页 10，树卸载）
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    expect(lastMark().answerList).toEqual([]);
    utils.unmount();

    // 新会话：选择“否”→ 改进分支出现
    utils = renderModule('plan-optimization');
    root = utils.container;
    await waitFor(() => expect(root.textContent).toContain('B. 否'));
    await act(async () => {
      fireEvent.click(utils.getByLabelText('B. 否'));
    });
    await waitFor(() => expect(boardIn(root, 'inst_improved_plan')).toBeTruthy());

    dragTo(root, 'inst_improved_plan', 'task-1', PALETTE_FROM['task-1'], { x: 260, y: 160 });
    await act(async () => {
      const improvedTime = root.querySelector('#inst_improved_time');
      fireEvent.focus(improvedTime);
      fireEvent.change(improvedTime, { target: { value: '14' } });
      fireEvent.blur(improvedTime);
    });

    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(2));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.09');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    // Q6a（是否最优）：'B. 否'（Base 前证据：answerList 完全为空）
    expect(answerByQuestionText(mark, '问题6a')).toBe('B. 否');
    // Q6b（改进方案）：放置与总用时进入提交答案
    const improved = JSON.parse(answerByQuestionText(mark, '问题6b'));
    expect(improved.tasks.map(t => t.itemId)).toEqual(['task-1']);
    expect(improved.userInputTime).toBe('14');
  }, 20000);

  it('选“是”不进入改进分支；改选链保留（SELECT_ANSWER value_before/after）', async () => {
    const utils = renderModule('plan-optimization');
    const root = utils.container;
    await waitFor(() => expect(root.textContent).toContain('A. 是'));
    await act(async () => {
      fireEvent.click(utils.getByLabelText('B. 否'));
    });
    await waitFor(() => expect(boardIn(root, 'inst_improved_plan')).toBeTruthy());
    // 改选“是”：改进分支退出（选择最优 = 无需改进；改进方案清空）
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 是'));
    });
    await waitFor(() => expect(boardIn(root, 'inst_improved_plan')).toBeNull());
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    const selects = mark.operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects.map(op => op.value.value_after)).toEqual(['option_b', 'option_a']);
    expect(answerByQuestionText(mark, '问题6a')).toBe('A. 是');
    // 选“是”后改进方案不进答案（分支未进入，无改进方案事实）
    expect(answerByQuestionText(mark, '问题6b')).toBeUndefined();
  }, 15000);
});

describe('AC03 三一致：页 8 重挂恢复（initialPlacements 路径）', () => {
  it('放置后页面重挂：画面恢复=context 保持=提交派生含放置（恢复零新学生事件）', async () => {
    const { useState } = React;
    const RemountHarness = () => {
      const [remountKey, setRemountKey] = useState(0);
      return (
        <G4Provider initialPageId="user-solution-design">
          <SolutionDesignPage key={remountKey} />
          <button
            type="button"
            data-testid="remount-page"
            onClick={() => setRemountKey(k => k + 1)}
          >
            remount
          </button>
        </G4Provider>
      );
    };
    const utils = render(<RemountHarness />);
    const root = utils.container;
    await waitFor(() => expect(boardIn(root, 'inst_solution_plan_one')).toBeTruthy());
    dragTo(root, 'inst_solution_plan_one', 'task-1', PALETTE_FROM['task-1'], { x: 260, y: 160 });
    expect(placedItemsIn(root, 'inst_solution_plan_one')).toHaveLength(1);

    // 重挂页面（Provider 保持）：画面经 initialPlacements 恢复同一放置
    const placementIdBefore = placedItemsIn(root, 'inst_solution_plan_one')[0].dataset.placementId;
    await act(async () => {
      fireEvent.click(utils.getByTestId('remount-page'));
    });
    await waitFor(() => expect(boardIn(root, 'inst_solution_plan_one')).toBeTruthy());
    const restored = placedItemsIn(root, 'inst_solution_plan_one');
    expect(restored).toHaveLength(1);
    expect(restored[0].dataset.itemId).toBe('task-1');
    expect(restored[0].dataset.placementId).toBe(placementIdBefore);

    // 恢复后调整该放置（学生事件）：placementId 稳定（调整非新增），序号不冲突
    const restoredY = restored[0].getBoundingClientRect().top + 26;
    act(() => {
      fireEvent.pointerDown(restored[0], { pointerId: 9, clientX: 250, clientY: restoredY });
      fireEvent.pointerMove(restored[0], { pointerId: 9, clientX: 380, clientY: restoredY });
      fireEvent.pointerUp(restored[0], { pointerId: 9, clientX: 380, clientY: restoredY });
    });
    const afterAdjust = placedItemsIn(root, 'inst_solution_plan_one');
    expect(afterAdjust).toHaveLength(1);
    expect(afterAdjust[0].dataset.placementId).toBe(placementIdBefore);
    utils.unmount();
  }, 20000);
});

beforeEach(() => installTimelineGeometry(vi));
