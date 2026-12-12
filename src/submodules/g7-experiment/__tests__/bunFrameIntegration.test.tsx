import '@testing-library/jest-dom';
import React, { createElement } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MarkObject } from '@shared/services/submission/schema.ts';
import G7BunExperiment from '../Component';
import type { SubmoduleProps } from '../types';

/**
 * HCI-CP-07：帧级集成（真实 Component + 提交管线）。
 *
 * - D1 必做实验页（Page_14，requiredExperimentCount=1）走真实页面 +
 *   真实提交管线：未运行 → 下一步 blocked（SUBMIT_ATTEMPT blocked，
 *   不请求提交）；运行一次（动画窗口推过后）→ success 且 mark 过
 *   任务级校验器。
 * - 末页任务出口（AC04）：Page_18 是最后一个映射页——提交成功后
 *   flowContext.onComplete()（Flow 999）被调用；它不是纯完成页
 *   （有必答答案与 blocked 路径）。
 */

const submitSpy = vi.fn(async (_options?: { markOverride?: MarkObject }) => true);
const onCompleteSpy = vi.fn();

vi.mock('@shared/ui/PageFrame', async () => {
  const ReactModule = await import('react');
  const { useG7BunContext } = await import('../context/G7BunContext');

  const AssessmentPageFrame = ({ children, footerSlot, onNext }: any) => {
    const { currentPageId, operations, validationError } = useG7BunContext();

    return ReactModule.createElement(
      'div',
      {},
      ReactModule.createElement(
        'pre',
        { 'data-testid': 'frame-state' },
        JSON.stringify({ currentPageId, operations, validationError })
      ),
      children,
      footerSlot,
      ReactModule.createElement(
        'button',
        {
          'data-testid': 'frame-next-button',
          onClick: async () => {
            await onNext({
              defaultSubmit: vi.fn(async () => true),
              submit: submitSpy,
            });
          },
        },
        '下一步'
      )
    );
  };

  return { AssessmentPageFrame };
});

// 除目标页外全部 stub
vi.mock('../pages/Page02Intro', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page03DialogueQuestion', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page04MaterialReading', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page05HypothesisFocus', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page06DesignIdeas', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page07Evaluation', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page08TransitionSimulation', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page10SimulationQ1', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page11SimulationQ2', () => ({ default: () => createElement('div', null, null) }));
vi.mock('../pages/Page12SimulationQ3', () => ({ default: () => createElement('div', null, null) }));

const RUNTIME_FLOW_CONTEXT = {
  flowId: 'flow-bun-frame',
  submoduleId: 'g7-experiment',
  stepIndex: 0,
  onComplete: onCompleteSpy,
};

const USER_CONTEXT: SubmoduleProps['userContext'] = {
  user: { studentName: '测试学生', examNo: 'E001', batchCode: 'B001' },
  session: { pageNum: '1', moduleUrl: '/flow/test', isAuthenticated: true },
  helpers: {
    logOperation: vi.fn(),
    collectAnswer: vi.fn(),
    navigateToPage: vi.fn(),
  },
};

type FrameState = {
  currentPageId: string;
  validationError: string;
  operations: Array<{ eventType: string; value: Record<string, unknown> }>;
};

const readFrameState = (): FrameState =>
  JSON.parse(
    screen.getByTestId('frame-state').textContent ||
      '{"currentPageId":"","validationError":"","operations":[]}'
  );

describe('蒸馒头 D1 必做实验页（Page_14，requiredExperimentCount=1）帧级集成', () => {
  it('未运行 → blocked（不请求提交）；运行一次 → success', async () => {
    render(
      createElement(G7BunExperiment, {
        initialPageId: 'Page_14_Simulation_Intro_Exploration',
        userContext: USER_CONTEXT,
        flowContext: RUNTIME_FLOW_CONTEXT,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_14_Simulation_Intro_Exploration');
      },
      { timeout: 5000 }
    );
    expect(screen.getByRole('button', { name: '计时开始' })).toBeInTheDocument();

    // 未运行：下一步 blocked（SUBMIT_ATTEMPT blocked，不请求提交）
    submitSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(readFrameState().validationError).toContain('计时开始');
      },
      { timeout: 5000 }
    );
    expect(submitSpy).not.toHaveBeenCalled();
    const blockedState = readFrameState();
    const blockedAttempts = blockedState.operations.filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    expect(blockedAttempts.length).toBeGreaterThanOrEqual(1);
    expect(blockedAttempts[blockedAttempts.length - 1].value.validation_status).toBe('blocked');

    // 运行一次（真实面板）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });

    submitSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(submitSpy).toHaveBeenCalledTimes(1);
      },
      { timeout: 5000 }
    );
    const mark = submitSpy.mock.calls[0][0]?.markOverride as MarkObject;
    expect(mark.operationList.some(op => op.eventType === 'SUBMIT_ATTEMPT')).toBe(true);
    expect(mark.operationList.some(op => op.eventType === 'EXECUTE_EXP')).toBe(true);
    // 时长答案随运行入账（Q6 code 19）
    expect(mark.answerList).toEqual([
      { code: 19, targetElement: '模拟实验体验中选择的发酵时长', value: '1小时' },
    ]);
    // 提交成功推进到 Page_15
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_15_Simulation_Question_1');
      },
      { timeout: 5000 }
    );
  });
});

describe('蒸馒头末页任务出口（Page_18 → onComplete，AC04）', () => {
  it('未完成必答 → blocked；完成 → 提交成功并触发 Flow 999 出口', async () => {
    onCompleteSpy.mockClear();
    render(
      createElement(G7BunExperiment, {
        initialPageId: 'Page_18_Solution_Selection',
        userContext: USER_CONTEXT,
        flowContext: RUNTIME_FLOW_CONTEXT,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_18_Solution_Selection');
      },
      { timeout: 5000 }
    );

    // 未作答：blocked（三条 missing：solutions/best_solution/reason）
    submitSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(readFrameState().validationError).toBe('请先添加一个方案。');
      },
      { timeout: 5000 }
    );
    expect(submitSpy).not.toHaveBeenCalled();
    expect(onCompleteSpy).not.toHaveBeenCalled();

    // 完成必答：加行 + 💡 + 理由
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-add-row'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    expect(readFrameState().validationError).toBe('请点亮你最推荐的方案。');
    expect(submitSpy).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-best-1'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    expect(readFrameState().validationError).toBe('请写下推荐理由。');
    expect(submitSpy).not.toHaveBeenCalled();
    expect(onCompleteSpy).not.toHaveBeenCalled();
    const textarea = screen.getByRole('textbox');
    await act(async () => {
      fireEvent.change(textarea, { target: { value: '温度时间组合最合适' } });
    });

    submitSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(submitSpy).toHaveBeenCalledTimes(1);
      },
      { timeout: 5000 }
    );
    // 提交成功 → Flow 999 出口（末页=任务出口，非纯完成页）
    expect(onCompleteSpy).toHaveBeenCalledTimes(1);
  });
});
