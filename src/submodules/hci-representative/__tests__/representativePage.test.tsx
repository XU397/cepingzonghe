import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import HCIRepresentativePage from '../Component';

/**
 * HCI-CP-01 AC01/AC02/AC07：代表页真实交互 → 统一提交 →
 * MarkObject（answerList/operationList）与任务级 L2 合同校验。
 */

interface CapturedSubmission {
  mark: Record<string, any>;
  attempts: number;
}

const renderRepresentativePage = () => {
  const captured: CapturedSubmission = { mark: {}, attempts: 0 };
  const submitImpl = vi.fn(async (payload: { batchCode: string; examNo: string; mark: unknown }) => {
    captured.attempts += 1;
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });

  const utils = render(
    <HCIRepresentativePage
      userContext={{ batchCode: 'HCI_REP_BATCH', examNo: 'HCI_REP_001' }}
      submitImpl={submitImpl}
    />
  );
  return { captured, submitImpl, ...utils };
};

const changeWithComposition = (
  element: HTMLInputElement,
  value: string,
  isComposing = false
) => {
  const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
  act(() => {
    setter?.call(element, value);
    const event = new Event('input', { bubbles: true });
    Object.defineProperty(event, 'isComposing', { value: isComposing });
    element.dispatchEvent(event);
  });
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('HCI representative interactive page (AC01/AC02/AC07)', () => {
  it('renders all declared instances from the same declaration', () => {
    renderRepresentativePage();
    expect(screen.getByText('任务情景')).toBeDefined();
    expect(screen.getByText(/问题1：你认为最合适的整理方式/)).toBeDefined();
    expect(screen.getByText(/问题2：整理时需要考虑哪些因素/)).toBeDefined();
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: /按类别整理/ })).toBeDefined();
    expect(screen.getByRole('checkbox', { name: /样本数量/ })).toBeDefined();
  });

  it('blocks submission when required instances are missing (SUBMIT_ATTEMPT blocked with actor=student)', async () => {
    const { captured, submitImpl } = renderRepresentativePage();
    const nextButton = screen.getByRole('button', { name: /下一步/ });
    await act(async () => {
      fireEvent.click(nextButton);
    });

    expect(submitImpl).not.toHaveBeenCalled();
    expect(captured.attempts).toBe(0);
    expect(
      screen.getByText(/请完成当前页面必填项/)
    ).toBeDefined();
  });

  it('keeps the blocked SUBMIT_ATTEMPT (actor=student) as trace evidence in the next successful mark (F4)', async () => {
    const { captured, submitImpl } = renderRepresentativePage();
    const nextButton = screen.getByRole('button', { name: /下一步/ });

    // 先触发一次阻断
    await act(async () => {
      fireEvent.click(nextButton);
    });
    expect(submitImpl).not.toHaveBeenCalled();

    // 补齐必填后重新提交
    fireEvent.click(screen.getByRole('radio', { name: /按类别整理/ }));
    const [textA] = screen.getAllByRole('textbox') as HTMLInputElement[];
    fireEvent.focus(textA);
    changeWithComposition(textA, '补齐后的理由一。');
    fireEvent.blur(textA);
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    await act(async () => {
      fireEvent.click(nextButton);
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const attempts = (captured.mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(attempts).toHaveLength(2);
    expect(attempts[0].value.validation_status).toBe('blocked');
    expect(attempts[0].value.metadata.actor).toBe('student');
    expect(attempts[0].value.metadata.missing_fields).toEqual(
      expect.arrayContaining(['field_single', 'field_reason_1'])
    );
    expect(attempts[1].value.validation_status).toBe('success');
    expect(attempts[1].value.metadata.actor).toBe('student');
  });

  it('submits assembled answers and trace through the unified pipeline', async () => {
    const { captured, submitImpl } = renderRepresentativePage();

    // 单选：先选 A 再改选 B（改选过程保留）
    fireEvent.click(screen.getByRole('radio', { name: /按时间顺序整理/ }));
    fireEvent.click(screen.getByRole('radio', { name: /按类别整理/ }));

    // 多选：勾选两项后取消一项（取消过程保留）
    fireEvent.click(screen.getByRole('checkbox', { name: /样本数量/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /采集时间/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /样本数量/ }));

    // 两份独立文本输入
    const [textA, textB] = screen.getAllByRole('textbox') as HTMLInputElement[];
    fireEvent.focus(textA);
    changeWithComposition(textA, '理由一：按类别便于检索。');
    fireEvent.focus(textB);
    changeWithComposition(textB, '理由二：时间顺序更直观。');
    fireEvent.blur(textA);
    fireEvent.blur(textB);

    // 内容曝光（系统呈现）已随挂载发生；点一次素材（学生主动）
    fireEvent.click(screen.getByRole('button', { name: /rep_scenario\.png/ }));

    await act(async () => {
      vi.advanceTimersByTime(2500);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    });

    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    // AC02：逻辑页 ID 与提交页码是不同字段
    expect(mark.pageNumber).toBe('1.01');

    const operationList = mark.operationList as Array<Record<string, any>>;
    const eventTypes = operationList.map(op => op.eventType);

    // 生命周期与采集边界
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes).toContain('CONTENT_EXPOSE');
    expect(eventTypes).toContain('CONTENT_ACTIVATE');
    expect(eventTypes.filter(t => t === 'SELECT_ANSWER')).toHaveLength(2);
    expect(eventTypes.filter(t => t === 'CHECKBOX_TOGGLE')).toHaveLength(3);
    expect(eventTypes.filter(t => t === 'TEXT_FOCUS')).toHaveLength(2);
    expect(eventTypes.filter(t => t === 'TEXT_BLUR')).toHaveLength(2);
    expect(eventTypes.filter(t => t === 'SUBMIT_ATTEMPT')).toHaveLength(1);

    // code 连续递增
    operationList.forEach((op, index) => {
      expect(op.code).toBe(index + 1);
    });

    // 系统呈现与学生操作可区分（AC04）
    const startPage = operationList.find(op => op.eventType === 'START_PAGE')!;
    const contentExpose = operationList.find(op => op.eventType === 'CONTENT_EXPOSE')!;
    const contentActivate = operationList.find(op => op.eventType === 'CONTENT_ACTIVATE')!;
    expect(startPage.value.metadata.actor).toBe('system');
    expect(contentExpose.value.metadata.actor).toBe('system');
    expect(contentActivate.value.metadata.actor).toBe('student');
    expect(contentExpose.value.content_id).toBe('intro_content');

    // 单选改选：value_before → value_after
    const selects = operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects[1].value.value_before).toBe('option_a');
    expect(selects[1].value.value_after).toBe('option_b');

    // 多选取消：整组前后快照
    const toggles = operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles[2].value.value_before).toEqual(['option_a', 'option_b']);
    expect(toggles[2].value.value_after).toEqual(['option_b']);

    // 同页两份文本互不串值（AC02）
    const blurs = operationList.filter(op => op.eventType === 'TEXT_BLUR');
    const blurByField = new Map(blurs.map(op => [op.value.field_id, op.value]));
    expect(blurByField.get('field_reason_1')!.value_after).toBe('理由一：按类别便于检索。');
    expect(blurByField.get('field_reason_2')!.value_after).toBe('理由二：时间顺序更直观。');

    // 事件定位到稳定逻辑页（AC02）
    operationList.forEach(op => {
      expect(op.value.page_id).toBe('hci_rep_interactive_page');
    });

    // answerList 与 UI 状态对应（AC01）
    const answerList = mark.answerList as Array<Record<string, any>>;
    const answerByText = new Map(answerList.map(a => [a.targetElement, a.value]));
    expect(answerByText.get('P1.01_问题1：你认为最合适的整理方式是哪一种？')).toBe(
      'B. 按类别整理'
    );
    expect(answerByText.get('P1.01_问题2：整理时需要考虑哪些因素？（多选）')).toBe(
      'B. 采集时间'
    );
    expect(answerByText.get('P1.01_问题3：请说明你的理由（要点一）')).toBe(
      '理由一：按类别便于检索。'
    );
    expect(answerByText.get('P1.01_问题3：请说明你的理由（要点二）')).toBe(
      '理由二：时间顺序更直观。'
    );

    // 提交成功后 UI 进入完成态
    expect(await screen.findByText(/代表页流程已完成/)).toBeDefined();
  });

  it('produces a mark that passes the task-scoped L2 validator (implied by submit success)', async () => {
    const { submitImpl } = renderRepresentativePage();
    fireEvent.click(screen.getByRole('radio', { name: /按重要程度整理/ }));
    const [textA] = screen.getAllByRole('textbox') as HTMLInputElement[];
    fireEvent.focus(textA);
    changeWithComposition(textA, '只有必填项。');
    fireEvent.blur(textA);
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
  });

  it('submits the unedited restored text as an answer without recording it as student input (F8)', async () => {
    const { captured, submitImpl } = renderRepresentativePage();
    // 只填必填（单选 + 文本一）；文本二保持恢复值不编辑
    fireEvent.click(screen.getByRole('radio', { name: /按时间顺序整理/ }));
    const [textA] = screen.getAllByRole('textbox') as HTMLInputElement[];
    fireEvent.focus(textA);
    changeWithComposition(textA, '理由一。');
    fireEvent.blur(textA);
    await act(async () => {
      vi.advanceTimersByTime(2500);
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    // 恢复值进入 answerList（提交状态与 UI 一致）
    const answerList = captured.mark.answerList as Array<Record<string, any>>;
    const answerByText = new Map(answerList.map(a => [a.targetElement, a.value]));
    expect(answerByText.get('P1.01_问题3：请说明你的理由（要点二）')).toBe(
      '（已恢复）上一场次的理由二草稿'
    );

    // 恢复初始化不记为学生操作：无 field_reason_2 的 TEXT_* 事件
    const operationList = captured.mark.operationList as Array<Record<string, any>>;
    const restoredTextEvents = operationList.filter(
      op => String(op.eventType || '').startsWith('TEXT_') && op.value.field_id === 'field_reason_2'
    );
    expect(restoredTextEvents).toHaveLength(0);
    // 且整份 mark 通过任务级校验（隐含于提交成功）
    expect(operationList.some(op => op.eventType === 'SUBMIT_ATTEMPT')).toBe(true);
  });
});
