import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import {
  AssemblyPageProvider,
  useAssemblyPage,
} from '@shared/assembly/runtime/AssemblyPageProvider';
import DeclarativeContent from '@shared/components/interactive/DeclarativeContent';
import DeclarativeSingleChoice from '@shared/components/interactive/DeclarativeSingleChoice';
import DeclarativeMultiChoice from '@shared/components/interactive/DeclarativeMultiChoice';
import DeclarativeTextInput from '@shared/components/interactive/DeclarativeTextInput';
import type { PageDeclaration } from '@shared/assembly/types';
import type { TraceOperationDraft } from '@shared/services/submission/trace/types';

const pageDeclaration: PageDeclaration = {
  pageId: 'component_test_page',
  pageType: 'HCI_COMPONENT_TEST',
  order: 1,
  title: '组件测试页',
  instances: [],
  facts: [],
};

interface HarnessOptions {
  onAnswer?: (instanceId: string, value: unknown) => void;
}

let operations: Array<Record<string, any>> = [];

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
          page_id: 'component_test_page',
          page_type: 'HCI_COMPONENT_TEST',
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
    textFocus: vi.fn((fieldId: string, valueBefore: unknown) =>
      emit(
        'TEXT_FOCUS',
        { field_id: fieldId, value_before: String(valueBefore ?? '') },
        {
          targetId: fieldId,
          targetType: 'text',
        }
      )
    ),
    textChange: vi.fn(
      (fieldId: string, before: string, after: string, metadata: Record<string, unknown>) =>
        emit(
          'TEXT_CHANGE',
          { field_id: fieldId, value_before: before },
          {
            targetId: fieldId,
            targetType: 'text',
            metadata: { char_count_after: after.length, ...metadata },
          }
        )
    ),
    textBlur: vi.fn(
      (fieldId: string, before: string, after: string, metadata: Record<string, unknown>) =>
        emit(
          'TEXT_BLUR',
          { field_id: fieldId, value_before: before, value_after: after },
          {
            targetId: fieldId,
            targetType: 'text',
            metadata,
          }
        )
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
    contentActivate: vi.fn(
      (contentId: string, targetType: string, metadata: Record<string, unknown>) =>
        emit(
          'CONTENT_ACTIVATE',
          { content_id: contentId },
          { targetId: contentId, targetType, metadata }
        )
    ),
  };
};

type TraceLoggerStub = ReturnType<typeof buildTraceLoggerStub>;

const Harness = ({
  traceLogger,
  children,
  onAnswer,
}: {
  traceLogger: TraceLoggerStub | null;
  children: React.ReactNode;
  onAnswer?: HarnessOptions['onAnswer'];
}) => (
  <AssemblyPageProvider
    pageDeclaration={pageDeclaration}
    pageNumber="1.01"
    traceLogger={
      traceLogger as unknown as ReturnType<
        typeof import('@shared/services/submission/trace/logger').createPageTraceLogger
      > | null
    }
    onValueChange={onAnswer}
  >
    {children}
  </AssemblyPageProvider>
);

beforeEach(() => {
  operations = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DeclarativeContent', () => {
  it('emits CONTENT_EXPOSE with actor=system on mount and CONTENT_ACTIVATE with actor=student on material click', () => {
    const logger = buildTraceLoggerStub();
    render(
      <Harness traceLogger={logger}>
        <DeclarativeContent
          instance={{
            instanceId: 'inst_content',
            componentId: 'hci.content.block',
            fieldId: 'intro_content',
            content: { title: '情景', body: '阅读材料正文。', materials: ['map.png'] },
          }}
        />
      </Harness>
    );

    const expose = operations.find(op => op.eventType === 'CONTENT_EXPOSE');
    expect(expose).toBeDefined();
    expect(expose.value.content_id).toBe('intro_content');
    expect(expose.value.metadata.actor).toBe('system');

    fireEvent.click(screen.getByRole('button', { name: /map\.png/ }));
    const activate = operations.find(op => op.eventType === 'CONTENT_ACTIVATE');
    expect(activate).toBeDefined();
    expect(activate.value.metadata.actor).toBe('student');
  });
});

describe('DeclarativeSingleChoice', () => {
  const instance = {
    instanceId: 'inst_single',
    componentId: 'hci.choice.single',
    fieldId: 'field_single',
    questionText: '选择一个答案',
    required: true,
    options: [
      { optionId: 'option_a', label: '甲' },
      { optionId: 'option_b', label: '乙' },
    ],
  } as const;

  it('records initial selection and re-selection with value_before', () => {
    const logger = buildTraceLoggerStub();
    const onAnswer = vi.fn();
    render(
      <Harness traceLogger={logger} onAnswer={onAnswer}>
        <DeclarativeSingleChoice instance={instance} />
      </Harness>
    );

    fireEvent.click(screen.getByRole('radio', { name: /甲/ }));
    let selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(1);
    expect(selects[0].value.value_before).toBeNull();
    expect(selects[0].value.value_after).toBe('option_a');
    expect(selects[0].value.metadata.actor).toBe('student');
    expect(onAnswer).toHaveBeenCalledWith('inst_single', 'option_a');

    // 改选：value_before 记录先前选项
    fireEvent.click(screen.getByRole('radio', { name: /乙/ }));
    selects = operations.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(2);
    expect(selects[1].value.value_before).toBe('option_a');
    expect(selects[1].value.value_after).toBe('option_b');
    expect(onAnswer).toHaveBeenLastCalledWith('inst_single', 'option_b');

    // UI 状态对应
    expect((screen.getByRole('radio', { name: /乙/ }) as HTMLInputElement).checked).toBe(true);
    expect((screen.getByRole('radio', { name: /甲/ }) as HTMLInputElement).checked).toBe(false);
  });

  it('re-renders from declaration value without duplicate events', () => {
    const logger = buildTraceLoggerStub();
    const { rerender } = render(
      <Harness traceLogger={logger}>
        <DeclarativeSingleChoice instance={instance} />
      </Harness>
    );
    fireEvent.click(screen.getByRole('radio', { name: /甲/ }));
    const count = operations.filter(op => op.eventType === 'SELECT_ANSWER').length;

    rerender(
      <Harness traceLogger={logger}>
        <DeclarativeSingleChoice instance={instance} />
      </Harness>
    );
    expect(operations.filter(op => op.eventType === 'SELECT_ANSWER')).toHaveLength(count);
  });
});

describe('DeclarativeMultiChoice', () => {
  const instance = {
    instanceId: 'inst_multi',
    componentId: 'hci.choice.multi',
    fieldId: 'field_multi',
    questionText: '选择多个因素',
    options: [
      { optionId: 'option_a', label: '温度' },
      { optionId: 'option_b', label: '湿度' },
      { optionId: 'option_c', label: '光照' },
    ],
  } as const;

  it('records check and uncheck with whole-group before/after snapshots', () => {
    const logger = buildTraceLoggerStub();
    const onAnswer = vi.fn();
    render(
      <Harness traceLogger={logger} onAnswer={onAnswer}>
        <DeclarativeMultiChoice instance={instance} />
      </Harness>
    );

    const checkboxA = screen.getByRole('checkbox', { name: /温度/ }) as HTMLInputElement;
    const checkboxB = screen.getByRole('checkbox', { name: /湿度/ }) as HTMLInputElement;

    fireEvent.click(checkboxA);
    fireEvent.click(checkboxB);
    let toggles = operations.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles).toHaveLength(2);
    expect(toggles[0].value.value_after).toEqual(['option_a']);
    expect(toggles[1].value.value_before).toEqual(['option_a']);
    expect(toggles[1].value.value_after).toEqual(['option_a', 'option_b']);
    expect(onAnswer).toHaveBeenLastCalledWith('inst_multi', ['option_a', 'option_b']);

    // 取消勾选：过程可追溯
    fireEvent.click(checkboxA);
    toggles = operations.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles).toHaveLength(3);
    expect(toggles[2].value.value_before).toEqual(['option_a', 'option_b']);
    expect(toggles[2].value.value_after).toEqual(['option_b']);
    expect(toggles[2].value.metadata.actor).toBe('student');
    expect(checkboxA.checked).toBe(false);
    expect(checkboxB.checked).toBe(true);
  });
});

describe('DeclarativeTextInput', () => {
  const instance = {
    instanceId: 'inst_text_1',
    componentId: 'hci.text.input',
    fieldId: 'field_text_1',
    questionText: '想法一',
    required: true,
  } as const;

  it('keeps restored values and text trace semantics with a custom label, skin and counter', () => {
    const onAnswer = vi.fn();
    render(
      <Harness traceLogger={buildTraceLoggerStub()} onAnswer={onAnswer}>
        <DeclarativeTextInput
          instance={{ ...instance, initialText: '已存想法' }}
          multiline
          maxLength={20}
          showCharacterCount
          labelContent={<span>想法卡片</span>}
          classNames={{ root: 'local-field', control: 'local-input', counter: 'local-counter' }}
        />
      </Harness>
    );
    const input = screen.getByRole('textbox', { name: '想法一' });
    expect(input).toHaveValue('已存想法');
    expect(screen.getByText('4/20')).toBeInTheDocument();
    expect(operations).toHaveLength(0);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: '新的想法' } });
    fireEvent.blur(input);
    expect(screen.getByText('4/20')).toBeInTheDocument();
    expect(onAnswer).toHaveBeenLastCalledWith('inst_text_1', '新的想法');
    expect(operations.find(op => op.eventType === 'TEXT_FOCUS')?.value.value_before).toBe(
      '已存想法'
    );
    expect(operations.find(op => op.eventType === 'TEXT_BLUR')?.value.value_after).toBe('新的想法');
  });

  const changeWithComposition = (
    element: HTMLInputElement | HTMLTextAreaElement,
    value: string,
    isComposing: boolean
  ) => {
    const setter = Object.getOwnPropertyDescriptor(
      element instanceof HTMLTextAreaElement
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype,
      'value'
    )?.set;
    act(() => {
      setter?.call(element, value);
      const event = new Event('input', { bubbles: true });
      Object.defineProperty(event, 'isComposing', { value: isComposing });
      element.dispatchEvent(event);
    });
  };

  it('emits TEXT_FOCUS and merged TEXT_CHANGE (debounce granularity, not per keystroke)', async () => {
    vi.useFakeTimers();
    const logger = buildTraceLoggerStub();
    const onAnswer = vi.fn();
    render(
      <Harness traceLogger={logger} onAnswer={onAnswer}>
        <DeclarativeTextInput instance={instance} />
      </Harness>
    );

    const input = screen.getByRole('textbox') as HTMLInputElement;
    fireEvent.focus(input);
    expect(operations.find(op => op.eventType === 'TEXT_FOCUS')).toBeDefined();

    changeWithComposition(input, '想', false);
    changeWithComposition(input, '想法', false);
    changeWithComposition(input, '想法一', false);
    // debounce 未到，不逐字上报
    expect(operations.filter(op => op.eventType === 'TEXT_CHANGE')).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(2200);
    });
    const changes = operations.filter(op => op.eventType === 'TEXT_CHANGE');
    expect(changes).toHaveLength(1);
    expect(changes[0].value.value_before).toBe('');
    expect(changes[0].value.metadata.char_count_after).toBe(3);
    expect(onAnswer).toHaveBeenLastCalledWith('inst_text_1', '想法一');
  });

  it('skips TEXT_CHANGE while IME is composing', async () => {
    vi.useFakeTimers();
    const logger = buildTraceLoggerStub();
    render(
      <Harness traceLogger={logger}>
        <DeclarativeTextInput instance={instance} />
      </Harness>
    );
    const input = screen.getByRole('textbox') as HTMLInputElement;
    fireEvent.focus(input);

    changeWithComposition(input, 'ni', true);
    changeWithComposition(input, '你', true);
    act(() => {
      vi.advanceTimersByTime(2200);
    });
    expect(operations.filter(op => op.eventType === 'TEXT_CHANGE')).toHaveLength(0);

    // 输入法提交后再变化正常采集
    changeWithComposition(input, '你好', false);
    act(() => {
      vi.advanceTimersByTime(2200);
    });
    const changes = operations.filter(op => op.eventType === 'TEXT_CHANGE');
    expect(changes).toHaveLength(1);
    expect(changes[0].value.metadata.char_count_after).toBe(2);
  });

  it('flushes on blur with final value and disposes on unmount', async () => {
    vi.useFakeTimers();
    const logger = buildTraceLoggerStub();
    const { unmount } = render(
      <Harness traceLogger={logger}>
        <DeclarativeTextInput instance={instance} />
      </Harness>
    );
    const input = screen.getByRole('textbox') as HTMLInputElement;
    fireEvent.focus(input);
    changeWithComposition(input, '最终文本', false);
    fireEvent.blur(input);

    const blur = operations.find(op => op.eventType === 'TEXT_BLUR');
    expect(blur).toBeDefined();
    expect(blur.value.value_after).toBe('最终文本');

    // unmount 触发 dispose 收尾（再无泄漏事件）
    const before = operations.length;
    unmount();
    act(() => {
      vi.advanceTimersByTime(2200);
    });
    // dispose 只补齐未 flush 内容；blur 后已收尾，不应产生重复 TEXT_BLUR
    expect(operations.filter(op => op.eventType === 'TEXT_BLUR')).toHaveLength(1);
    expect(operations.length).toBeGreaterThanOrEqual(before);
  });

  it('seeds restored initialText into the provider value without student trace events (F8)', () => {
    const logger = buildTraceLoggerStub();
    const onAnswer = vi.fn();
    const restoredInstance = {
      ...instance,
      instanceId: 'inst_restored',
      fieldId: 'field_restored',
      initialText: 'restored answer',
    } as typeof instance & { initialText: string };

    let snapshot: Record<string, unknown> = {};
    const CaptureSnapshot = () => {
      const page = useAssemblyPage();
      snapshot = page.getValuesSnapshot();
      return null;
    };

    act(() => {
      render(
        <Harness traceLogger={logger} onAnswer={onAnswer}>
          <DeclarativeTextInput instance={restoredInstance} />
          <CaptureSnapshot />
        </Harness>
      );
    });

    // UI 显示恢复值
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe('restored answer');
    // 提交状态（快照）与 UI 一致——不再出现"显示恢复值而快照 undefined"
    expect(snapshot.inst_restored).toBe('restored answer');
    expect(onAnswer).toHaveBeenCalledWith('inst_restored', 'restored answer');

    // 恢复初始化不是学生操作：无任何 TEXT_* 事件
    expect(operations.filter(op => String(op.eventType || '').startsWith('TEXT_'))).toHaveLength(0);
  });
});

describe('assembly page provider value isolation', () => {
  it('keeps same-type instances isolated by instanceId', async () => {
    vi.useFakeTimers();
    const logger = buildTraceLoggerStub();
    const values = new Map<string, unknown>();
    render(
      <Harness traceLogger={logger} onAnswer={(instanceId, value) => values.set(instanceId, value)}>
        <DeclarativeTextInput
          instance={{
            instanceId: 'inst_a',
            componentId: 'hci.text.input',
            fieldId: 'field_a',
            questionText: 'A',
          }}
        />
        <DeclarativeTextInput
          instance={{
            instanceId: 'inst_b',
            componentId: 'hci.text.input',
            fieldId: 'field_b',
            questionText: 'B',
          }}
        />
      </Harness>
    );

    const boxes = screen.getAllByRole('textbox');
    expect(boxes).toHaveLength(2);

    fireEvent.focus(boxes[0]);
    changeWithCompositionFn(boxes[0], '文本甲', false);
    fireEvent.focus(boxes[1]);
    changeWithCompositionFn(boxes[1], '文本乙', false);

    expect((boxes[0] as HTMLInputElement).value).toBe('文本甲');
    expect((boxes[1] as HTMLInputElement).value).toBe('文本乙');
    expect(values.get('inst_a')).toBe('文本甲');
    expect(values.get('inst_b')).toBe('文本乙');

    act(() => {
      vi.advanceTimersByTime(2200);
    });
    const changes = operations.filter(op => op.eventType === 'TEXT_CHANGE');
    expect(changes.map(op => op.value.field_id).sort()).toEqual(['field_a', 'field_b']);
  });
});

// 共享 composition change 辅助（隔离用例作用域）
function changeWithCompositionFn(
  element: HTMLInputElement | HTMLTextAreaElement,
  value: string,
  isComposing: boolean
) {
  const proto =
    element instanceof HTMLTextAreaElement
      ? window.HTMLTextAreaElement.prototype
      : window.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  act(() => {
    setter?.call(element, value);
    const event = new Event('input', { bubbles: true });
    Object.defineProperty(event, 'isComposing', { value: isComposing });
    element.dispatchEvent(event);
  });
}
