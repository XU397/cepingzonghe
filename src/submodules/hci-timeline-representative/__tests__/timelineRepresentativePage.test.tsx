import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import HCITimelineRepresentativePage from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

/**
 * HCI-CP-03 S5：时间线代表页页面集成。
 *
 - 真实组件拖放（pointer 事件驱动共享编排板）→ 统一提交链（l2-trace
 *   + 任务级校验器）→ 提交 mark 的 operationList/answerList；
 * - AC02/AC03：每次尝试四结局配对记录；answerList 结构化方案与画面
 *   同源（Provider 值快照）；
 * - AC04：无必答约束，未放置/取消/区域外不阻断提交。
 */

const buildValidator = () =>
  createTaskTraceValidator({
    fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
    contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
    schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
  });

interface CapturedSubmission {
  mark: Record<string, any>;
}

const createSteppingClock = () => {
  let ticks = 0;
  return () => new Date(Date.parse('2026-10-10T10:00:00+08:00') + ticks++ * 1000);
};

const createDeterministicIdFactories = () => {
  let traceCounter = 0;
  let submitCounter = 0;
  return {
    traceIdFactory: {
      traceId: () => `trace_fixture_${String(++traceCounter).padStart(3, '0')}`,
    },
    submitAttemptIdFactory: () => `submit_fixture_${String(++submitCounter).padStart(3, '0')}`,
  };
};

const renderCapturePage = (captured: CapturedSubmission) => {
  const submitImpl = vi.fn(async (payload: { mark: unknown }) => {
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });
  const clock = createSteppingClock();
  const ids = createDeterministicIdFactories();
  render(
    <HCITimelineRepresentativePage
      userContext={{ batchCode: 'HCI_TL_BATCH', examNo: 'HCI_TL_001' }}
      submitImpl={submitImpl}
      traceClock={clock}
      traceIdFactory={ids.traceIdFactory}
      submitAttemptIdFactory={ids.submitAttemptIdFactory}
    />
  );
  return { submitImpl };
};

const boardOf = (instanceId: string) =>
  screen
    .getAllByRole('region')
    .find(el => el.dataset.declarativeInstance === instanceId)!;

const paletteItemIn = (instanceId: string, itemId: string) =>
  boardOf(instanceId).querySelector(`[data-timeline-item="${itemId}"]`) as HTMLElement;

const placedItemsIn = (instanceId: string) =>
  Array.from(boardOf(instanceId).querySelectorAll('[data-timeline-placement]'));

/** 在指定方案实例上按板坐标驱动一次完整拖拽 */
const dragTo = (
  instanceId: string,
  itemId: string,
  from: { x: number; y: number },
  to: { x: number; y: number },
  startElOverride?: HTMLElement
) => {
  const el = startElOverride ?? paletteItemIn(instanceId, itemId);
  act(() => {
    fireEvent.pointerDown(el, { pointerId: 7, clientX: from.x, clientY: from.y });
    fireEvent.pointerMove(el, { pointerId: 7, clientX: to.x - 10, clientY: to.y });
    fireEvent.pointerUp(el, { pointerId: 7, clientX: to.x, clientY: to.y });
  });
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

describe('timeline representative page integration (HCI-CP-03 S5)', () => {
  it('submits with drag attempts paired across all four outcomes and answerList consistent with the screen', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    // 方案一：洗水壶 → 主线 minute 5（complete）
    dragTo('inst_plan_one', 'task_wash_kettle', { x: 60, y: 40 }, { x: 260, y: 160 });
    // 方案一：烧热水 → 并行线 minute 0（complete；块左缘落回分钟 0）
    dragTo('inst_plan_one', 'task_boil_water', { x: 120, y: 40 }, { x: 68, y: 240 });
    // 方案一：拿起吃早饭放回调色板（cancel）
    dragTo('inst_plan_one', 'task_breakfast', { x: 720, y: 40 }, { x: 700, y: 40 });
    // 方案一：拿起整理背包释放在空白带（outside_target）
    dragTo('inst_plan_one', 'task_pack_bag', { x: 620, y: 40 }, { x: 300, y: 95 });
    // 方案二：灌水 → 主线 minute 4（complete；两方案互不串用）
    dragTo('inst_plan_two', 'task_fill_thermos', { x: 540, y: 40 }, { x: 220, y: 160 });
    // 画面一致（提交前快照）：方案一 2 项放置、方案二 1 项
    expect(placedItemsIn('inst_plan_one')).toHaveLength(2);
    expect(placedItemsIn('inst_plan_two')).toHaveLength(1);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    // 任务级 L2 校验器通过（含 drag 配对状态机）
    expect(() => buildValidator()(mark)).not.toThrow();

    const operationList = mark.operationList as Array<Record<string, any>>;
    const dragStarts = operationList.filter(op => op.eventType === 'DRAG_START');
    const dragEnds = operationList.filter(op => op.eventType === 'DRAG_END');
    expect(dragStarts).toHaveLength(5);
    expect(dragEnds).toHaveLength(5);
    const outcomes = dragEnds.map(op => op.value.drag_outcome).sort();
    expect(outcomes).toEqual(['cancel', 'complete', 'complete', 'complete', 'outside_target']);
    dragEnds.forEach(op => {
      expect(op.value.metadata.actor).toBe('student');
    });

    // answerList 与画面同源：两方案各一条，方案一 2 项放置、方案二 1 项
    const answerList = mark.answerList as Array<{ targetElement: string; value: string }>;
    expect(answerList).toHaveLength(2);
    const planOne = JSON.parse(
      answerList.find(a => a.targetElement.includes('方案一'))!.value
    );
    const planTwo = JSON.parse(
      answerList.find(a => a.targetElement.includes('方案二'))!.value
    );
    expect(planOne.placements).toHaveLength(2);
    expect(planTwo.placements).toHaveLength(1);
    // 串行/并行事实：烧热水(并行线 0..10) 与洗水壶(主线 5..6) 时间重叠 → parallel
    expect(planOne.relationships).toEqual([{ aPlacementId: 'inst_plan_one_p1', bPlacementId: 'inst_plan_one_p2', kind: 'parallel' }]);
    // 页码与逻辑页 ID 分离
    expect(mark.pageNumber).toBe('1.01');
    expect(operationList.every(op => op.value.page_id === 'hci_timeline_plan_page')).toBe(true);
  });

  it('keeps plans independent across adjustments and resets before submission', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    // 两方案各自放置
    dragTo('inst_plan_one', 'task_wash_kettle', { x: 60, y: 40 }, { x: 260, y: 160 });
    dragTo('inst_plan_two', 'task_wash_kettle', { x: 60, y: 40 }, { x: 260, y: 160 });
    // 方案一重置：只影响方案一
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '重置方案 inst_plan_one' }));
    });
    expect(placedItemsIn('inst_plan_one')).toHaveLength(0);
    expect(placedItemsIn('inst_plan_two')).toHaveLength(1);

    // 方案二调整放置位置（再次拖动已放置条）
    const placedTwo = placedItemsIn('inst_plan_two')[0];
    dragTo('inst_plan_two', 'task_wash_kettle', { x: 260, y: 160 }, { x: 420, y: 240 }, placedTwo);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    expect(() => buildValidator()(captured.mark)).not.toThrow();
    const answerList = captured.mark.answerList as Array<{ targetElement: string; value: string }>;
    const planOne = JSON.parse(answerList.find(a => a.targetElement.includes('方案一'))!.value);
    const planTwo = JSON.parse(answerList.find(a => a.targetElement.includes('方案二'))!.value);
    expect(planOne.placements).toHaveLength(0);
    expect(planTwo.placements).toHaveLength(1);
    expect(planTwo.placements[0]).toMatchObject({
      itemId: 'task_wash_kettle',
      trackId: 'track_sub',
      startMinute: 9,
      durationMinutes: 1,
    });
  });

  it('allows submission without any placement (no required rule) and still records the empty structured plans', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '下一步' }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(() => buildValidator()(mark)).not.toThrow();
    const attempts = (mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(attempts).toHaveLength(1);
    expect(attempts[0].value.validation_status).toBe('success');
    expect(attempts[0].value.metadata.actor).toBe('student');
    const answerList = mark.answerList as Array<{ value: string }>;
    expect(answerList).toHaveLength(2);
    answerList.forEach(answer => {
      expect(JSON.parse(answer.value)).toEqual({ placements: [], relationships: [] });
    });
  });
});
