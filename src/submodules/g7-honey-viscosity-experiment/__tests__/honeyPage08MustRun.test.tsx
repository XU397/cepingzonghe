import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { createElement } from 'react';
import type { MarkObject } from '@shared/services/submission/schema.ts';
import G7HoneyViscosityExperiment from '../Component';
import type { SubmoduleProps } from '../types';

/**
 * HCI-CP-06：D1 必做实验页的帧级集成（真实 Page09，不 stub）。
 *
 * validatePage 的 EXECUTE_EXP 计数规则（requiredExperimentCount=1，
 * 蜂蜜任务自有规则）走真实页面 + 真实提交管线：
 * 未运行 → 下一步 blocked（SUBMIT_ATTEMPT blocked + 不提交）；
 * 运行一次（动画窗口推过后）→ 下一步 success（任务级校验器通过）。
 */

const submitSpy = vi.fn(async (options?: { markOverride?: MarkObject }) => true);

vi.mock('@shared/ui/PageFrame', async () => {
  const ReactModule = await import('react');
  const { useG7HoneyViscosityContext } = await import('../context/G7HoneyViscosityContext');

  const AssessmentPageFrame = ({ children, footerSlot, onNext }: any) => {
    const { currentPageId, operations, validationError } = useG7HoneyViscosityContext();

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

// 除 Page09 外全部 stub（本测试聚焦 D1 页真实链路）
vi.mock('../pages/Page01Notice', () => ({
  default: () => createElement('div', { 'data-testid': 'page-intro_notice' }),
}));
vi.mock('../pages/Page02HoneyIntro', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_intro' }),
}));
vi.mock('../pages/Page03HoneyQuestion', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_question' }),
}));
vi.mock('../pages/Page04HoneyFactorSelection', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_factor_selection' }),
}));
vi.mock('../pages/Page05HoneyHypothesis', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_hypothesis' }),
}));
vi.mock('../pages/Page06HoneyDesign', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_design' }),
}));
vi.mock('../pages/Page07HoneyEvaluation', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_evaluation' }),
}));
vi.mock('../pages/Page08HoneyExperimentIntro', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_experiment_intro' }),
}));
vi.mock('../pages/Page10HoneyAnalysis1', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_analysis_1' }),
}));
vi.mock('../pages/Page11HoneyAnalysis2', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_analysis_2' }),
}));
vi.mock('../pages/Page12HoneyAnalysis3', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_analysis_3' }),
}));
vi.mock('../pages/Page13HoneySolution', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_solution' }),
}));
vi.mock('../pages/Page14HoneyTaskCompletion', () => ({
  default: () => createElement('div', { 'data-testid': 'page-honey_task_finish' }),
}));

const RUNTIME_FLOW_CONTEXT = {
  flowId: 'flow-honey-d1',
  submoduleId: 'g7-honey-viscosity-experiment',
  stepIndex: 0,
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

describe('蜂蜜 D1 必做实验页（requiredExperimentCount=1）帧级集成', () => {
  it('未运行 → blocked；运行一次 → success 且 mark 过任务级校验器', async () => {
    // 真实定时器完成 Suspense 懒加载挂载，再切 fake timers 推进动画窗口
    render(
      createElement(G7HoneyViscosityExperiment, {
        initialPageId: 'honey_simulation_explore',
        userContext: USER_CONTEXT,
        flowContext: RUNTIME_FLOW_CONTEXT,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('honey_simulation_explore');
      },
      { timeout: 5000 }
    );
    // 共享实验面板真实挂载（蜂蜜模型）
    expect(screen.getByRole('button', { name: '计时开始' })).toBeInTheDocument();

    // 未运行：下一步 blocked
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        const attempts = readFrameState().operations.filter(
          op => op.eventType === 'SUBMIT_ATTEMPT'
        );
        expect(attempts.length).toBeGreaterThanOrEqual(1);
      },
      { timeout: 5000 }
    );
    const blockedOps = readFrameState().operations.filter(
      op => op.eventType === 'SUBMIT_ATTEMPT'
    );
    const blockedAttempt = blockedOps[blockedOps.length - 1]!;
    expect((blockedAttempt.value as Record<string, unknown>).validation_status).toBe('blocked');
    expect(submitSpy).not.toHaveBeenCalled();

    vi.useFakeTimers();
    // 运行一次（25℃：最长 16.5s 动画窗口，推过后解锁）
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
      });
      await act(async () => {
        await vi.advanceTimersByTimeAsync(16500);
      });
      const executeCount = readFrameState().operations.filter(
        op => op.eventType === 'EXECUTE_EXP'
      ).length;
      expect(executeCount).toBe(1);

      // 下一步 success：真实提交管线（任务级校验器在 submitImpl 前置链生效）。
      // 次页经 React.lazy 加载——fake timers 会挂起动态 import，成功路径
      // 切回真实定时器走 waitFor（CP-05 waitFor+fake timers 不兼容教训反向应用）。
      vi.useRealTimers();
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
      await waitFor(
        () => {
          expect(readFrameState().currentPageId).toBe('honey_analysis_1');
        },
        { timeout: 5000 }
      );
  });
});
