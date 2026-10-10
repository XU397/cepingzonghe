import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import HCIExperimentRepresentativePage from '../Component';

// 计时容器按 lifecycle-mode 测试的既有模式替换为超时触发按钮：
// 真实计时页的 tick-to-zero 归生产计时页（CP-03+），本测试驱动的是
// Frame 超时处理 → 共享超时自动提交路径（appendL2TimeoutOperations）。
vi.mock('@shared/ui/TimerDisplay/TimerContainer', async () => {
  const React = await import('react');
  return {
    default: ({ onTimeout }: { onTimeout?: () => void }) =>
      React.createElement(
        'button',
        { type: 'button', onClick: onTimeout },
        '触发超时'
      ),
  };
});

/**
 * HCI-CP-02 代表页集成测试（AC01/AC02/AC03/AC04/AC06）：
 * 两个不同任务模型装载进同一共享实验流程；真实交互 → 统一提交链
 * （l2-trace 模式 + 任务级校验器）→ MarkObject；超时自动提交路径
 * 显式 actor=system（CP-01 遗留承接）。
 *
 * 注意：提交管线内建的 traceValidator（createTaskTraceValidator，
 * 消费 generated/ 同源 registry）随每次 submit 运行——提交成功本身
 * 即合同校验通过的证据；校验失败会让 submitImpl 不被调用。
 */

interface CapturedSubmission {
  mark: Record<string, any>;
  attempts: number;
}

const renderExperimentPage = (props = {}) => {
  const captured: CapturedSubmission = { mark: {}, attempts: 0 };
  const submitImpl = vi.fn(async (payload: { batchCode: string; examNo: string; mark: unknown }) => {
    captured.attempts += 1;
    captured.mark = payload.mark as Record<string, any>;
    return { code: 200, msg: 'ok' };
  });

  const utils = render(
    <HCIExperimentRepresentativePage
      userContext={{ batchCode: 'HCI_EXP_BATCH', examNo: 'HCI_EXP_001' }}
      submitImpl={submitImpl}
      {...props}
    />
  );
  return { captured, submitImpl, ...utils };
};

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('HCI experiment representative page (AC01/AC02/AC03/AC04/AC06)', () => {
  it('renders one page hosting two different task models through the same shared flow', () => {
    renderExperimentPage();
    expect(screen.getByText('实验情景')).toBeDefined();
    // 两个实验实例 = 两个不同模型，同一共享流程组件（无复制实现差异）
    expect(screen.getByText(/实验一：电热水壶加热/)).toBeDefined();
    expect(screen.getByText(/实验二：斜面小车下滑/)).toBeDefined();
    expect(screen.getAllByRole('button', { name: /开始实验/ })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: /重置/ })).toHaveLength(2);
    // AC04：无必答提示、无必做次数约束；初始呈现不冒充运行
    expect(screen.getByTestId('kettle-idle')).toBeDefined();
    expect(screen.getByTestId('ramp-idle')).toBeDefined();
  });

  it('submits the full experiment operation history through the unified pipeline (AC02/AC03)', async () => {
    const { captured, submitImpl } = renderExperimentPage();

    // 实验一：改参数 → 运行 → 改参数 → 再运行（比较） → 重置
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);
    fireEvent.click(screen.getByRole('button', { name: /增加水量/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);
    expect(screen.getByTestId('kettle-current-row').textContent).toContain('第 2 次');
    expect(screen.getByTestId('kettle-previous-row').textContent).toContain('第 1 次');
    fireEvent.click(screen.getAllByRole('button', { name: /重置/ })[0]);

    // 实验二：独立运行两次（中间改参数）
    fireEvent.click(screen.getByRole('button', { name: /增加斜面角度/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[1]);
    fireEvent.click(screen.getByRole('button', { name: /增加小车质量/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[1]);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一步/ }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const mark = captured.mark;
    expect(mark.pageNumber).toBe('1.01');
    expect(mark.answerList).toEqual([]);

    const operationList = mark.operationList as Array<Record<string, any>>;
    const eventTypes = operationList.map(op => op.eventType);

    // 生命周期 + 实验事件全链路
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes).toContain('CONTENT_EXPOSE');
    expect(eventTypes.filter(type => type === 'SET_EXP_PARAM').length).toBe(4);
    expect(eventTypes.filter(type => type === 'EXECUTE_EXP').length).toBe(4);
    expect(eventTypes.filter(type => type === 'RESET_EXP').length).toBe(1);

    // AC02：参数前后值保留
    const powerSet = operationList.find(
      op => op.eventType === 'SET_EXP_PARAM' && op.value.param_name === 'power'
    );
    expect(powerSet.value.value_before).toBe('800');
    expect(powerSet.value.value_after).toBe('1500');
    expect(powerSet.value.metadata.actor).toBe('student');
    expect(powerSet.value.metadata.source_instance_id).toBe('inst_exp_kettle');

    // AC02：运行关联实际参数/结果/runIndex；AC03：实例间 expRunId 不串
    const executes = operationList.filter(op => op.eventType === 'EXECUTE_EXP');
    expect(executes.map(op => op.value.exp_run_id)).toEqual([
      'inst_exp_kettle_exp_run_1',
      'inst_exp_kettle_exp_run_2',
      'inst_exp_ramp_exp_run_1',
      'inst_exp_ramp_exp_run_2',
    ]);
    expect(executes[0].value.metadata.param_snapshot).toEqual({ power: '1500', volume: 400 });
    expect(executes[1].value.metadata.param_snapshot).toEqual({ power: '1500', volume: 600 });
    expect(executes[0].value.metadata.result_snapshot.time_to_boil_seconds).toBe(90);
    expect(executes[1].value.metadata.result_snapshot.time_to_boil_seconds).toBe(134);
    expect(executes.map(op => op.value.metadata.run_seq)).toEqual([1, 2, 1, 2]);

    // AC02：重置保留重置前状态
    const reset = operationList.find(op => op.eventType === 'RESET_EXP');
    expect(reset.value.metadata.reset_count).toBe(1);
    expect(reset.value.metadata.param_snapshot_before_reset).toEqual({
      power: '1500',
      volume: 600,
    });

    // 提交收尾：唯一一条 SUBMIT_ATTEMPT(success, actor=student)
    const attempts = operationList.filter(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(attempts).toHaveLength(1);
    expect(attempts[0].value.validation_status).toBe('success');
    expect(attempts[0].value.metadata.actor).toBe('student');

    // 页面完成出口
    expect(screen.getByTestId('hci-experiment-representative-completion')).toBeDefined();
  });

  it('runs the shared timeout auto-submit path with explicit actor=system (CP-01 leftover)', async () => {
    const { captured, submitImpl } = renderExperimentPage({ showTimer: true });

    // 学生做了一部分实验操作后计时结束（真实计时页语境）
    fireEvent.click(screen.getByRole('button', { name: /1500W 高档/ }));
    fireEvent.click(screen.getAllByRole('button', { name: /开始实验/ })[0]);

    // 通过真实 Frame 超时处理路径（计时归零 → handleTimerTimeout）触发
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '触发超时' }));
    });
    await waitFor(() => expect(submitImpl).toHaveBeenCalledTimes(1));

    const operationList = captured.mark.operationList as Array<Record<string, any>>;
    const eventTypes = operationList.map(op => op.eventType);
    expect(eventTypes).toContain('TIMER_COMPLETE');
    expect(eventTypes).toContain('EXECUTE_EXP');

    const timerComplete = operationList.find(op => op.eventType === 'TIMER_COMPLETE');
    const timeoutAttempt = operationList.find(
      op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'timeout'
    );
    // 显式 actor=system：不依赖 START_PAGE 元数据继承，不产生超学生行为证据
    expect(timerComplete.value.metadata.actor).toBe('system');
    expect(timeoutAttempt.value.metadata.actor).toBe('system');
    expect(timeoutAttempt.value.metadata.submit_trigger).toBe('timeout');
    // timeout 提交不含学生 success 提交痕迹
    expect(
      operationList.find(
        op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'success'
      )
    ).toBeUndefined();
  });
});
