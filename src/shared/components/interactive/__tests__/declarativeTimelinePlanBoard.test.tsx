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
 * HCI-CP-03 S2：共享时间线方案编排板（hci.timeline.plan-board）。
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
  componentId: 'hci.timeline.plan-board',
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
