import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativePricingKeyboard from '@shared/components/interactive/DeclarativePricingKeyboard';
import {
  DEFAULT_PRICING_KEYBOARD_LAYOUT,
  pricingCalcFieldId,
  pricingTotalFieldId,
  type InstanceDeclaration,
  type PageDeclaration,
} from '@shared/assembly/types';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

/**
 * HCI-CP-04 S2：共享计价键盘组件（hci.pricing.keyboard）。
 *
 * - 原键盘规则（g4 Page11）：按键追加字符、回车换行、无退格/清除键、
 *   无重复按键去重或数值修正；总价在独立输入框填写（保留输入法
 *   composition 语义）；
 * - 计算过程/总价 TEXT 事件走派生字段 ID，合并粒度采集；
 * - 快照 { calculationProcess, totalPrice } 与画面同源；多实例互不串用；
 * - disabled（提交等待窗口）：键盘与总价输入锁定、零学生事件。
 */

const pageDeclaration: PageDeclaration = {
  pageId: 'pricing_test_page',
  pageType: 'HCI_PRICING_TEST',
  order: 1,
  title: '计价键盘测试页',
  instances: [],
  facts: [],
};

const buildInstance = (overrides: Partial<InstanceDeclaration> = {}): InstanceDeclaration => ({
  instanceId: 'inst_pricing',
  componentId: 'hci.pricing.keyboard',
  fieldId: 'field_pricing',
  questionText: '列出计算过程并填写总票价',
  pricing: {},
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
          page_id: 'pricing_test_page',
          page_type: 'HCI_PRICING_TEST',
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
  };
};

const FlushBridge = ({ onReady }: { onReady: (flush: () => void) => void }) => {
  const { flushCollectors } = useAssemblyPage();
  onReady(flushCollectors);
  return null;
};

const renderPricing = (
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
      <DeclarativePricingKeyboard instance={instance} disabled={options.disabled || false} />
    </AssemblyPageProvider>
  );
  return traceLogger;
};

const keyButton = (key: string, index = 0) =>
  screen.getAllByRole('button', { name: `按键 ${key}` })[index];

const totalInput = () => screen.getByLabelText('总票价（元）') as HTMLInputElement;

const calcLines = () => screen.getAllByTestId('pricing-calc-line');

beforeEach(() => {
  operations = [];
  values = {};
});

describe('DeclarativePricingKeyboard (hci.pricing.keyboard, HCI-CP-04)', () => {
  it('renders the original g4 keyboard layout with keys and total input', () => {
    renderPricing(buildInstance());

    DEFAULT_PRICING_KEYBOARD_LAYOUT.forEach(row => {
      row.forEach(key => {
        expect(keyButton(key)).toBeInTheDocument();
      });
    });
    expect(totalInput()).toBeInTheDocument();
    expect(calcLines()).toHaveLength(1);
  });

  it('supports a custom keyboard layout from task config', () => {
    renderPricing(
      buildInstance({ pricing: { layout: [['1', '+'], ['2', '↵']], totalLabel: '合计', unitLabel: '分' } })
    );

    expect(keyButton('1')).toBeInTheDocument();
    expect(keyButton('+')).toBeInTheDocument();
    expect(keyButton('2')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '按键 0' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('合计（分）')).toBeInTheDocument();
  });

  it('seeds the initial snapshot on mount without any student event', () => {
    renderPricing(buildInstance());
    expect(operations).toHaveLength(0);
    expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '' });
  });

  it('appends key presses, newline on enter and no invented correction (g4 rules)', () => {
    renderPricing(buildInstance());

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
      const traceLogger = buildTraceLoggerStub();
      render(
        <AssemblyPageProvider
          pageDeclaration={pageDeclaration}
          pageNumber="1.01"
          traceLogger={traceLogger as never}
        >
          <FlushBridge onReady={fn => { flush = fn; }} />
          <DeclarativePricingKeyboard instance={buildInstance()} />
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
      renderPricing(buildInstance());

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

  it('skips TEXT_CHANGE while composing in the total input (IME semantics preserved)', () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      renderPricing(buildInstance());

      const input = totalInput();
      act(() => {
        fireEvent.focus(input);
      });
      const composingEvent = new Event('input', { bubbles: true });
      Object.defineProperty(composingEvent, 'isComposing', { value: true });
      act(() => {
        input.value = '35';
        input.dispatchEvent(composingEvent);
      });
      act(() => {
        fireEvent.change(input, { target: { value: '352' } });
        fireEvent.blur(input);
      });

      // composition 期间的中间态不落 TEXT_CHANGE；composition 结束后的最终值收尾
      const changes = operations.filter(op => op.eventType === 'TEXT_CHANGE');
      expect(changes).toHaveLength(1);
      expect(changes[0].value.metadata).toMatchObject({ flush_reason: 'blur' });
      expect(values.inst_pricing).toEqual({ calculationProcess: '', totalPrice: '352' });
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps two pricing instances independent', () => {
    const instanceA = buildInstance({ instanceId: 'inst_pricing_a', fieldId: 'field_pricing_a' });
    const instanceB = buildInstance({ instanceId: 'inst_pricing_b', fieldId: 'field_pricing_b' });
    render(
      <AssemblyPageProvider
        pageDeclaration={pageDeclaration}
        pageNumber="1.01"
        traceLogger={buildTraceLoggerStub() as never}
        onValueChange={(instanceId, value) => {
          values[instanceId] = value;
        }}
      >
        <DeclarativePricingKeyboard instance={instanceA} />
        <DeclarativePricingKeyboard instance={instanceB} />
      </AssemblyPageProvider>
    );

    act(() => {
      fireEvent.click(keyButton('1', 0));
      fireEvent.click(keyButton('9', 1));
    });

    expect(values.inst_pricing_a).toEqual({ calculationProcess: '1', totalPrice: '' });
    expect(values.inst_pricing_b).toEqual({ calculationProcess: '9', totalPrice: '' });
  });

  it('locks keys and total input while disabled (submit-wait window)', () => {
    renderPricing(buildInstance(), { disabled: true });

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
