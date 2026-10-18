import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativeRouteMap, { type RouteMapCanvasProps } from '@shared/components/interactive/DeclarativeRouteMap';
import DeclarativeConditionFilter from '@shared/components/interactive/DeclarativeConditionFilter';
import DeclarativePricingKeyboard from '@shared/components/interactive/DeclarativePricingKeyboard';
import {
  DEFAULT_PRICING_KEYBOARD_LAYOUT,
  pricingCalcFieldId,
  pricingTotalFieldId,
  routeMileageFieldId,
  type InstanceDeclaration,
  type PageDeclaration,
} from '@shared/assembly/types';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

/**
 * HCI-CP-04 S2：三个共享机制组件（hci.map.route / hci.filter.condition /
 * hci.pricing.keyboard）。
 *
 * （三个机制合并为单测试文件：降低全量并行时的 jsdom 环境数量，
 *  缓解既有 banana 时敏用例的并行满载偶发——见票报告未解项。）
 *
 * - 地图路线：路线按钮切换当前查看（SELECT_ANSWER，重复点击如实记录）、
 *   分段里程标签随选中路线展示、可编辑路线在表格内填写里程（TEXT 合并粒度）；
 * - 条件筛选：条件材料与候选条目为任务材料（组件不计算匹配），点亮/取消
 *   星标是筛选结果选择（CHECKBOX_TOGGLE 整组前后快照）；
 * - 计价键盘：原键盘规则（按键追加、回车换行、无退格/清除、无重复去重或
 *   数值修正）；总价独立输入（保留 composition 语义）；
 * - 共同：快照与画面同源；多实例互不串用；disabled（提交等待窗口）只读、
 *   零学生事件；keyed-scope 外壳按 pageId::instanceId::组件@version 重挂。
 */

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

const filterConfig: NonNullable<InstanceDeclaration['filter']> = {
  columns: [
    { columnId: 'train_no', label: '车次' },
    { columnId: 'depart_arrive', label: '出发时间(到达时间)' },
    { columnId: 'duration', label: '乘车时长' },
  ],
  items: [
    {
      itemId: 'train_c769',
      displayName: 'C769',
      columnValues: {
        train_no: 'C769',
        depart_arrive: '11:15 → 12:58',
        duration: '1小时43分',
      },
    },
    {
      itemId: 'train_d175',
      displayName: 'D175',
      columnValues: {
        train_no: 'D175',
        depart_arrive: '12:36 → 14:06',
        duration: '1小时30分',
      },
    },
    {
      itemId: 'train_c751',
      displayName: 'C751',
      columnValues: {
        train_no: 'C751',
        depart_arrive: '14:38 → 16:25',
        duration: '1小时47分',
      },
    },
  ],
  conditions: ['出发时间在11时后', '3张车票为同一车次', '到达时间在18时30分前'],
};

interface TestPageContext {
  pageId: string;
  pageType: string;
}

const buildPage = ({ pageId, pageType }: TestPageContext): PageDeclaration => ({
  pageId,
  pageType,
  order: 1,
  title: '机制组件测试页',
  instances: [],
  facts: [],
});

const buildRouteInstance = (overrides: Partial<InstanceDeclaration> = {}): InstanceDeclaration => ({
  instanceId: 'inst_route',
  componentId: 'hci.map.route',
  fieldId: 'field_route',
  questionText: '查看路线并计算里程',
  routeMap: routeMapConfig,
  ...overrides,
});

const buildFilterInstance = (overrides: Partial<InstanceDeclaration> = {}): InstanceDeclaration => ({
  instanceId: 'inst_filter',
  componentId: 'hci.filter.condition',
  fieldId: 'field_filter',
  questionText: '请选出符合条件的车次',
  filter: filterConfig,
  ...overrides,
});

const buildPricingInstance = (overrides: Partial<InstanceDeclaration> = {}): InstanceDeclaration => ({
  instanceId: 'inst_pricing',
  componentId: 'hci.pricing.keyboard',
  fieldId: 'field_pricing',
  questionText: '列出计算过程并填写总票价',
  pricing: {},
  ...overrides,
});

let operations: Array<Record<string, any>> = [];
let values: Record<string, unknown> = {};

const buildTraceLoggerStub = (context: TestPageContext) => {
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
          page_id: context.pageId,
          page_type: context.pageType,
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

const renderMechanism = (
  children: React.ReactNode,
  context: TestPageContext = { pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' }
) => {
  const traceLogger = buildTraceLoggerStub(context);
  render(
    <AssemblyPageProvider
      pageDeclaration={buildPage(context)}
      pageNumber="1.01"
      traceLogger={traceLogger as never}
      onValueChange={(instanceId, value) => {
        values[instanceId] = value;
      }}
    >
      {children}
    </AssemblyPageProvider>
  );
  return traceLogger;
};

const routeButton = (routeId: string) =>
  screen.getByRole('button', { name: new RegExp(`选择路线 ${routeId}`) });

const mileageInput = (routeId: string) =>
  screen.getByLabelText(new RegExp(`填写路线 ${routeId} 的路程`)) as HTMLInputElement;

const starOf = (itemId: string, index = 0) =>
  screen.getAllByRole('button', { name: new RegExp(`选择条目 ${itemId}`) })[index];

const unstarOf = (itemId: string, index = 0) =>
  screen.getAllByRole('button', { name: new RegExp(`取消选择条目 ${itemId}`) })[index];

const keyButton = (key: string, index = 0) =>
  screen.getAllByRole('button', { name: `按键 ${key}` })[index];

const totalInput = () => screen.getByLabelText('总票价（元）') as HTMLInputElement;

const calcLines = () => screen.getAllByTestId('pricing-calc-line');

beforeEach(() => {
  operations = [];
  values = {};
});

describe('DeclarativeRouteMap (hci.map.route, HCI-CP-04)', () => {
  it('keeps selection, restored mileage and text capture owned by the shared mechanism with a custom canvas', () => {
    const renderCanvas = vi.fn(({ activeRoute, replayKey }: RouteMapCanvasProps) => (
      <div data-testid="custom-map-canvas">{activeRoute?.routeId}:{replayKey}</div>
    ));
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} initialMileages={{ route_1: '7.90' }} presentation={{ renderCanvas }} />);
    expect(operations).toHaveLength(0);
    expect(mileageInput('route_1')).toHaveValue(7.9);
    expect(screen.getByTestId('custom-map-canvas')).toHaveTextContent('route_1:0');
    fireEvent.click(routeButton('route_2'));
    fireEvent.click(routeButton('route_2'));
    expect(screen.getByTestId('custom-map-canvas')).toHaveTextContent('route_2:2');
    act(() => {
      fireEvent.focus(mileageInput('route_1'));
      fireEvent.change(mileageInput('route_1'), { target: { value: '8.10' } });
      fireEvent.blur(mileageInput('route_1'));
    });
    expect(operations.map(op => op.eventType)).toEqual(['SELECT_ANSWER', 'SELECT_ANSWER', 'TEXT_FOCUS', 'TEXT_CHANGE', 'TEXT_BLUR']);
    expect(operations.slice(0, 2).map(op => [op.value.value_before, op.value.value_after])).toEqual([['route_1', 'route_2'], ['route_2', 'route_2']]);
    expect(operations[4].value.field_id).toBe(routeMileageFieldId('field_route', 'route_1'));
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_2', mileages: { route_1: '8.10' } });
    expect(renderCanvas.mock.lastCall?.[0].baseLines).toHaveLength(3);
    expect(renderCanvas.mock.lastCall?.[0].disabled).toBe(false);
  });

  it('keeps a custom canvas locked with no answer or trace changes during submission', () => {
    const renderCanvas = vi.fn((_props: RouteMapCanvasProps) => <div data-testid="locked-map-canvas" />);
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} disabled presentation={{ renderCanvas }} />);
    fireEvent.click(routeButton('route_2'));
    fireEvent.change(mileageInput('route_1'), { target: { value: '9' } });
    expect(renderCanvas.mock.lastCall?.[0].disabled).toBe(true);
    expect(renderCanvas.mock.lastCall?.[0].replayKey).toBe(0);
    expect(operations).toHaveLength(0);
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_1', mileages: {} });
  });

  it('renders stations, route buttons, active-route mileage labels and the distance table', () => {
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} />);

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
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} />);
    expect(operations).toHaveLength(0);
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_1', mileages: {} });
  });

  it('records route selection as SELECT_ANSWER with before/after and updates highlight', () => {
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} />);

    act(() => {
      fireEvent.click(routeButton('route_2'));
    });

    const selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(1);
    expect(selects[0].value).toMatchObject({
      question_id: 'field_route',
      option_id: 'route_2',
      value_before: 'route_1',
      value_after: 'route_2',
    });
    expect(selects[0].value.metadata).toMatchObject({
      actor: 'student',
      source_instance_id: 'inst_route',
    });
    // 画面：路线 2 高亮，路线 1 分段标签被路线 2 的取代
    expect(routeButton('route_2')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('8.65km')).toBeInTheDocument();
    expect(screen.queryByText('4.26km')).not.toBeInTheDocument();
    // 快照与画面同源
    expect(values.inst_route).toEqual({ selectedRouteId: 'route_2', mileages: {} });
  });

  it('records repeated clicks on the same route honestly (value_before equals value_after)', () => {
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} />);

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

  it('captures mileage input through the text collector on the derived mileage field id', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} />);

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

  it('flushes pending mileage edits at page submit via registerFlush', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let flush: (() => void) | null = null;
      const traceLogger = buildTraceLoggerStub({
        pageId: 'mechanism_test_page',
        pageType: 'HCI_MECHANISM_TEST',
      });
      render(
        <AssemblyPageProvider
          pageDeclaration={buildPage({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' })}
          pageNumber="1.01"
          traceLogger={traceLogger as never}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativeRouteMap instance={buildRouteInstance()} />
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
    renderMechanism(
      <>
        <DeclarativeRouteMap instance={buildRouteInstance({ instanceId: 'inst_route_a', fieldId: 'field_route_a' })} />
        <DeclarativeRouteMap instance={buildRouteInstance({ instanceId: 'inst_route_b', fieldId: 'field_route_b' })} />
      </>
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
    renderMechanism(<DeclarativeRouteMap instance={buildRouteInstance()} disabled />);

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

describe('DeclarativeConditionFilter (hci.filter.condition, HCI-CP-04)', () => {
  it('renders condition materials, column headers and item rows', () => {
    renderMechanism(<DeclarativeConditionFilter instance={buildFilterInstance()} />);

    // 筛选条件材料（任务提供，仅展示）
    filterConfig.conditions!.forEach(condition => {
      expect(screen.getByText(condition)).toBeInTheDocument();
    });
    // 列头与条目值
    expect(screen.getByText('出发时间(到达时间)')).toBeInTheDocument();
    expect(screen.getByText('11:15 → 12:58')).toBeInTheDocument();
    expect(screen.getByText('1小时47分')).toBeInTheDocument();
    expect(starOf('train_d175')).toHaveAttribute('aria-pressed', 'false');
  });

  it('seeds the initial snapshot on mount without any student event', () => {
    renderMechanism(<DeclarativeConditionFilter instance={buildFilterInstance()} />);
    expect(operations).toHaveLength(0);
    expect(values.inst_filter).toEqual({ selectedItemIds: [] });
  });

  it('records toggles with whole-set before/after snapshots and screen-consistent state', () => {
    renderMechanism(<DeclarativeConditionFilter instance={buildFilterInstance()} />);

    act(() => {
      fireEvent.click(starOf('train_d175'));
    });
    act(() => {
      fireEvent.click(starOf('train_c751'));
    });

    let toggles = operations.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles).toHaveLength(2);
    expect(toggles[0].value).toMatchObject({
      question_id: 'field_filter',
      option_id: 'train_d175',
      value_before: [],
      value_after: ['train_d175'],
    });
    expect(toggles[1].value).toMatchObject({
      option_id: 'train_c751',
      value_before: ['train_d175'],
      value_after: ['train_d175', 'train_c751'],
    });
    toggles.forEach(toggle => {
      expect(toggle.value.metadata).toMatchObject({
        actor: 'student',
        source_instance_id: 'inst_filter',
      });
    });
    // 画面：两行点亮
    expect(starOf('train_d175')).toHaveAttribute('aria-pressed', 'true');
    expect(starOf('train_c751')).toHaveAttribute('aria-pressed', 'true');
    expect(values.inst_filter).toEqual({
      selectedItemIds: ['train_d175', 'train_c751'],
    });

    // 取消（边界路径）：整组快照回退，取消不解释为放弃
    act(() => {
      fireEvent.click(unstarOf('train_c751'));
    });
    toggles = operations.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles[2].value).toMatchObject({
      option_id: 'train_c751',
      value_before: ['train_d175', 'train_c751'],
      value_after: ['train_d175'],
    });
    expect(toggles[2].value.metadata).toMatchObject({ checked: false });
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_d175'] });
    expect(starOf('train_c751')).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps two filter instances independent', () => {
    renderMechanism(
      <>
        <DeclarativeConditionFilter instance={buildFilterInstance({ instanceId: 'inst_filter_a', fieldId: 'field_filter_a' })} />
        <DeclarativeConditionFilter instance={buildFilterInstance({ instanceId: 'inst_filter_b', fieldId: 'field_filter_b' })} />
      </>
    );

    act(() => {
      fireEvent.click(starOf('train_c769', 0));
      fireEvent.click(starOf('train_d175', 1));
    });

    expect(values.inst_filter_a).toEqual({ selectedItemIds: ['train_c769'] });
    expect(values.inst_filter_b).toEqual({ selectedItemIds: ['train_d175'] });
    const toggles = operations.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles.map(toggle => toggle.value.metadata.source_instance_id)).toEqual([
      'inst_filter_a',
      'inst_filter_b',
    ]);
  });

  it('locks toggling while disabled (submit-wait window)', () => {
    renderMechanism(<DeclarativeConditionFilter instance={buildFilterInstance()} disabled />);

    act(() => {
      fireEvent.click(starOf('train_d175'));
    });

    expect(operations).toHaveLength(0);
    expect(values.inst_filter).toEqual({ selectedItemIds: [] });
    expect(starOf('train_d175')).toHaveAttribute('aria-pressed', 'false');
    expect(starOf('train_d175')).toBeDisabled();
  });

  it('F1 single mode: selecting another item replaces and repeated clicks keep the selection (g4 Page11 semantics)', () => {
    renderMechanism(
      <DeclarativeConditionFilter
        instance={buildFilterInstance({ filter: { ...filterConfig, selectionMode: 'single' } })}
      />
    );

    // 首次点亮：SELECT_ANSWER value_before=null
    act(() => {
      fireEvent.click(starOf('train_d175'));
    });
    let selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(operations.filter(op => op.eventType === 'CHECKBOX_TOGGLE')).toHaveLength(0);
    expect(selects).toHaveLength(1);
    expect(selects[0].value).toMatchObject({
      question_id: 'field_filter',
      option_id: 'train_d175',
      value_before: null,
      value_after: 'train_d175',
    });
    expect(selects[0].value.metadata).toMatchObject({
      actor: 'student',
      source_instance_id: 'inst_filter',
    });
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_d175'] });

    // 改选另一条目：替换（value_before=train_d175 → value_after=train_c751）
    act(() => {
      fireEvent.click(starOf('train_c751'));
    });
    selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(2);
    expect(selects[1].value).toMatchObject({
      option_id: 'train_c751',
      value_before: 'train_d175',
      value_after: 'train_c751',
    });
    // 旧缺陷形态（多选退化）：两项同时选中并可提交数组两项——单选必须至多一项
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_c751'] });
    expect(starOf('train_d175')).toHaveAttribute('aria-pressed', 'false');
    expect(starOf('train_c751')).toHaveAttribute('aria-pressed', 'true');

    // 重复点击当前条目：保持选中（value_before=value_after，如实记录）
    act(() => {
      fireEvent.click(starOf('train_c751'));
    });
    selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(3);
    expect(selects[2].value).toMatchObject({
      option_id: 'train_c751',
      value_before: 'train_c751',
      value_after: 'train_c751',
    });
    // 旧缺陷形态：多选 toggle 重复点击会清空——单选保持
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_c751'] });
    expect(starOf('train_c751')).toHaveAttribute('aria-pressed', 'true');
  });

  it('F1 single mode: clicks are locked while disabled', () => {
    renderMechanism(
      <DeclarativeConditionFilter
        instance={buildFilterInstance({ filter: { ...filterConfig, selectionMode: 'single' } })}
        disabled
      />
    );

    act(() => {
      fireEvent.click(starOf('train_d175'));
    });

    expect(operations).toHaveLength(0);
    expect(values.inst_filter).toEqual({ selectedItemIds: [] });
  });
});

describe('DeclarativePricingKeyboard (hci.pricing.keyboard, HCI-CP-04)', () => {
  it('renders the original g4 keyboard layout with keys and total input', () => {
    renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);

    DEFAULT_PRICING_KEYBOARD_LAYOUT.forEach(row => {
      row.forEach(key => {
        expect(keyButton(key)).toBeInTheDocument();
      });
    });
    expect(totalInput()).toBeInTheDocument();
    expect(calcLines()).toHaveLength(1);
  });

  it('supports a custom keyboard layout from task config', () => {
    renderMechanism(
      <DeclarativePricingKeyboard
        instance={buildPricingInstance({ pricing: { layout: [['1', '+'], ['2', '↵']], totalLabel: '合计', unitLabel: '分' } })}
      />
    );

    expect(keyButton('1')).toBeInTheDocument();
    expect(keyButton('+')).toBeInTheDocument();
    expect(keyButton('2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '按键 0' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('合计（分）')).toBeInTheDocument();
  });

  it('seeds the initial snapshot on mount without any student event', () => {
    renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);
    expect(operations).toHaveLength(0);
    expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '' });
  });

  it('appends key presses, newline on enter and no invented correction (g4 rules)', () => {
    renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);

    // 原键盘规则：按键追加
    act(() => {
      fireEvent.click(keyButton('1'));
      fireEvent.click(keyButton('4'));
      fireEvent.click(keyButton('8'));
    });
    expect(calcLines()[0].textContent).toBe('148');

    // 回车换行（修正路径 = 另起一行）；空行展示占位提示（g4 语义）
    act(() => {
      fireEvent.click(keyButton('↵'));
    });
    expect(calcLines()).toHaveLength(2);
    expect(calcLines()[1].textContent).toBe('请在此处输入你的回答。');

    // 新行继续输入
    act(() => {
      fireEvent.click(keyButton('5'));
      fireEvent.click(keyButton('6'));
    });
    expect(calcLines()[1].textContent).toBe('56');

    // 无退格/清除键、无重复去重：连按两个小数点原样进入文本
    act(() => {
      fireEvent.click(keyButton('.'));
      fireEvent.click(keyButton('.'));
    });
    expect(calcLines()[1].textContent).toBe('56..');

    expect(values.inst_pricing).toEqual({ calculationProcess: '148\n56..', totalPrice: '' });
  });

  it('captures keyboard input as merged TEXT events on the derived calc field id', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let flush: (() => void) | null = null;
      const traceLogger = buildTraceLoggerStub({
        pageId: 'mechanism_test_page',
        pageType: 'HCI_MECHANISM_TEST',
      });
      render(
        <AssemblyPageProvider
          pageDeclaration={buildPage({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' })}
          pageNumber="1.01"
          traceLogger={traceLogger as never}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativePricingKeyboard instance={buildPricingInstance()} />
        </AssemblyPageProvider>
      );

      act(() => {
        fireEvent.click(keyButton('1'));
        fireEvent.click(keyButton('4'));
      });
      // 首次按键 = 键盘会话开始（TEXT_FOCUS）
      const calcField = pricingCalcFieldId('field_pricing');
      const focusEvents = operations.filter(op => op.eventType === 'TEXT_FOCUS');
      expect(focusEvents).toHaveLength(1);
      expect(focusEvents[0].value.field_id).toBe(calcField);
      expect(focusEvents[0].value.metadata).toMatchObject({ actor: 'student' });

      // 未到合并阈值/收尾：无 TEXT_CHANGE（合并粒度，不逐键上报）
      expect(operations.filter(op => op.eventType === 'TEXT_CHANGE')).toHaveLength(0);

      // 提交收尾补齐 TEXT_CHANGE + TEXT_BLUR
      act(() => {
        flush!();
      });
      const changes = operations.filter(op => op.eventType === 'TEXT_CHANGE');
      const blurs = operations.filter(op => op.eventType === 'TEXT_BLUR');
      expect(changes).toHaveLength(1);
      expect(changes[0].value).toMatchObject({ field_id: calcField, value_before: '' });
      expect(changes[0].value.metadata).toMatchObject({
        char_count_after: 2,
        flush_reason: 'submit',
      });
      expect(blurs).toHaveLength(1);
      expect(blurs[0].value).toMatchObject({ field_id: calcField, value_after: '14' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('captures total price input with composition semantics on the derived total field id', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);

      const input = totalInput();
      act(() => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: '352' } });
        fireEvent.blur(input);
      });

      const totalField = pricingTotalFieldId('field_pricing');
      const events = operations.filter(op => op.eventType.startsWith('TEXT_'));
      expect(events.map(op => op.eventType)).toEqual(['TEXT_FOCUS', 'TEXT_CHANGE', 'TEXT_BLUR']);
      events.forEach(event => {
        expect(event.value.field_id).toBe(totalField);
        expect(event.value.metadata).toMatchObject({
          actor: 'student',
          source_instance_id: 'inst_pricing',
        });
      });
      expect(events[2].value.value_after).toBe('352');
      expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '352' });
      expect(input.value).toBe('352');
    } finally {
      vi.useRealTimers();
    }
  });

  it('F2: keys pressed after a submit flush open a new session and the final blur carries the full text', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let flush: (() => void) | null = null;
      render(
        <AssemblyPageProvider
          pageDeclaration={buildPage({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' })}
          pageNumber="1.01"
          traceLogger={buildTraceLoggerStub({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' }) as never}
          onValueChange={(instanceId, value) => {
            values[instanceId] = value;
          }}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativePricingKeyboard instance={buildPricingInstance()} />
        </AssemblyPageProvider>
      );

      // 已有计算 "1" → 提交收尾（如 blocked 提交触发的 flushCollectors）
      act(() => {
        fireEvent.click(keyButton('1'));
      });
      act(() => {
        flush!();
      });
      // 续写 "2"（flush 闭合会话后继续按键）→ 再次提交收尾
      act(() => {
        fireEvent.click(keyButton('2'));
      });
      act(() => {
        flush!();
      });

      const calcField = pricingCalcFieldId('field_pricing');
      // 两个会话各自配对：TEXT_FOCUS×2 + TEXT_CHANGE×2 + TEXT_BLUR×2
      const focusEvents = operations.filter(op => op.eventType === 'TEXT_FOCUS');
      const changeEvents = operations.filter(op => op.eventType === 'TEXT_CHANGE');
      const blurEvents = operations.filter(op => op.eventType === 'TEXT_BLUR');
      expect(focusEvents).toHaveLength(2);
      expect(changeEvents).toHaveLength(2);
      expect(blurEvents).toHaveLength(2);
      // 旧缺陷形态：flush 后续写不再有 TEXT_BLUR——最终全文证据丢失
      expect(blurEvents.map(op => op.value.field_id)).toEqual([calcField, calcField]);
      // 第一会话收尾 "1"；第二会话以当前文本 "1" 开启、收尾全文 "12"
      expect(changeEvents[0].value).toMatchObject({ field_id: calcField, value_before: '' });
      expect(blurEvents[0].value.value_after).toBe('1');
      expect(focusEvents[1].value.value_before).toBe('1');
      expect(changeEvents[1].value).toMatchObject({ field_id: calcField, value_before: '1' });
      expect(blurEvents[1].value.value_after).toBe('12');
      expect(values.inst_pricing).toEqual({ calculationProcess: '12', totalPrice: '' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('F2: repeated flushes are idempotent (no duplicate closure events)', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let flush: (() => void) | null = null;
      render(
        <AssemblyPageProvider
          pageDeclaration={buildPage({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' })}
          pageNumber="1.01"
          traceLogger={buildTraceLoggerStub({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' }) as never}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativePricingKeyboard instance={buildPricingInstance()} />
        </AssemblyPageProvider>
      );

      act(() => {
        fireEvent.click(keyButton('7'));
      });
      act(() => {
        flush!();
      });
      const afterFirstFlush = operations.length;
      act(() => {
        flush!();
        flush!();
      });
      // 第二/三次 flush：无会话可闭合、无增量可上报——零新事件
      expect(operations).toHaveLength(afterFirstFlush);
    } finally {
      vi.useRealTimers();
    }
  });

  it('F2: total input typed after a flush also closes with a full-text blur', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let flush: (() => void) | null = null;
      render(
        <AssemblyPageProvider
          pageDeclaration={buildPage({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' })}
          pageNumber="1.01"
          traceLogger={buildTraceLoggerStub({ pageId: 'mechanism_test_page', pageType: 'HCI_MECHANISM_TEST' }) as never}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativePricingKeyboard instance={buildPricingInstance()} />
        </AssemblyPageProvider>
      );

      const input = totalInput();
      act(() => {
        fireEvent.focus(input);
        fireEvent.change(input, { target: { value: '35' } });
      });
      act(() => {
        flush!();
      });
      // flush 闭合后未重新聚焦就继续输入（无 focus 事件的输入路径）
      act(() => {
        fireEvent.change(input, { target: { value: '352' } });
      });
      act(() => {
        flush!();
      });

      const totalField = pricingTotalFieldId('field_pricing');
      const blurEvents = operations.filter(
        op => op.eventType === 'TEXT_BLUR' && op.value.field_id === totalField
      );
      expect(blurEvents).toHaveLength(2);
      expect(blurEvents[0].value.value_after).toBe('35');
      expect(blurEvents[1].value.value_after).toBe('352');
    } finally {
      vi.useRealTimers();
    }
  });

  it('F4: skips TEXT_CHANGE while composing in the total input (native-setter driven IME)', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);

      const input = totalInput();
      act(() => {
        fireEvent.focus(input);
      });

      // F4：直接赋值 input.value 再派发 input 事件无法驱动 React onChange
      // （value tracker 已同步）——必须用原生 value setter 绕过 tracker
      const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value'
      )!.set!;
      const composingEvent = new Event('input', { bubbles: true });
      Object.defineProperty(composingEvent, 'isComposing', { value: true });
      act(() => {
        nativeInputValueSetter.call(input, '35');
        input.dispatchEvent(composingEvent);
      });

      // composing 中：值与快照更新（IME 中间态进入画面/答案），但不落 TEXT_CHANGE
      expect(input.value).toBe('35');
      expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '35' });
      expect(operations.filter(op => op.eventType === 'TEXT_CHANGE')).toHaveLength(0);

      // 超 debounce 阈值仍零 TEXT_CHANGE（composition 抑制不依赖时间窗）
      act(() => {
        vi.advanceTimersByTime(2500);
      });
      expect(operations.filter(op => op.eventType === 'TEXT_CHANGE')).toHaveLength(0);

      // composition 结束后的最终值正常收尾（blur 补齐 TEXT_CHANGE + TEXT_BLUR）
      act(() => {
        fireEvent.change(input, { target: { value: '352' } });
        fireEvent.blur(input);
      });
      const changes = operations.filter(op => op.eventType === 'TEXT_CHANGE');
      const blurs = operations.filter(op => op.eventType === 'TEXT_BLUR');
      expect(changes).toHaveLength(1);
      expect(changes[0].value.metadata).toMatchObject({ flush_reason: 'blur' });
      expect(blurs).toHaveLength(1);
      expect(blurs[0].value.value_after).toBe('352');
      expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '352' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps two pricing instances independent', () => {
    renderMechanism(
      <>
        <DeclarativePricingKeyboard instance={buildPricingInstance({ instanceId: 'inst_pricing_a', fieldId: 'field_pricing_a' })} />
        <DeclarativePricingKeyboard instance={buildPricingInstance({ instanceId: 'inst_pricing_b', fieldId: 'field_pricing_b' })} />
      </>
    );

    act(() => {
      fireEvent.click(keyButton('1', 0));
      fireEvent.click(keyButton('9', 1));
    });

    expect(values.inst_pricing_a).toEqual({ calculationProcess: '1', totalPrice: '' });
    expect(values.inst_pricing_b).toEqual({ calculationProcess: '9', totalPrice: '' });
  });

  it('locks keys and total input while disabled (submit-wait window)', () => {
    renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} disabled />);

    act(() => {
      fireEvent.click(keyButton('1'));
      fireEvent.focus(totalInput());
      fireEvent.change(totalInput(), { target: { value: '352' } });
    });

    expect(operations).toHaveLength(0);
    expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '' });
    expect(keyButton('1')).toBeDisabled();
    expect(totalInput()).toBeDisabled();
  });
});

describe('呈现层恢复 props（HCI-CP-10：恢复首渲染种子化，默认 undefined 行为不变）', () => {
  it('ConditionFilter initialSelectedItemIds：恢复条目首渲染点亮、挂载快照含恢复值、零学生事件；后续取消整组快照从恢复值接续', () => {
    renderMechanism(
      <DeclarativeConditionFilter
        instance={buildFilterInstance()}
        initialSelectedItemIds={['train_c769', 'train_d175']}
      />
    );

    // 恢复条目首渲染点亮
    expect(unstarOf('train_c769')).toBeTruthy();
    expect(unstarOf('train_d175')).toBeTruthy();
    expect(starOf('train_c751')).toBeTruthy();
    // 恢复不是学生操作：零事件
    expect(operations).toHaveLength(0);
    // 挂载种子化快照含恢复值
    expect(values.inst_filter).toEqual({
      selectedItemIds: ['train_c769', 'train_d175'],
    });

    // 后续取消从恢复值接续（value_before=恢复整组）
    act(() => {
      fireEvent.click(unstarOf('train_d175'));
    });
    const toggle = operations.find(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggle.value.value_before).toEqual(['train_c769', 'train_d175']);
    expect(toggle.value.value_after).toEqual(['train_c769']);
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_c769'] });
  });

  it('ConditionFilter 默认（不传 props）行为不变：空选择起步、快照空', () => {
    renderMechanism(<DeclarativeConditionFilter instance={buildFilterInstance()} />);
    expect(values.inst_filter).toEqual({ selectedItemIds: [] });
    expect(operations).toHaveLength(0);
  });

  it('ConditionFilter single 模式 initialSelectedItemIds：恢复选中重复点击保持（before=after）', () => {
    renderMechanism(
      <DeclarativeConditionFilter
        instance={buildFilterInstance({ filter: { ...filterConfig, selectionMode: 'single' } })}
        initialSelectedItemIds={['train_d175']}
      />
    );
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_d175'] });
    expect(operations).toHaveLength(0);
    // 重复点击当前条目保持选中（单选无取消路径，如实记录）
    act(() => {
      fireEvent.click(starOf('train_d175'));
    });
    const select = operations.find(op => op.eventType === 'SELECT_ANSWER');
    expect(select.value.value_before).toBe('train_d175');
    expect(select.value.value_after).toBe('train_d175');
    expect(values.inst_filter).toEqual({ selectedItemIds: ['train_d175'] });
  });

  it('PricingKeyboard initialCalculation/initialTotal：恢复文本首渲染显示、挂载快照含恢复值、续写以恢复文本为基线', () => {
    renderMechanism(
      <DeclarativePricingKeyboard
        instance={buildPricingInstance()}
        initialCalculation={'148×2+56\n112÷2'}
        initialTotal="352"
      />
    );

    // 恢复文本首渲染显示（计算过程两行 + 总价）
    expect(calcLines().map(line => line.textContent)).toEqual(['148×2+56', '112÷2']);
    expect(totalInput().value).toBe('352');
    // 恢复不是学生操作：零事件
    expect(operations).toHaveLength(0);
    // 挂载种子化快照含恢复值
    expect(values.inst_pricing).toEqual({ calculationProcess: '148×2+56\n112÷2', totalPrice: '352' });

    // 续写以恢复文本为基线：首按键 TEXT_FOCUS 前值=恢复全文，追加进文本
    act(() => {
      fireEvent.click(keyButton('+'));
    });
    const focus = operations.find(op => op.eventType === 'TEXT_FOCUS');
    expect(focus.value.field_id).toBe(pricingCalcFieldId('field_pricing'));
    expect(focus.value.value_before).toBe('148×2+56\n112÷2');
    expect(calcLines().map(line => line.textContent)).toEqual(['148×2+56', '112÷2+']);
    expect(values.inst_pricing).toEqual({
      calculationProcess: '148×2+56\n112÷2+',
      totalPrice: '352',
    });
  });

  it('PricingKeyboard 默认（不传 props）行为不变：空文本起步、快照空', () => {
    renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);
    expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '' });
    expect(operations).toHaveLength(0);
  });
});

describe('呈现文案声明消费（HCI-CP-10 修复轮 F2：aria/标签模板可由任务声明显式覆盖，默认值保留）', () => {
  it('ConditionFilter 声明星标/列头 aria 模板：渲染与查询均用声明文案（点亮/取消双态 + {itemId} 插值）', () => {
    renderMechanism(
      <DeclarativeConditionFilter
        instance={buildFilterInstance({
          filter: {
            ...filterConfig,
            selectAriaLabel: '勾选 {itemId}',
            unselectAriaLabel: '取消勾选 {itemId}',
            selectionColumnAriaLabel: '标记列',
          },
        })}
      />
    );

    // 列头 aria 使用声明值
    expect(screen.getByText('车次').closest('table')!.querySelector('th[aria-label="标记列"]')).toBeTruthy();
    // 未点亮：声明点亮模板（{itemId} 已插值）
    const star = screen.getByRole('button', { name: '勾选 train_d175' });
    act(() => {
      fireEvent.click(star);
    });
    // 点亮后：声明取消模板
    expect(screen.getByRole('button', { name: '取消勾选 train_d175' })).toBeTruthy();
    // 共享默认文案不再出现（未被本实例消费）
    expect(screen.queryByRole('button', { name: '选择条目 train_d175' })).toBeNull();
  });

  it('ConditionFilter 未声明模板：保留共享默认文案（默认路径回归钉死）', () => {
    renderMechanism(<DeclarativeConditionFilter instance={buildFilterInstance()} />);
    expect(screen.getByRole('button', { name: '选择条目 train_d175' })).toBeTruthy();
    expect(
      screen.getByText('车次').closest('table')!.querySelector('th[aria-label="选择"]')
    ).toBeTruthy();
  });

  it('PricingKeyboard 声明按键 aria/占位/标签：渲染使用声明文案（{key} 插值）', () => {
    renderMechanism(
      <DeclarativePricingKeyboard
        instance={buildPricingInstance({
          pricing: {
            totalLabel: '合计',
            unitLabel: '分',
            keyAriaLabel: '输入键 {key}',
            calcPlaceholder: '请列出算式。',
          },
        })}
      />
    );

    expect(screen.getByLabelText('合计（分）')).toBeTruthy();
    expect(screen.getByRole('button', { name: '输入键 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '输入键 ↵' })).toBeTruthy();
    expect(screen.getByText('请列出算式。')).toBeTruthy();
    // 共享默认文案不再出现（未被本实例消费）
    expect(screen.queryByRole('button', { name: '按键 1' })).toBeNull();
    expect(screen.queryByLabelText('总票价（元）')).toBeNull();
  });

  it('PricingKeyboard 未声明模板：保留共享默认文案（默认路径回归钉死）', () => {
    renderMechanism(<DeclarativePricingKeyboard instance={buildPricingInstance()} />);
    expect(screen.getByRole('button', { name: '按键 1' })).toBeTruthy();
    expect(screen.getByText('请在此处输入你的回答。')).toBeTruthy();
  });
});
