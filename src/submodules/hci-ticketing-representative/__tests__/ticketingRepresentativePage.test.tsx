import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import HCITicketingRepresentativePage from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskContentRegistry,
  TaskFieldRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';

/**
 * HCI-CP-04 S3：购票代表页页面集成。
 *
 * - 真实组件交互（点击/输入驱动三个共享机制）→ 统一提交链（l2-trace
 *   + 任务级校验器）→ 提交 mark 的 operationList/answerList；
 * - AC03：变化过程（改选/取消勾选/文本链）、最终值可定位到任务/页/
 *   组件实例；answerList 结构化快照与画面同源；
 * - 边界路径：必答不满足 → SUBMIT_ATTEMPT(blocked, actor=student)
 *   留痕且不发起提交；提交等待窗口锁定（CP-03 F3 模式）。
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
    <HCITicketingRepresentativePage
      userContext={{ batchCode: 'HCI_TK_BATCH', examNo: 'HCI_TK_001' }}
      submitImpl={submitImpl}
      traceClock={clock}
      traceIdFactory={ids.traceIdFactory}
      submitAttemptIdFactory={ids.submitAttemptIdFactory}
    />
  );
  return { submitImpl };
};

const blockOf = (instanceId: string) =>
  screen
    .getAllByRole('region')
    .find(el => el.dataset.declarativeInstance === instanceId)!;

const routeButtonIn = (instanceId: string, routeId: string) =>
  blockOf(instanceId).querySelector(`[data-route-button="${routeId}"]`) as HTMLElement;

const mileageInputIn = (instanceId: string, routeId: string) =>
  blockOf(instanceId).querySelector(`[data-mileage-input="${routeId}"]`) as HTMLInputElement;

const starIn = (instanceId: string, itemId: string) =>
  blockOf(instanceId).querySelector(`[data-filter-item="${itemId}"]`) as HTMLElement;

const keyIn = (instanceId: string, key: string) =>
  blockOf(instanceId).querySelector(`[data-pricing-key="${key}"]`) as HTMLElement;

const totalInputIn = (instanceId: string) =>
  blockOf(instanceId).querySelector('[data-total-price-input]') as HTMLInputElement;

/** 完成一次满足 g4 提交规则的有效旅程（三个机制的最小有效操作） */
const performValidJourney = () => {
  // 地图：改选路线 3 再回到路线 1（改选链留痕），填写两条里程
  act(() => {
    fireEvent.click(routeButtonIn('inst_route_map', 'route_3'));
    fireEvent.click(routeButtonIn('inst_route_map', 'route_1'));
  });
  const route1 = mileageInputIn('inst_route_map', 'route_1');
  const route5 = mileageInputIn('inst_route_map', 'route_5');
  act(() => {
    fireEvent.focus(route1);
    fireEvent.change(route1, { target: { value: '7.9' } });
    fireEvent.blur(route1);
    fireEvent.focus(route5);
    fireEvent.change(route5, { target: { value: '7.88' } });
    fireEvent.blur(route5);
  });
  // 筛选：点亮 D175、C751，取消 C751（取消路径），再点亮 D163
  act(() => {
    fireEvent.click(starIn('inst_filter_all', 'train_d175'));
    fireEvent.click(starIn('inst_filter_all', 'train_c751'));
    fireEvent.click(starIn('inst_filter_all', 'train_c751'));
    fireEvent.click(starIn('inst_filter_all', 'train_d163'));
  });
  // 推荐车次：点亮 D175
  act(() => {
    fireEvent.click(starIn('inst_filter_final', 'train_d175'));
  });
  // 计价：键盘输入 148×2+56，回车换行；总价 352
  const pricing = 'inst_pricing';
  ['1', '4', '8', '×', '2', '+', '5', '6'].forEach(key => {
    act(() => {
      fireEvent.click(keyIn(pricing, key));
    });
  });
  act(() => {
    fireEvent.click(keyIn(pricing, '↵'));
  });
  const total = totalInputIn(pricing);
  act(() => {
    fireEvent.focus(total);
    fireEvent.change(total, { target: { value: '352' } });
    fireEvent.blur(total);
  });
};

const clickNext = () =>
  act(async () => {
    fireEvent.click(screen.getByRole('button', { name: '下一步' }));
  });

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('ticketing representative page integration (HCI-CP-04 S3)', () => {
  it('submits the full journey with per-mechanism evidence and screen-consistent answers', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    performValidJourney();

    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(() => buildValidator()(mark)).not.toThrow();

    const operationList = mark.operationList as Array<Record<string, any>>;
    // 路线选择改选链（含重复点击路线 1：value_before=value_after）
    // F1：推荐车次为单选（g4 Page11 语义）→ 也走 SELECT_ANSWER
    const selects = operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects.map(op => op.value.option_id)).toEqual([
      'route_3',
      'route_1',
      'train_d175',
    ]);
    expect(selects[1].value).toMatchObject({ value_before: 'route_3', value_after: 'route_1' });
    selects.slice(0, 2).forEach(op => {
      expect(op.value.metadata).toMatchObject({
        actor: 'student',
        source_instance_id: 'inst_route_map',
      });
    });
    expect(selects[2].value.metadata).toMatchObject({
      actor: 'student',
      source_instance_id: 'inst_filter_final',
    });
    // 筛选勾选/取消（多选实例 inst_filter_all；推荐车次实例已改为单选 SELECT_ANSWER）
    const toggles = operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles.map(op => [op.value.option_id, op.value.metadata.checked])).toEqual([
      ['train_d175', true],
      ['train_c751', true],
      ['train_c751', false],
      ['train_d163', true],
    ]);
    // 里程/计价/总价文本事件（派生字段，blur/提交收尾可见）
    const textChanges = operationList.filter(op => op.eventType === 'TEXT_CHANGE');
    expect(textChanges.map(op => op.value.field_id).sort()).toEqual([
      'field_pricing__calc_process',
      'field_pricing__total_price',
      'field_route_map__mileage_route_1',
      'field_route_map__mileage_route_5',
    ]);
    // answerList 与画面同源：四个机制快照
    const answerList = mark.answerList as Array<{ targetElement: string; value: string }>;
    expect(answerList).toHaveLength(4);
    const routeAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('路线'))!.value
    );
    expect(routeAnswer).toEqual({
      selectedRouteId: 'route_1',
      mileages: { route_1: '7.9', route_5: '7.88' },
    });
    const filterAllAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('符合小明和妈妈要求'))!.value
    );
    expect(filterAllAnswer).toEqual({
      selectedItemIds: ['train_d175', 'train_d163'],
    });
    const pricingAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('计算过程'))!.value
    );
    expect(pricingAnswer).toEqual({ calculationProcess: '148×2+56\n', totalPrice: '352' });
    // 页码与逻辑页 ID 分离
    expect(mark.pageNumber).toBe('1.01');
    expect(operationList.every(op => op.value.page_id === 'hci_ticketing_page')).toBe(true);
    // 提交收尾
    const attempts = operationList.filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(attempts).toHaveLength(1);
    expect(attempts[0].value.validation_status).toBe('success');
    expect(attempts[0].value.metadata.actor).toBe('student');
  });

  it('blocks submission with missing requirements, then succeeds after completion (boundary path)', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    // 空白旅程直接提交：阻断留痕、不发起提交
    await clickNext();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(submitImpl).not.toHaveBeenCalled();
    expect(
      screen.getByTestId('ticketing-validation-error').textContent
    ).toBe('请填写路线1、路线5里程');

    // 补齐有效旅程后再次提交：成功，且两次 SUBMIT_ATTEMPT 均留痕
    performValidJourney();
    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(() => buildValidator()(mark)).not.toThrow();
    const attempts = (mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(attempts.map(op => op.value.validation_status)).toEqual(['blocked', 'success']);
    expect(attempts[0].value.metadata).toMatchObject({ actor: 'student' });
    expect(
      (attempts[0].value.metadata.missing_fields as string[]).slice().sort()
    ).toEqual([
      'field_filter_all',
      'field_filter_final',
      'field_pricing',
      'field_route_map',
    ]);
  });

  it('blocks invalid total price and invalid mileage with the g4 rule messages', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    // 两条里程均填写但非正数（number 输入的合法形态）——g4 语义：非空时提示有效数字
    const route1 = mileageInputIn('inst_route_map', 'route_1');
    const route5 = mileageInputIn('inst_route_map', 'route_5');
    act(() => {
      fireEvent.focus(route1);
      fireEvent.change(route1, { target: { value: '0' } });
      fireEvent.blur(route1);
      fireEvent.focus(route5);
      fireEvent.change(route5, { target: { value: '-2' } });
      fireEvent.blur(route5);
    });
    await clickNext();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(submitImpl).not.toHaveBeenCalled();
    expect(screen.getByTestId('ticketing-validation-error').textContent).toBe(
      '请输入路线1、路线5的有效数字里程'
    );

    // 补齐里程 + 筛选 + 计算过程，但总票价非正整数：计价阻断
    act(() => {
      fireEvent.change(route1, { target: { value: '7.9' } });
      fireEvent.blur(route1);
      fireEvent.focus(route5);
      fireEvent.change(route5, { target: { value: '7.88' } });
      fireEvent.blur(route5);
      fireEvent.click(starIn('inst_filter_all', 'train_d175'));
      fireEvent.click(starIn('inst_filter_final', 'train_d175'));
      fireEvent.click(keyIn('inst_pricing', '3'));
      fireEvent.click(keyIn('inst_pricing', '5'));
      fireEvent.click(keyIn('inst_pricing', '2'));
      const total = totalInputIn('inst_pricing');
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '-5' } });
      fireEvent.blur(total);
    });
    await clickNext();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(submitImpl).not.toHaveBeenCalled();
    expect(screen.getByTestId('ticketing-validation-error').textContent).toBe(
      '请输入有效的总票价（正整数）'
    );

    // 修正总票价（g4 修正路径：直接编辑输入框）后成功
    const total = totalInputIn('inst_pricing');
    act(() => {
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '352' } });
      fireEvent.blur(total);
    });
    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));
    expect(() => buildValidator()(captured.mark)).not.toThrow();
    const attempts = (captured.mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(attempts.map(op => op.value.validation_status)).toEqual([
      'blocked',
      'blocked',
      'success',
    ]);
  });

  it('locks all three mechanisms during the submit-wait window (F3 pattern)', async () => {
    let resolveSubmit: ((value: { code: number; msg: string }) => void) | undefined;
    const submitImpl = vi.fn(
      () =>
        new Promise<{ code: number; msg: string }>(resolve => {
          resolveSubmit = resolve;
        })
    );
    const clock = createSteppingClock();
    const ids = createDeterministicIdFactories();
    render(
      <HCITicketingRepresentativePage
        userContext={{ batchCode: 'HCI_TK_BATCH', examNo: 'HCI_TK_002' }}
        submitImpl={submitImpl as never}
        traceClock={clock}
        traceIdFactory={ids.traceIdFactory}
        submitAttemptIdFactory={ids.submitAttemptIdFactory}
      />
    );

    performValidJourney();
    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    // 提交等待窗口内三个机制锁定：交互零事件、画面不变
    expect(routeButtonIn('inst_route_map', 'route_2')).toBeDisabled();
    expect(starIn('inst_filter_all', 'train_c769')).toBeDisabled();
    expect(keyIn('inst_pricing', '0')).toBeDisabled();
    expect(totalInputIn('inst_pricing')).toBeDisabled();

    await act(async () => {
      resolveSubmit?.({ code: 200, msg: 'ok' });
    });
    await waitFor(() =>
      expect(screen.getByTestId('hci-ticketing-representative-completion')).toBeInTheDocument()
    );

    // 提交记录与画面一致：锁定窗口内无被吞的新事件
    const mark = (submitImpl.mock.calls[0][0] as unknown as { mark: Record<string, any> }).mark;
    expect(() => buildValidator()(mark)).not.toThrow();
    const toggles = (mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'CHECKBOX_TOGGLE'
    );
    expect(toggles).toHaveLength(4);
  });

  it('F1 page-level: final recommendation filter replaces and keeps selection on repeat clicks (single mode)', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    performValidJourney();
    // 推荐车次：改选 C751（替换 D175），再重复点击 C751（保持选中）
    act(() => {
      fireEvent.click(starIn('inst_filter_final', 'train_c751'));
      fireEvent.click(starIn('inst_filter_final', 'train_c751'));
    });
    // 画面一致（提交前）：D175 未点亮、C751 点亮（旧缺陷：两项同时选中）
    expect(starIn('inst_filter_final', 'train_d175')).toHaveAttribute('aria-pressed', 'false');
    expect(starIn('inst_filter_final', 'train_c751')).toHaveAttribute('aria-pressed', 'true');

    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(() => buildValidator()(mark)).not.toThrow();
    // 单选事件链：D175（旅程内）→ C751（替换）→ C751（重复点击保持）
    const finalSelects = (mark.operationList as Array<Record<string, any>>).filter(
      op =>
        op.eventType === 'SELECT_ANSWER' &&
        op.value.metadata.source_instance_id === 'inst_filter_final'
    );
    expect(finalSelects.map(op => op.value.option_id)).toEqual([
      'train_d175',
      'train_c751',
      'train_c751',
    ]);
    expect(finalSelects[1].value).toMatchObject({
      value_before: 'train_d175',
      value_after: 'train_c751',
    });
    expect(finalSelects[2].value).toMatchObject({
      value_before: 'train_c751',
      value_after: 'train_c751',
    });
    // 最终答案：推荐车次数组至多一项（旧缺陷：两项同时选中）
    const answerList = mark.answerList as Array<{ targetElement: string; value: string }>;
    const finalAnswer = JSON.parse(
      answerList.find(a => a.targetElement.includes('推荐一个合适的车次'))!.value
    );
    expect(finalAnswer).toEqual({ selectedItemIds: ['train_c751'] });
  });

  it('F2 page-level: keys pressed after a blocked submit still close with a full-text blur', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    // 只有计算 "1"：提交被阻断（blocked flush 收尾 "1"）
    act(() => {
      fireEvent.click(keyIn('inst_pricing', '1'));
    });
    await clickNext();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(submitImpl).not.toHaveBeenCalled();

    // 续写 "2" 并补齐其余必答，再次提交
    performValidJourney();
    act(() => {
      fireEvent.click(keyIn('inst_pricing', '2'));
    });
    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(() => buildValidator()(mark)).not.toThrow();
    const calcBlurs = (mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'TEXT_BLUR' && op.value.field_id === 'field_pricing__calc_process'
    );
    // 旧缺陷形态：blocked flush 后续写不再有 TEXT_BLUR → 最终全文证据丢失。
    // 原键盘追加语义：续写叠加在已有文本上（"1" + performValidJourney 的
    // "148×2+56\n" + 续写 "2"）
    expect(calcBlurs.length).toBeGreaterThanOrEqual(2);
    expect(calcBlurs[calcBlurs.length - 1].value.value_after).toBe('1148×2+56\n2');
    const pricingAnswer = JSON.parse(
      (mark.answerList as Array<{ targetElement: string; value: string }>).find(a =>
        a.targetElement.includes('计算过程')
      )!.value
    );
    expect(pricingAnswer.calculationProcess).toBe('1148×2+56\n2');
  });

  it('F2 page-level: keys pressed after a failed submission still close with a full-text blur', async () => {
    const captured: CapturedSubmission[] = [];
    let call = 0;
    const submitImpl = vi.fn(async (payload: { mark: unknown }) => {
      call += 1;
      captured.push(payload.mark as Record<string, any>);
      if (call <= 3) {
        throw new Error('提交失败');
      }
      return { code: 200, msg: 'ok' };
    });
    const clock = createSteppingClock();
    const ids = createDeterministicIdFactories();
    render(
      <HCITicketingRepresentativePage
        userContext={{ batchCode: 'HCI_TK_BATCH', examNo: 'HCI_TK_005' }}
        submitImpl={submitImpl as never}
        traceClock={clock}
        traceIdFactory={ids.traceIdFactory}
        submitAttemptIdFactory={ids.submitAttemptIdFactory}
      />
    );

    performValidJourney();
    await clickNext();
    // 走完三次失败尝试（RETRY_DELAYS）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8000);
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(3));
    // 失败解锁后续写 "9" 再提交（成功）
    act(() => {
      fireEvent.click(keyIn('inst_pricing', '9'));
    });
    await clickNext();
    await waitFor(() =>
      expect(screen.getByTestId('hci-ticketing-representative-completion')).toBeInTheDocument()
    );

    const finalMark = captured[captured.length - 1];
    expect(() => buildValidator()(finalMark)).not.toThrow();
    const calcBlurs = (finalMark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'TEXT_BLUR' && op.value.field_id === 'field_pricing__calc_process'
    );
    expect(calcBlurs.length).toBeGreaterThanOrEqual(2);
    expect(calcBlurs[calcBlurs.length - 1].value.value_after).toBe('148×2+56\n9');
  });

  it('F5a: total price "12.5" passes the g4 parseInt rule (parsed as 12) and submits', async () => {
    const captured: CapturedSubmission = { mark: {} };
    const { submitImpl } = renderCapturePage(captured);

    performValidJourney();
    // 总价改为 '12.5'：g4 Page11 parseInt('12.5',10)=12 > 0 整数 → 放行
    const total = totalInputIn('inst_pricing');
    act(() => {
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '12.5' } });
      fireEvent.blur(total);
    });
    await clickNext();
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(() => buildValidator()(mark)).not.toThrow();
    const attempts = (mark.operationList as Array<Record<string, any>>).filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(attempts.map(op => op.value.validation_status)).toEqual(['success']);
    const pricingAnswer = JSON.parse(
      (mark.answerList as Array<{ targetElement: string; value: string }>).find(a =>
        a.targetElement.includes('计算过程')
      )!.value
    );
    // 持久化的总票价原样为输入文本 '12.5'（校验按 parseInt 语义放行，不改写值）
    expect(pricingAnswer.totalPrice).toBe('12.5');
  });

  it('keeps the two filter instances isolated on the page', () => {
    const captured: CapturedSubmission = { mark: {} };
    renderCapturePage(captured);

    act(() => {
      fireEvent.click(starIn('inst_filter_all', 'train_d175'));
    });
    // 实例 inst_filter_all 点亮了 D175；inst_filter_final 的 D175 不受影响
    expect(starIn('inst_filter_all', 'train_d175')).toHaveAttribute('aria-pressed', 'true');
    expect(starIn('inst_filter_final', 'train_d175')).toHaveAttribute('aria-pressed', 'false');
  });
});
