import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativeRouteMap from '@shared/components/interactive/DeclarativeRouteMap';
import {
  routeMileageFieldId,
  type InstanceDeclaration,
  type PageDeclaration,
} from '@shared/assembly/types';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

/**
 * HCI-CP-04 S2：共享地图路线选择组件（hci.map.route）。
 *
 * - 站点/路线/里程展示与选择关系沿用 g4 Page05 语义：路线按钮切换当前
 *   查看（SELECT_ANSWER，重复点击如实记录）、分段里程标签随选中路线
 *   展示、可编辑路线在表格内填写里程（TEXT 合并粒度）；
 * - 快照 { selectedRouteId, mileages } 与画面同源；多实例互不串用；
 * - disabled（提交等待窗口）：只读、零学生事件。
 */

const buildPage = (pageId: string): PageDeclaration => ({
  pageId,
  pageType: 'HCI_ROUTE_MAP_TEST',
  order: 1,
  title: '地图组件测试页',
  instances: [],
  facts: [],
});

const routeMapConfig: NonNullable<InstanceDeclaration['routeMap']> = {
  stations: [
    { stationId: 'north', name: '北站', x: 10, y: 15, isCore: true },
    { stationId: 'mid', name: '中途站', x: 30, y: 30 },
    { stationId: 'home', name: '家', x: 50, y: 50, isCore: true },
  ],
  routes: [
    {
      routeId: 'route_1',
      name: '路线 1',
      color: '#F59E0B',
      path: ['north', 'mid', 'home'],
      segments: [4.26, 3.64],
      totalDistance: 7.9,
      mileageEditable: true,
    },
    {
      routeId: 'route_2',
      name: '路线 2',
      path: ['north', 'home'],
      segments: [8.65],
      totalDistance: 8.65,
    },
  ],
};

const buildInstance = (overrides: Partial<InstanceDeclaration> = {}): InstanceDeclaration => ({
  instanceId: 'inst_route',
  componentId: 'hci.map.route',
  fieldId: 'field_route',
  questionText: '查看路线并计算里程',
  routeMap: routeMapConfig,
  ...overrides,
});

let operations: Array<Record<string, any>> = [];
let values: Record<string, unknown> = {};

const buildTraceLoggerStub = () => {
  const emit = vi.fn(
    (
      eventType: string,
      patch: Partial<TraceOperationDraft['value']>,
      emitOptions: { targetId: string; targetType: string; metadata?: Record<string, unknown> }
    ) => {
      const operation = {
        targetElement: `P1.01_${emitOptions.targetId}`,
        eventType,
        value: {
          trace_id: `trace_${operations.length + 1}`,
          page_id: 'route_map_test_page',
          page_type: 'HCI_ROUTE_MAP_TEST',
          target_id: emitOptions.targetId,
          target_type: emitOptions.targetType,
          ...patch,
          metadata: { ...(emitOptions.metadata || {}) },
        },
        time: '2026-10-10T10:00:00.000+08:00',
      };
      operations.push(operation);
      return operation;
    }
  );
  return {
    emit,
    textFocus: vi.fn(
      (fieldId: string, valueBefore: unknown, metadata: Record<string, unknown> = {}) =>
        emit('TEXT_FOCUS', { field_id: fieldId, value_before: String(valueBefore ?? '') }, {
          targetId: fieldId,
          targetType: 'text',
          metadata,
        })
    ),
    textChange: vi.fn(
      (fieldId: string, before: string, after: string, metadata: Record<string, unknown>) =>
        emit('TEXT_CHANGE', { field_id: fieldId, value_before: before }, {
          targetId: fieldId,
          targetType: 'text',
          metadata: { char_count_after: after.length, ...metadata },
        })
    ),
    textBlur: vi.fn(
      (fieldId: string, before: string, after: string, metadata: Record<string, unknown>) =>
        emit('TEXT_BLUR', { field_id: fieldId, value_before: before, value_after: after }, {
          targetId: fieldId,
          targetType: 'text',
          metadata,
        })
    ),
    selectAnswer: vi.fn((options: Record<string, any>) =>
      emit(
        'SELECT_ANSWER',
        {
          question_id: options.questionId,
          option_id: options.optionId,
          value_before: options.valueBefore ?? null,
          value_after: options.optionId,
        },
        {
          targetId: options.targetId,
          targetType: 'radio',
          metadata: { option_text: options.optionText, ...(options.metadata || {}) },
        }
      )
    ),
  };
};

type TraceLoggerStub = ReturnType<typeof buildTraceLoggerStub>;

const FlushBridge = ({ onReady }: { onReady: (flush: () => void) => void }) => {
  const { flushCollectors } = useAssemblyPage();
  onReady(flushCollectors);
  return null;
};

const renderRouteMap = (
  instance: InstanceDeclaration,
  options: { disabled?: boolean; traceLogger?: TraceLoggerStub | null; pageId?: string } = {}
) => {
  const traceLogger = options.traceLogger === undefined ? buildTraceLoggerStub() : options.traceLogger;
  const view = render(
    <AssemblyPageProvider
      pageDeclaration={buildPage(options.pageId || 'route_map_test_page')}
      pageNumber="1.01"
      traceLogger={traceLogger as never}
      onValueChange={(instanceId, value) => {
        values[instanceId] = value;
      }}
    >
      <DeclarativeRouteMap instance={instance} disabled={options.disabled || false} />
    </AssemblyPageProvider>
  );
  return { view, traceLogger };
};

const routeButton = (routeId: string) =>
  screen.getByRole('button', { name: new RegExp(`选择路线 ${routeId}`) });

const mileageInput = (routeId: string) =>
  screen.getByLabelText(new RegExp(`填写路线 ${routeId} 的路程`)) as HTMLInputElement;

beforeEach(() => {
  operations = [];
  values = {};
});

describe('DeclarativeRouteMap (hci.map.route, HCI-CP-04)', () => {
  it('renders stations, route buttons, active-route mileage labels and the distance table', () => {
    renderRouteMap(buildInstance());

    // 路线按钮齐全，初始选中第一条路线（g4 语义：默认 ROUTES[0]）
    expect(routeButton('route_1')).toHaveAttribute('aria-pressed', 'true');
    expect(routeButton('route_2')).toHaveAttribute('aria-pressed', 'false');

    // 站点渲染（核心站带名称标签）
    expect(screen.getByText('北站')).toBeInTheDocument();
    expect(screen.getByText('家')).toBeInTheDocument();

    // 选中路线的分段里程标签展示（任务材料）
    expect(screen.getByText('4.26km')).toBeInTheDocument();
    expect(screen.getByText('3.64km')).toBeInTheDocument();
    // 未选中路线的分段里程不展示（g4：仅活动路线展示分段标签）
    expect(screen.queryByText('8.65km')).not.toBeInTheDocument();

    // 里程表格：可编辑路线是输入框，非可编辑路线展示全程里程
    expect(mileageInput('route_1')).toBeInTheDocument();
    expect(screen.getByText('8.65')).toBeInTheDocument();
  });

  it('seeds the initial snapshot on mount without any student event', () => {
    renderRouteMap(buildInstance());
    expect(operations).toHaveLength(0);
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_1', mileages: {} });
  });

  it('records route selection as SELECT_ANSWER with before/after and updates highlight', () => {
    const { traceLogger } = renderRouteMap(buildInstance());

    act(() => {
      fireEvent.click(routeButton('route_2'));
    });

    expect(traceLogger.selectAnswer).toHaveBeenCalledTimes(1);
    const selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(1);
    expect(selects[0].value).toMatchObject({
      question_id: 'field_route',
      option_id: 'route_2',
      value_before: 'route_1',
      value_after: 'route_2',
    });
    expect(selects[0].value.metadata).toMatchObject({ actor: 'student', source_instance_id: 'inst_route' });
    // 画面：路线 2 高亮，路线 1 分段标签被路线 2 的取代
    expect(routeButton('route_2')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('8.65km')).toBeInTheDocument();
    expect(screen.queryByText('4.26km')).not.toBeInTheDocument();
    // 快照与画面同源
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_2', mileages: {} });
  });

  it('records repeated clicks on the same route honestly (value_before equals value_after)', () => {
    renderRouteMap(buildInstance());

    act(() => {
      fireEvent.click(routeButton('route_1'));
    });

    const selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(1);
    expect(selects[0].value).toMatchObject({
      option_id: 'route_1',
      value_before: 'route_1',
      value_after: 'route_1',
    });
  });

  it('captures mileage input through the text collector on the derived mileage field id', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderRouteMap(buildInstance());

      const input = mileageInput('route_1');
      act(() => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: '7.9' } });
        fireEvent.blur(input);
      });

      const mileageField = routeMileageFieldId('field_route', 'route_1');
      const textEvents = operations.filter(op => op.eventType.startsWith('TEXT_'));
      expect(textEvents.map(op => op.eventType)).toEqual([
        'TEXT_FOCUS',
        'TEXT_CHANGE',
        'TEXT_BLUR',
      ]);
      expect(textEvents[0].value.field_id).toBe(mileageField);
      expect(textEvents[1].value).toMatchObject({ field_id: mileageField, value_before: '' });
      expect(textEvents[1].value.metadata).toMatchObject({
        actor: 'student',
        source_instance_id: 'inst_route',
        flush_reason: 'blur',
      });
      expect(textEvents[2].value).toMatchObject({ field_id: mileageField, value_after: '7.9' });

      // 快照与画面一致
      expect(values.inst_route).toEqual({
        selectedRouteId: 'route_1',
        mileages: { route_1: '7.9' },
      });
      expect(input.value).toBe('7.9');
    } finally {
      vi.useRealTimers();
    }
  });

  it('flushes pending mileage edits at page submit via registerFlush', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let flush: (() => void) | null = null;
      const traceLogger = buildTraceLoggerStub();
      render(
        <AssemblyPageProvider
          pageDeclaration={buildPage('route_map_test_page')}
          pageNumber="1.01"
          traceLogger={traceLogger as never}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativeRouteMap instance={buildInstance()} />
        </AssemblyPageProvider>
      );

      const input = mileageInput('route_1');
      act(() => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: '8' } });
      });
      // 未 blur、未到 debounce 窗口：提交收尾必须补齐 TEXT_CHANGE/TEXT_BLUR
      expect(operations.filter(op => op.eventType === 'TEXT_CHANGE')).toHaveLength(0);
      act(() => {
        flush!();
      });
      const flushed = operations.filter(op => op.eventType.startsWith('TEXT_'));
      expect(flushed.map(op => op.eventType)).toEqual(['TEXT_FOCUS', 'TEXT_CHANGE', 'TEXT_BLUR']);
      expect(flushed[1].value.metadata).toMatchObject({ flush_reason: 'submit' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps two map instances independent (selection and mileages)', () => {
    const instanceA = buildInstance({ instanceId: 'inst_route_a', fieldId: 'field_route_a' });
    const instanceB = buildInstance({ instanceId: 'inst_route_b', fieldId: 'field_route_b' });
    const traceLogger = buildTraceLoggerStub();
    render(
      <AssemblyPageProvider
        pageDeclaration={buildPage('route_map_test_page')}
        pageNumber="1.01"
        traceLogger={traceLogger as never}
        onValueChange={(instanceId, value) => {
          values[instanceId] = value;
        }}
      >
        <DeclarativeRouteMap instance={instanceA} />
        <DeclarativeRouteMap instance={instanceB} />
      </AssemblyPageProvider>
    );

    const buttonB2 = screen.getAllByRole('button', { name: /选择路线 route_2/ })[1];
    act(() => {
      fireEvent.click(buttonB2);
    });
    // 实例 B 改选，实例 A 保持初始
    expect(values.inst_route_a).toEqual({ selectedRouteId: 'route_1', mileages: {} });
    expect(values.inst_route_b).toEqual({ selectedRouteId: 'route_2', mileages: {} });
    const selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects[0].value.metadata.source_instance_id).toBe('inst_route_b');
  });

  it('locks route selection and mileage input while disabled (submit-wait window)', () => {
    renderRouteMap(buildInstance(), { disabled: true });

    act(() => {
      fireEvent.click(routeButton('route_2'));
      fireEvent.focus(mileageInput('route_1'));
      fireEvent.change(mileageInput('route_1'), { target: { value: '7.9' } });
    });

    expect(operations).toHaveLength(0);
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_1', mileages: {} });
    expect(routeButton('route_1')).toHaveAttribute('aria-pressed', 'true');
    // 锁定语义：输入框 disabled（DOM 层不可交互），组件层忽略任何事件
    expect(mileageInput('route_1')).toBeDisabled();
  });
});
