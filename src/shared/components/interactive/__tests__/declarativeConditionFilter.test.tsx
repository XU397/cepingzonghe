import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativeConditionFilter from '@shared/components/interactive/DeclarativeConditionFilter';
import type {
  InstanceDeclaration,
  PageDeclaration,
} from '@shared/assembly/types';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

/**
 * HCI-CP-04 S2：共享条件筛选组件（hci.filter.condition）。
 *
 * - 筛选条件材料与候选条目表格沿用 g4 Page10 语义：条件是任务材料展示，
 *   点亮/取消星标是学生的筛选结果选择（CHECKBOX_TOGGLE 整组前后快照）；
 * - 快照 { selectedItemIds } 与画面同源；多实例互不串用；
 * - disabled（提交等待窗口）：只读、零学生事件。
 */

const pageDeclaration: PageDeclaration = {
  pageId: 'filter_test_page',
  pageType: 'HCI_FILTER_TEST',
  order: 1,
  title: '筛选组件测试页',
  instances: [],
  facts: [],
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

const buildInstance = (overrides: Partial<InstanceDeclaration> = {}): InstanceDeclaration => ({
  instanceId: 'inst_filter',
  componentId: 'hci.filter.condition',
  fieldId: 'field_filter',
  questionText: '请选出符合条件的车次',
  filter: filterConfig,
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
          page_id: 'filter_test_page',
          page_type: 'HCI_FILTER_TEST',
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
  return { emit };
};

const renderFilter = (
  instance: InstanceDeclaration,
  options: { disabled?: boolean } = {}
) => {
  const traceLogger = buildTraceLoggerStub();
  render(
    <AssemblyPageProvider
      pageDeclaration={pageDeclaration}
      pageNumber="1.01"
      traceLogger={traceLogger as never}
      onValueChange={(instanceId, value) => {
        values[instanceId] = value;
      }}
    >
      <DeclarativeConditionFilter instance={instance} disabled={options.disabled || false} />
    </AssemblyPageProvider>
  );
  return traceLogger;
};

const starOf = (itemId: string, index = 0) =>
  screen.getAllByRole('button', { name: new RegExp(`选择条目 ${itemId}`) })[index];

const unstarOf = (itemId: string, index = 0) =>
  screen.getAllByRole('button', { name: new RegExp(`取消选择条目 ${itemId}`) })[index];

beforeEach(() => {
  operations = [];
  values = {};
});

describe('DeclarativeConditionFilter (hci.filter.condition, HCI-CP-04)', () => {
  it('renders condition materials, column headers and item rows', () => {
    renderFilter(buildInstance());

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
    renderFilter(buildInstance());
    expect(operations).toHaveLength(0);
    expect(values.inst_filter).toEqual({ selectedItemIds: [] });
  });

  it('records toggles with whole-set before/after snapshots and screen-consistent state', () => {
    renderFilter(buildInstance());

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
    const instanceA = buildInstance({ instanceId: 'inst_filter_a', fieldId: 'field_filter_a' });
    const instanceB = buildInstance({ instanceId: 'inst_filter_b', fieldId: 'field_filter_b' });
    render(
      <AssemblyPageProvider
        pageDeclaration={pageDeclaration}
        pageNumber="1.01"
        traceLogger={buildTraceLoggerStub() as never}
        onValueChange={(instanceId, value) => {
          values[instanceId] = value;
        }}
      >
        <DeclarativeConditionFilter instance={instanceA} />
        <DeclarativeConditionFilter instance={instanceB} />
      </AssemblyPageProvider>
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
    renderFilter(buildInstance(), { disabled: true });

    act(() => {
      fireEvent.click(starOf('train_d175'));
    });

    expect(operations).toHaveLength(0);
    expect(values.inst_filter).toEqual({ selectedItemIds: [] });
    expect(starOf('train_d175')).toHaveAttribute('aria-pressed', 'false');
    expect(starOf('train_d175')).toBeDisabled();
  });
});
