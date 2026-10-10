import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativeTimelinePlanBoard from '@shared/components/interactive/DeclarativeTimelinePlanBoard';
import type { InstanceDeclaration, PageDeclaration } from '@shared/assembly/types';

/**
 * HCI-CP-03 S2：共享时间线方案编排板（hci.timeline.plan_board）。
 *
 * 公共几何契约（组件坐标系，px；jsdom 下容器 rect 为 0，client 坐标即板坐标）：
 * - 每分钟 40px，分钟 0 起点 x=40；活动条高 48；
 * - 调色板条带 y ∈ [0,80)，活动条 y ∈ [16,64)，自 x=40 起排布、间距 12：
 *   洗水壶 40..80 / 烧热水 92..492 / 灌水 504..584 / 整理背包 596..676 / 吃早饭 688..928；
 * - 轨道带：track_main y ∈ [120,200)、track_sub y ∈ [200,280)，放置条绘制于带顶 +16；
 * - 落点分钟按块左缘取整（round 到整分钟），不产生逐帧记录。
 */

const pageDeclaration: PageDeclaration = {
  pageId: 'timeline_component_page',
  pageType: 'HCI_TIMELINE_COMPONENT_TEST',
  order: 1,
  title: '时间线组件测试页',
  instances: [],
  facts: [],
};

/** 五项活动与轨道规则直接取自 g4 既有任务配置（AC01：不重新设计测评） */
const TIMELINE = {
  items: [
    { itemId: 'task_wash_kettle', label: '洗水壶', durationMinutes: 1, orderIndex: 1 },
    { itemId: 'task_boil_water', label: '烧热水', durationMinutes: 10, orderIndex: 2 },
    { itemId: 'task_fill_thermos', label: '灌水到保温杯', durationMinutes: 2, orderIndex: 3 },
    { itemId: 'task_pack_bag', label: '整理背包', durationMinutes: 2, orderIndex: 4 },
    { itemId: 'task_breakfast', label: '吃早饭', durationMinutes: 6, orderIndex: 5 },
  ],
  tracks: [
    { trackId: 'track_main', label: '主线' },
    { trackId: 'track_sub', label: '并行线' },
  ],
};

const buildInstance = (
  instanceId = 'inst_plan_one',
  fieldId = 'field_plan_one'
): InstanceDeclaration => ({
  instanceId,
  componentId: 'hci.timeline.plan_board',
  fieldId,
  questionText: '方案一：请拖动活动条安排时间',
  timeline: TIMELINE,
});

interface DragEventRecord {
  eventType: 'DRAG_START' | 'DRAG_END';
  value: Record<string, any>;
}

const buildTraceLoggerStub = () => {
  const dragEvents: DragEventRecord[] = [];
  const dragStart = vi.fn((options: Record<string, any>) => {
    const record: DragEventRecord = {
      eventType: 'DRAG_START',
      value: {
        drag_id: options.dragId,
        item_id: options.itemId,
        value_before: options.valueBefore,
        target_id: options.itemId,
        target_type: 'drag_item',
        metadata: { actor: 'student', source_instance_id: options.sourceInstanceId },
      },
    };
    dragEvents.push(record);
    return record;
  });
  const dragEnd = vi.fn((options: Record<string, any>) => {
    const record: DragEventRecord = {
      eventType: 'DRAG_END',
      value: {
        drag_id: options.dragId,
        item_id: options.itemId,
        drag_outcome: options.outcome,
        value_before: options.valueBefore,
        ...(options.targetInstanceId !== undefined
          ? { target_instance_id: options.targetInstanceId }
          : {}),
        ...(options.dropZoneId !== undefined ? { drop_zone_id: options.dropZoneId } : {}),
        ...(options.valueAfter !== undefined ? { value_after: options.valueAfter } : {}),
        target_id: options.itemId,
        target_type: 'drag_item',
        metadata: { actor: 'student', ...(options.metadata || {}) },
      },
    };
    dragEvents.push(record);
    return record;
  });
  return { dragStart, dragEnd, dragEvents };
};

let publishedValues: Array<{ instanceId: string; value: any }> = [];

const paletteItem = (itemId: string) =>
  screen.getByRole('button', { name: new RegExp(itemId) });

/** 按板坐标系驱动一次完整拖拽（pointer 序列） */
const driveDrag = (
  startEl: HTMLElement,
  from: { x: number; y: number },
  to: { x: number; y: number }
) => {
  act(() => {
    fireEvent.pointerDown(startEl, { pointerId: 7, clientX: from.x, clientY: from.y });
    fireEvent.pointerMove(startEl, { pointerId: 7, clientX: from.x + 40, clientY: from.y + 20 });
    fireEvent.pointerMove(startEl, { pointerId: 7, clientX: to.x - 10, clientY: to.y });
    fireEvent.pointerUp(startEl, { pointerId: 7, clientX: to.x, clientY: to.y });
  });
};

describe('DeclarativeTimelinePlanBoard drag outcomes (HCI-CP-03 S2)', () => {
  beforeEach(() => {
    publishedValues = [];
  });

  it('records a complete DRAG_START/DRAG_END pair and the structured placement when an item is dropped into a track', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    // 洗水壶 40..80：从条中部 (60,40) 拖到主线 (260,160)
    // 抓取偏移 (20,24) → 块左缘 240 → startMinute 5
    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 260, y: 160 });

    expect(loggerStub.dragEvents).toHaveLength(2);
    const [start, end] = loggerStub.dragEvents;
    expect(start.eventType).toBe('DRAG_START');
    expect(start.value.drag_id).toMatch(/^inst_plan_one_drag_\d+$/);
    expect(start.value.item_id).toBe('task_wash_kettle');
    expect(start.value.metadata.source_instance_id).toBe('inst_plan_one');
    expect(start.value.value_before).toEqual({ placements: [], relationships: [] });

    expect(end.eventType).toBe('DRAG_END');
    expect(end.value.drag_id).toBe(start.value.drag_id);
    expect(end.value.item_id).toBe('task_wash_kettle');
    expect(end.value.drag_outcome).toBe('complete');
    expect(end.value.target_instance_id).toBe('inst_plan_one');
    expect(end.value.value_before).toEqual({ placements: [], relationships: [] });
    expect(end.value.value_after).toEqual({
      placements: [
        {
          placementId: expect.stringMatching(/^inst_plan_one_p\d+$/),
          itemId: 'task_wash_kettle',
          trackId: 'track_main',
          startMinute: 5,
          durationMinutes: 1,
        },
      ],
      relationships: [],
    });

    // 单一状态源：画面出现已放置条，且同一快照发布到 Provider
    const placed = screen
      .getAllByRole('button', { name: /洗水壶/ })
      .find(el => el.dataset.timelinePlacement);
    expect(placed).toBeDefined();
    expect(placed!.dataset.timelinePlacement).toMatch(/^inst_plan_one_p\d+$/);
    expect(publishedValues.at(-1)).toEqual({
      instanceId: 'inst_plan_one',
      value: end.value.value_after,
    });
  });

  it('records cancel (attempt kept, answer unchanged) when a fresh palette item is dropped back on the palette', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    // 从调色板拿起烧热水再放回调色板空白区
    driveDrag(paletteItem('task_boil_water'), { x: 120, y: 40 }, { x: 700, y: 40 });

    expect(loggerStub.dragEvents).toHaveLength(2);
    const [start, end] = loggerStub.dragEvents;
    expect(start.eventType).toBe('DRAG_START');
    expect(end.value.drag_outcome).toBe('cancel');
    expect(end.value.drag_id).toBe(start.value.drag_id);
    expect(end.value.item_id).toBe('task_boil_water');
    expect('value_before' in end.value).toBe(true);
    expect('value_after' in end.value).toBe(false);
    // 未放置不改变答案
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
  });

  it('records outside_target with the drop zone id when released outside every valid zone', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    // 释放于调色板与轨道之间的空白带（y=95）
    driveDrag(paletteItem('task_fill_thermos'), { x: 540, y: 40 }, { x: 300, y: 95 });

    const [start, end] = loggerStub.dragEvents;
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drag_id).toBe(start.value.drag_id);
    expect(typeof end.value.drop_zone_id).toBe('string');
    expect(end.value.drop_zone_id.length).toBeGreaterThan(0);
    expect('value_after' in end.value).toBe(false);
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
  });

  it('records a complete adjustment with before/after snapshots when a placed item is repositioned', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    // 第一次放置：洗水壶 → 主线 minute 5（块 240..280, y 136..184）
    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 260, y: 160 });

    const placedBefore = screen.getAllByRole('button', { name: /洗水壶/ }).find(
      el => el.dataset.timelinePlacement
    )!;
    // 调整：从 (260,160) 拖到并行线 (300,240) → 块左缘 280 → minute 6, track_sub
    driveDrag(placedBefore, { x: 260, y: 160 }, { x: 300, y: 240 });

    const dragEnds = loggerStub.dragEvents.filter(e => e.eventType === 'DRAG_END');
    expect(dragEnds).toHaveLength(2);
    const adjustment = dragEnds[1];
    expect(adjustment.value.drag_outcome).toBe('complete');
    expect(adjustment.value.target_instance_id).toBe('inst_plan_one');
    expect(adjustment.value.value_before.placements).toHaveLength(1);
    expect(adjustment.value.value_before.placements[0]).toMatchObject({
      trackId: 'track_main',
      startMinute: 5,
    });
    expect(adjustment.value.value_after.placements).toHaveLength(1);
    expect(adjustment.value.value_after.placements[0]).toMatchObject({
      itemId: 'task_wash_kettle',
      trackId: 'track_sub',
      startMinute: 6,
      durationMinutes: 1,
    });
    // placementId 在调整后保持稳定（同一放置的移动，而非重建）
    expect(adjustment.value.value_after.placements[0].placementId).toBe(
      adjustment.value.value_before.placements[0].placementId
    );
  });

  it('removes a placement (complete) when a placed item is dragged back to the palette', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 260, y: 160 });
    const placed = screen.getAllByRole('button', { name: /洗水壶/ }).find(
      el => el.dataset.timelinePlacement
    )!;
    // 拖回调色板（明确移除，区别于取消）
    driveDrag(placed, { x: 260, y: 160 }, { x: 700, y: 40 });

    const dragEnds = loggerStub.dragEvents.filter(e => e.eventType === 'DRAG_END');
    expect(dragEnds).toHaveLength(2);
    const removal = dragEnds[1];
    expect(removal.value.drag_outcome).toBe('complete');
    expect(removal.value.value_before.placements).toHaveLength(1);
    expect(removal.value.value_after).toEqual({ placements: [], relationships: [] });
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
  });
});

describe('DeclarativeTimelinePlanBoard isolation, debounce and scope (HCI-CP-03 S3)', () => {
  it('keeps two plan instances fully isolated: drag ids, placements and resets do not cross', () => {
    const loggerStub = buildTraceLoggerStub();
    const planA = buildInstance('inst_plan_one', 'field_plan_one');
    const planB = buildInstance('inst_plan_two', 'field_plan_two');
    planB.questionText = '方案二：请拖动活动条安排时间';

    const boardA = () =>
      screen
        .getAllByRole('region')
        .find(el => el.dataset.declarativeInstance === 'inst_plan_one')!;
    const boardB = () =>
      screen
        .getAllByRole('region')
        .find(el => el.dataset.declarativeInstance === 'inst_plan_two')!;

    render(
      <AssemblyPageProvider
        pageDeclaration={{
          ...pageDeclaration,
          instances: [planA, planB],
        }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={planA} />
        <DeclarativeTimelinePlanBoard instance={planB} />
      </AssemblyPageProvider>
    );

    // 在方案一放置洗水壶（minute 5 主线）
    const itemInBoard = (board: HTMLElement, itemId: string) =>
      board.querySelector(`[data-timeline-item="${itemId}"]`) as HTMLElement;
    act(() => {
      fireEvent.pointerDown(itemInBoard(boardA(), 'task_wash_kettle'), {
        pointerId: 7,
        clientX: 60,
        clientY: 40,
      });
      fireEvent.pointerMove(itemInBoard(boardA(), 'task_wash_kettle'), {
        pointerId: 7,
        clientX: 250,
        clientY: 150,
      });
      fireEvent.pointerUp(itemInBoard(boardA(), 'task_wash_kettle'), {
        pointerId: 7,
        clientX: 260,
        clientY: 160,
      });
    });

    // 方案一有放置、方案二保持空
    expect(boardA().querySelectorAll('[data-timeline-placement]')).toHaveLength(1);
    expect(boardB().querySelectorAll('[data-timeline-placement]')).toHaveLength(0);
    const lastByInstance = (instanceId: string) =>
      publishedValues.filter(entry => entry.instanceId === instanceId).at(-1)?.value;
    expect(lastByInstance('inst_plan_one').placements).toHaveLength(1);
    expect(lastByInstance('inst_plan_two')).toEqual({ placements: [], relationships: [] });

    // 重置方案一不影响方案二（方案二无放置仍验证快照不被清写）
    const resetA = screen.getByRole('button', { name: '重置方案 inst_plan_one' });
    act(() => {
      fireEvent.click(resetA);
    });
    expect(boardA().querySelectorAll('[data-timeline-placement]')).toHaveLength(0);
    expect(lastByInstance('inst_plan_one')).toEqual({ placements: [], relationships: [] });
    expect(lastByInstance('inst_plan_two')).toEqual({ placements: [], relationships: [] });
    // 拖拽 ID 按实例前缀隔离
    expect(loggerStub.dragEvents[0].value.drag_id).toMatch(/^inst_plan_one_drag_1$/);
  });

  it('does not suppress rapid consecutive attempts: cancel then immediately start and complete again', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    // 同一 act 批内：取消一次，紧接着再次开始并完成（防抖不得吞掉再次开始/有效放置）
    act(() => {
      const wash = paletteItem('task_wash_kettle');
      fireEvent.pointerDown(wash, { pointerId: 7, clientX: 60, clientY: 40 });
      fireEvent.pointerMove(wash, { pointerId: 7, clientX: 200, clientY: 40 });
      fireEvent.pointerUp(wash, { pointerId: 7, clientX: 700, clientY: 40 });
      // 立即再次拿起并放入主线
      fireEvent.pointerDown(wash, { pointerId: 8, clientX: 60, clientY: 40 });
      fireEvent.pointerMove(wash, { pointerId: 8, clientX: 250, clientY: 150 });
      fireEvent.pointerUp(wash, { pointerId: 8, clientX: 260, clientY: 160 });
    });

    const outcomes = loggerStub.dragEvents.map(e => e.eventType + ':' + e.value.drag_outcome);
    expect(outcomes).toEqual([
      'DRAG_START:undefined',
      'DRAG_END:cancel',
      'DRAG_START:undefined',
      'DRAG_END:complete',
    ]);
    const ids = loggerStub.dragEvents.map(e => e.value.drag_id);
    expect(ids[0]).toBe(ids[1]);
    expect(ids[2]).toBe(ids[3]);
    expect(ids[0]).not.toBe(ids[2]);
    // 第二次尝试的放置生效
    expect(publishedValues.at(-1)?.value.placements).toHaveLength(1);
  });

  it('emits no per-frame events during pointer movement', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    const wash = paletteItem('task_wash_kettle');
    act(() => {
      fireEvent.pointerDown(wash, { pointerId: 7, clientX: 60, clientY: 40 });
      for (let i = 1; i <= 25; i += 1) {
        fireEvent.pointerMove(wash, {
          pointerId: 7,
          clientX: 60 + i * 8,
          clientY: 40 + i * 4,
        });
      }
      fireEvent.pointerUp(wash, { pointerId: 7, clientX: 260, clientY: 160 });
    });

    expect(loggerStub.dragEvents).toHaveLength(2);
    expect(loggerStub.dragStart).toHaveBeenCalledTimes(1);
    expect(loggerStub.dragEnd).toHaveBeenCalledTimes(1);
  });

  it('closes an open drag with cancel at collector flush so submissions keep pairing intact', () => {
    const loggerStub = buildTraceLoggerStub();
    const providerValueRef: { current: any } = { current: null };
    const FlushProbe = () => {
      // 通过 Provider 暴露的上下文读取 flushCollectors（公共缝隙）
      const { flushCollectors } = useAssemblyPage();
      providerValueRef.current = { flushCollectors };
      return null;
    };
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <FlushProbe />
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    act(() => {
      fireEvent.pointerDown(paletteItem('task_wash_kettle'), {
        pointerId: 7,
        clientX: 60,
        clientY: 40,
      });
    });
    expect(loggerStub.dragEvents).toHaveLength(1);
    act(() => {
      providerValueRef.current.flushCollectors();
    });
    expect(loggerStub.dragEvents).toHaveLength(2);
    expect(loggerStub.dragEvents[1].value.drag_outcome).toBe('cancel');
    expect(loggerStub.dragEvents[1].value.drag_id).toBe(loggerStub.dragEvents[0].value.drag_id);
  });

  it('closes an open drag with cancel on unmount', () => {
    const loggerStub = buildTraceLoggerStub();
    const view = render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={buildInstance()} />
      </AssemblyPageProvider>
    );

    act(() => {
      fireEvent.pointerDown(paletteItem('task_wash_kettle'), {
        pointerId: 7,
        clientX: 60,
        clientY: 40,
      });
    });
    view.unmount();
    expect(loggerStub.dragEvents).toHaveLength(2);
    expect(loggerStub.dragEvents[1].value.drag_outcome).toBe('cancel');
  });

  it('records exactly one pair per attempt under StrictMode double rendering', () => {
    const loggerStub = buildTraceLoggerStub();
    render(
      <React.StrictMode>
        <AssemblyPageProvider
          pageDeclaration={{ ...pageDeclaration, instances: [buildInstance()] }}
          pageNumber="1.01"
          traceLogger={loggerStub as never}
          onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
        >
          <DeclarativeTimelinePlanBoard instance={buildInstance()} />
        </AssemblyPageProvider>
      </React.StrictMode>
    );

    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 260, y: 160 });

    expect(loggerStub.dragEvents).toHaveLength(2);
    expect(loggerStub.dragEvents[1].value.drag_outcome).toBe('complete');
    expect(publishedValues.at(-1)?.value.placements).toHaveLength(1);
    // StrictMode 双渲染不产生重复的种子化值发布以外的副作用：无学生事件
    const studentEventCount = loggerStub.dragEvents.length;
    expect(studentEventCount).toBe(2);
  });

  it('remounts a fresh scope when the page identity changes (no cross-page placement leak)', () => {
    const loggerStub = buildTraceLoggerStub();
    const instance = buildInstance();
    const view = render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, pageId: 'timeline_page_a', instances: [instance] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={instance} />
      </AssemblyPageProvider>
    );

    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 260, y: 160 });
    expect(
      publishedValues.filter(entry => entry.instanceId === 'inst_plan_one').at(-1)?.value
        .placements
    ).toHaveLength(1);

    // 换页（同实例 ID）：keyed 重挂 → 全新方案会话，旧页放置不泄入新页
    view.rerender(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, pageId: 'timeline_page_b', instances: [instance] }}
        pageNumber="2.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={instance} />
      </AssemblyPageProvider>
    );

    expect(screen.queryAllByText(/已放置/)).toHaveLength(0);
    const afterRemount = publishedValues.at(-1);
    expect(afterRemount?.value).toEqual({ placements: [], relationships: [] });
  });
});

/**
 * HCI-CP-03 修复轮：F1 多指针重叠归属 / F2 二维区域命中 / F3 提交锁定基础。
 * 均为真实组件路径（真实 Provider + 真实编排板 + pointer 事件）。
 */
const renderBoardHarness = (
  instance: InstanceDeclaration = buildInstance(),
  loggerStub = buildTraceLoggerStub()
) => {
  publishedValues = [];
  render(
    <AssemblyPageProvider
      pageDeclaration={{ ...pageDeclaration, instances: [instance] }}
      pageNumber="1.01"
      traceLogger={loggerStub as never}
      onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
    >
      <DeclarativeTimelinePlanBoard instance={instance} />
    </AssemblyPageProvider>
  );
  return { loggerStub };
};

const boardRegion = (instanceId = 'inst_plan_one') =>
  screen.getAllByRole('region').find(el => el.dataset.declarativeInstance === instanceId)!;

/** 板根元素（pointermove/up/cancel/lostpointercapture 处理器挂载处） */
const boardSurface = (instanceId = 'inst_plan_one') =>
  boardRegion(instanceId).querySelector('[data-timeline-board]') as HTMLElement;

const placedCount = (instanceId = 'inst_plan_one') =>
  boardRegion(instanceId).querySelectorAll('[data-timeline-placement]').length;

describe('multi-pointer overlap ownership (HCI-CP-03 F1)', () => {
  it('ignores a second pointer down while an attempt is open, so the first attempt stays pairable', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    const wash = paletteItem('task_wash_kettle');
    const boil = paletteItem('task_boil_water');
    act(() => {
      // 指针 1 开始拖拽（未结束）
      fireEvent.pointerDown(wash, { pointerId: 11, clientX: 60, clientY: 40 });
      // 指针 2 重叠按下另一活动条（旧缺陷：无条件替换 activeDragRef → drag_1 永不闭合）
      fireEvent.pointerDown(boil, { pointerId: 22, clientX: 120, clientY: 40 });
      // 指针 2 的移动与抬起不得影响指针 1 的尝试
      fireEvent.pointerMove(boil, { pointerId: 22, clientX: 250, clientY: 150 });
      fireEvent.pointerUp(boil, { pointerId: 22, clientX: 260, clientY: 160 });
      // 指针 1 完成自己的尝试
      fireEvent.pointerMove(wash, { pointerId: 11, clientX: 250, clientY: 150 });
      fireEvent.pointerUp(wash, { pointerId: 11, clientX: 260, clientY: 160 });
    });

    // 仅一次尝试，且成对闭合；drag_1 不再悬空
    expect(loggerStub.dragEvents.map(e => e.eventType)).toEqual(['DRAG_START', 'DRAG_END']);
    expect(loggerStub.dragEvents[0].value.drag_id).toBe('inst_plan_one_drag_1');
    expect(loggerStub.dragEvents[1].value.drag_id).toBe('inst_plan_one_drag_1');
    expect(loggerStub.dragEvents[1].value.drag_outcome).toBe('complete');
    expect(loggerStub.dragEvents[1].value.item_id).toBe('task_wash_kettle');
    expect(publishedValues.at(-1)?.value.placements).toHaveLength(1);
  });

  it('a foreign pointer cannot end or hijack the active attempt (ownership on up/cancel)', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    const wash = paletteItem('task_wash_kettle');
    act(() => {
      fireEvent.pointerDown(wash, { pointerId: 11, clientX: 60, clientY: 40 });
    });
    // 异指针在有效轨道上抬起：不得产生任何 END（旧缺陷：pointer2 up 闭合了活动尝试）
    act(() => {
      fireEvent.pointerUp(boardSurface(), { pointerId: 99, clientX: 260, clientY: 160 });
    });
    expect(loggerStub.dragEvents).toHaveLength(1);
    // 归属指针抬起才闭合
    act(() => {
      fireEvent.pointerUp(boardSurface(), { pointerId: 11, clientX: 260, clientY: 160 });
    });
    expect(loggerStub.dragEvents).toHaveLength(2);
    expect(loggerStub.dragEvents[1].value.drag_outcome).toBe('complete');
  });

  it('closes the active attempt with cancel when the owning pointer loses capture', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    const wash = paletteItem('task_wash_kettle');
    act(() => {
      fireEvent.pointerDown(wash, { pointerId: 11, clientX: 60, clientY: 40 });
    });
    // 异指针的捕获丢失：不影响活动尝试
    act(() => {
      // jsdom 的 Event 无 pointerId（undefined ≠ 11 → 不匹配归属，忽略）
      fireEvent(
        boardSurface(),
        new Event('lostpointercapture', { bubbles: true }) as unknown as React.Event
      );
    });
    expect(loggerStub.dragEvents).toHaveLength(1);

    // 归属指针捕获丢失：以 cancel 收尾（尝试事实保留、答案不变）
    // jsdom 无法为 Event 附加 pointerId 构造参数，直接定义属性模拟归属指针事件
    act(() => {
      const event = new Event('lostpointercapture', { bubbles: true });
      Object.defineProperty(event, 'pointerId', { value: 11 });
      fireEvent(boardSurface(), event as unknown as React.Event);
    });
    expect(loggerStub.dragEvents).toHaveLength(2);
    expect(loggerStub.dragEvents[1].value.drag_outcome).toBe('cancel');
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
  });
});

describe('two-dimensional zone hit-testing (HCI-CP-03 F2)', () => {
  it('treats a release beyond the right board edge as outside_target with no invisible placement', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    // 板宽 1000：从调色板拖到 x=1200（y 落在主线带内）
    // 旧缺陷：hitTrack 只判 y → complete + 画面外不可见放置（块左缘 1160px）
    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 1200, y: 160 });

    const [start, end] = loggerStub.dragEvents;
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_outside_board');
    expect(end.value.drag_id).toBe(start.value.drag_id);
    // 答案不含不可见放置：快照与画面一致为空
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
    expect(placedCount()).toBe(0);
  });

  it('treats a release beyond the left board edge as outside_target even in the palette band', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    // x=-100 且 y 在调色板带内：不得误判为 cancel（旧缺陷：调色板命中缺横向边界）
    driveDrag(paletteItem('task_boil_water'), { x: 120, y: 40 }, { x: -100, y: 40 });

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_outside_board');
    expect('value_after' in end.value).toBe(false);
  });

  it('dragging a placed item out of board over the palette band keeps the placement (no phantom removal)', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 260, y: 160 });
    const placed = boardRegion().querySelector(
      '[data-timeline-placement]'
    ) as HTMLElement;
    // 已放置条拖到板外右侧（y 在调色板带）：不得按调色板移除处理
    driveDrag(placed, { x: 260, y: 160 }, { x: 1200, y: 40 });

    const end = loggerStub.dragEvents[3];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_outside_board');
    // 放置保持（区域外结束不改变答案）
    expect(publishedValues.at(-1)?.value.placements).toHaveLength(1);
    expect(placedCount()).toBe(1);
  });

  it('keeps in-board void releases as zone_board_void', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    // 板内空白带（调色板与主线之间）仍是 board_void，非越界
    driveDrag(paletteItem('task_fill_thermos'), { x: 540, y: 40 }, { x: 500, y: 95 });
    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_board_void');
  });
});

describe('actual DOM size drives hit-testing (HCI-CP-03 R2a)', () => {
  /** 覆盖板元素的 getBoundingClientRect：模拟真实渲染宽度（jsdom 默认全 0） */
  const mockBoardRect = (width: number, height = 280) => {
    const board = boardSurface();
    board.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: width,
        bottom: height,
        width,
        height,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  };

  it('accepts an in-board drop on a wide board beyond the logical width', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);
    // 真实宽板：渲染宽 1156px > 逻辑宽 1000px。
    // 旧缺陷：静态 geometry.boardWidth 判定 → 板内合法点 (1050,160) 被误拒
    mockBoardRect(1156);

    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 1070, y: 160 });

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('complete');
    expect(end.value.target_instance_id).toBe('inst_plan_one');
    expect(publishedValues.at(-1)?.value.placements).toHaveLength(1);
    expect(placedCount()).toBe(1);
  });

  it('rejects a drop beyond the actually rendered width on a narrow board', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);
    // 真实窄板：渲染宽 776px < 逻辑宽 1000px。
    // 旧缺陷：静态判定放行 → 板外点 (850,160) 记 complete 且块左缘 840px 不可见
    mockBoardRect(776);

    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 850, y: 160 });

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_outside_board');
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
    expect(placedCount()).toBe(0);
  });
});

describe('post-snap block visibility (HCI-CP-03 R2b)', () => {
  it('rejects a placement whose snapped block would be entirely beyond the board edge', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    // 抓取偏移 1px（指针在块左缘附近，合法抓取），释放于板内最右缘 (999,160)：
    // 块左缘 998 → 吸附 minute 24 → 渲染 left=1000 → 整块被 overflow:hidden 裁掉
    const wash = paletteItem('task_wash_kettle');
    act(() => {
      fireEvent.pointerDown(wash, { pointerId: 7, clientX: 41, clientY: 40 });
      fireEvent.pointerMove(wash, { pointerId: 7, clientX: 900, clientY: 150 });
      fireEvent.pointerUp(boardSurface(), { pointerId: 7, clientX: 999, clientY: 160 });
    });

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_track_beyond_edge');
    // 答案不含整块不可见放置
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
    expect(placedCount()).toBe(0);
  });

  it('still accepts a partially visible placement near the right edge (offset grabs the block body)', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);

    // 抓取偏移 20px（块中部），释放 (999,160)：块左缘 979 → minute 23 →
    // 渲染 left=960 < 1000 → 部分可见的合法放置不拒绝
    driveDrag(paletteItem('task_wash_kettle'), { x: 60, y: 40 }, { x: 999, y: 160 });

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('complete');
    expect(end.value.value_after.placements[0]).toMatchObject({ startMinute: 23 });
    expect(placedCount()).toBe(1);
  });
});

describe('unified padding-box coordinate system (HCI-CP-03 R3)', () => {
  /**
   * 模拟真实带边框板面：rect 为 border-box，clientWidth/Height 为 padding-box
   * （绝对定位子元素的坐标原点与 overflow 裁剪边界），clientLeft/Top 为边框宽。
   * 复现 Chrome 实测形态：1001/1002px 板吸附 left=1000 实际可见 0px 仍被
   * 旧实现（border-box 宽 vs CSS left 比较）误收为 complete。
   */
  const mockBorderedBoard = (borderBoxWidth: number) => {
    const board = boardSurface();
    const border = 1;
    board.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: borderBoxWidth,
        bottom: 280,
        width: borderBoxWidth,
        height: 280,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
    Object.defineProperty(board, 'clientWidth', {
      configurable: true,
      get: () => borderBoxWidth - 2 * border,
    });
    Object.defineProperty(board, 'clientHeight', {
      configurable: true,
      get: () => 280 - 2 * border,
    });
    Object.defineProperty(board, 'clientLeft', { configurable: true, get: () => border });
    Object.defineProperty(board, 'clientTop', { configurable: true, get: () => border });
  };

  /** 抓取偏移 0px（指针贴块左缘，经 clientLeft 原点归一后在块左缘上），释放于板右缘内侧 */
  const dragNearRightEdge = (upClientX: number) => {
    const wash = paletteItem('task_wash_kettle');
    act(() => {
      fireEvent.pointerDown(wash, { pointerId: 7, clientX: 41, clientY: 40 });
      fireEvent.pointerMove(wash, { pointerId: 7, clientX: 900, clientY: 150 });
      fireEvent.pointerUp(boardSurface(), { pointerId: 7, clientX: upClientX, clientY: 160 });
    });
  };

  it.each([
    [1001, '1001px 板：clientWidth 999，吸附 left=1000 → 可见 -1px，拒绝'],
    [1002, '1002px 板：clientWidth 1000，吸附 left=1000 → 可见 0px，拒绝'],
  ])('rejects a zero-visibility snapped placement on a %s', borderBoxWidth => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);
    mockBorderedBoard(borderBoxWidth);

    dragNearRightEdge(1000);

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_track_beyond_edge');
    // 答案不含零可见放置
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });
    expect(placedCount()).toBe(0);
  });

  it('accepts a 1px-visible placement on a 1003px board (clientWidth 1001)', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);
    mockBorderedBoard(1003);

    dragNearRightEdge(1000);

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('complete');
    expect(end.value.value_after.placements[0]).toMatchObject({ startMinute: 24 });
    expect(placedCount()).toBe(1);
  });

  it('keeps the rect-only fallback behaviour for the logical 1000px board (zero visibility)', () => {
    const loggerStub = buildTraceLoggerStub();
    renderBoardHarness(buildInstance(), loggerStub);
    // 仅 rect 覆盖（jsdom 布局缺失回退路径）：1000px 板吸附 left=1000 拒绝
    const board = boardSurface();
    board.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        right: 1000,
        bottom: 280,
        width: 1000,
        height: 280,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;

    const wash = paletteItem('task_wash_kettle');
    act(() => {
      fireEvent.pointerDown(wash, { pointerId: 7, clientX: 41, clientY: 40 });
      fireEvent.pointerMove(wash, { pointerId: 7, clientX: 900, clientY: 150 });
      fireEvent.pointerUp(boardSurface(), { pointerId: 7, clientX: 999, clientY: 160 });
    });

    const end = loggerStub.dragEvents[1];
    expect(end.value.drag_outcome).toBe('outside_target');
    expect(end.value.drop_zone_id).toBe('zone_track_beyond_edge');
    expect(placedCount()).toBe(0);
  });
});

describe('submission lock at component level (HCI-CP-03 F3 basis)', () => {
  it('ignores drag start and reset while disabled (submit-wait window)', () => {
    const loggerStub = buildTraceLoggerStub();
    publishedValues = [];
    const instance = buildInstance();
    render(
      <AssemblyPageProvider
        pageDeclaration={{ ...pageDeclaration, instances: [instance] }}
        pageNumber="1.01"
        traceLogger={loggerStub as never}
        onValueChange={(instanceId, value) => publishedValues.push({ instanceId, value })}
      >
        <DeclarativeTimelinePlanBoard instance={instance} disabled />
      </AssemblyPageProvider>
    );

    act(() => {
      fireEvent.pointerDown(paletteItem('task_wash_kettle'), {
        pointerId: 11,
        clientX: 60,
        clientY: 40,
      });
      fireEvent.pointerUp(boardSurface(), { pointerId: 11, clientX: 260, clientY: 160 });
    });
    expect(loggerStub.dragEvents).toHaveLength(0);
    expect(publishedValues.at(-1)?.value).toEqual({ placements: [], relationships: [] });

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '重置方案 inst_plan_one' }));
    });
    // 禁用期间重置不产生变化（快照保持种子态）
    expect(placedCount()).toBe(0);
    expect(loggerStub.dragEvents).toHaveLength(0);
  });
});
