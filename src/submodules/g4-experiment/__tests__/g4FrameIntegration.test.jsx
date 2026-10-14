import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react';

/**
 * HCI-CP-08 Frame 集成 + HCI-CP-09 扩展：6→7→8→9→10 连续流、超时 L2
 * 分流（页 5/8）、10-12 legacy 保留、末尾出口。真实 Component+Frame 链路
 * （mock 最底层 submitPageMarkData）。
 */

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('@shared/services/submission/handleSessionExpired.js', () => ({
  handleSessionExpired: vi.fn(),
  default: vi.fn(),
}));

import { submitPageMarkData } from '@shared/services/apiService.js';
import AppContext from '@/context/AppContext';
import { G4ExperimentComponent } from '../Component';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import {
  g4FieldRegistry,
  g4ContentRegistry,
  G4_SCHEMA_VERSION_LITERAL,
} from '../trace/taskRegistries';

const g4TaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: g4FieldRegistry,
  contentRegistry: g4ContentRegistry,
  schemaVersionLiteral: G4_SCHEMA_VERSION_LITERAL,
});

const renderModule = (initialPageId, { flowContext } = {}) =>
  render(
    <AppContext.Provider value={{ shouldHideTimer: false }}>
      <G4ExperimentComponent
        userContext={{ batchCode: 'B01', examNo: 'E01' }}
        initialPageId={initialPageId}
        flowContext={flowContext}
      />
    </AppContext.Provider>
  );

const lastMark = () => {
  const calls = submitPageMarkData.mock.calls;
  const payload = calls[calls.length - 1][0];
  return payload.mark ?? payload;
};

const clickFrameNext = async utils => {
  const button = utils.getByTestId('frame-next-button');
  await act(async () => {
    fireEvent.click(button);
  });
  await act(async () => {});
};

beforeEach(() => {
  submitPageMarkData.mockClear();
});

describe('6→7 过渡（页 6 提交 → 声明式页 7 拖拽演示）', () => {
  it('页 6 提交成功后页 7 渲染（时间规划演示），无向后导航、Frame 参数不变', async () => {
    const utils = renderModule('station-recommendation');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('你建议小明选择哪个车站作为出发站')
    );
    // 完成页 6 作答
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 南充北站'));
    });
    const reason = utils.container.querySelector('#inst_station_reason');
    await act(async () => {
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: '路线1路程最短' } });
      fireEvent.blur(reason);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    expect(lastMark().pageNumber).toBe('1.06');

    // 页 7 声明式组件渲染（时间规划演示页特征——正文从声明同源渲染）
    await waitFor(() =>
      expect(utils.container.textContent).toContain('火车购票：出发时间')
    );
    expect(utils.container.textContent).toContain('① 洗水壶（1分钟）');
    expect(utils.container.textContent).toContain('请点击');
    // 只向前导航：无"上一步"控件；Frame 下一步仍可用
    expect(utils.queryByText('上一步')).toBeNull();
    expect(utils.getByTestId('frame-next-button')).toBeTruthy();
    // 页 7 的演示区渲染（演示页无必答，推进经 Frame 下一步直通——与迁移前一致）
    expect(utils.container.querySelector('[aria-label="任务条拖拽演示"]')).toBeTruthy();
  });
});

describe('6→7→8→9→10 连续流（AC05：迁移页与 legacy 页交界）', () => {
  it('页 6 起连续推进跨 7/8/9 到页 10（页码链 1.06..1.10；页 8/9 提交过任务校验器）', async () => {
    const utils = renderModule('station-recommendation');
    // 页 6
    await waitFor(() =>
      expect(utils.container.textContent).toContain('你建议小明选择哪个车站作为出发站')
    );
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 南充北站'));
    });
    const reason = utils.container.querySelector('#inst_station_reason');
    await act(async () => {
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: '路线1路程最短' } });
      fireEvent.blur(reason);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    expect(lastMark().pageNumber).toBe('1.06');

    // 页 7（演示，无必答）
    await waitFor(() =>
      expect(utils.container.querySelector('[aria-label="任务条拖拽演示"]')).toBeTruthy()
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(2));
    expect(lastMark().pageNumber).toBe('1.07');
    expect(() => g4TaskTraceValidator(lastMark())).not.toThrow();

    // 页 8（方案设计，无必答直通）
    await waitFor(() =>
      expect(utils.container.textContent).toContain('请你拖动长方条')
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(3));
    expect(lastMark().pageNumber).toBe('1.08');
    expect(() => g4TaskTraceValidator(lastMark())).not.toThrow();

    // 页 9（方案评估，无必答直通）
    await waitFor(() =>
      expect(utils.container.textContent).toContain('如下图，小明也提出了一种安排方案。')
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(4));
    expect(lastMark().pageNumber).toBe('1.09');
    expect(() => g4TaskTraceValidator(lastMark())).not.toThrow();

    // 页 10（车票筛选，legacy 页可达）
    await waitFor(() =>
      expect(utils.container.textContent).toContain('车次')
    );
  }, 20000);
});

describe('9→10→11→12 连续流（AC03：十二页矩阵后段 + 完成出口）', () => {
  it('页 9 起连续推进跨 10/11/12 到完成出口（页码链 1.09..1.12；10/11 提交过任务校验器）', async () => {
    const onComplete = vi.fn();
    const flowContext = {
      flowId: 'flow-1',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      onComplete,
    };
    const utils = renderModule('plan-optimization', { flowContext });
    // 页 9（无必答直通）
    await waitFor(() =>
      expect(utils.container.textContent).toContain('如下图，小明也提出了一种安排方案。')
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    expect(lastMark().pageNumber).toBe('1.09');

    // 页 10（车票筛选：声明式筛选渲染，5 车次全表）
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy()
    );
    expect(utils.container.querySelectorAll('[data-filter-row="D163"]').length).toBe(1);
    // 空选 blocked：留痕不提交
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(1);
    await waitFor(() => expect(utils.getByTestId('g4-l2-validation-error')).toBeTruthy());
    // 点亮两个车次（CHECKBOX_TOGGLE）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]'));
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(2));
    expect(lastMark().pageNumber).toBe('1.10');
    expect(() => g4TaskTraceValidator(lastMark())).not.toThrow();

    // 页 11（车票计价：推荐车次单选 + 理由 + 键盘）
    await waitFor(() =>
      expect(
        utils.container.querySelector('[data-filter-table="inst_page11_filter"]')
      ).toBeTruthy()
    );
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]'));
      const reason = utils.container.querySelector('#inst_page11_recommend_reason');
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: '到达时间最早且有余票' } });
      fireEvent.blur(reason);
      fireEvent.click(utils.container.querySelector('[data-pricing-key="1"]'));
      fireEvent.click(utils.container.querySelector('[data-pricing-key="4"]'));
      fireEvent.click(utils.container.querySelector('[data-pricing-key="8"]'));
      const total = utils.container.querySelector('[data-total-price-input="inst_page11_pricing"]');
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '352' } });
      fireEvent.blur(total);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(3));
    expect(lastMark().pageNumber).toBe('1.11');
    expect(() => g4TaskTraceValidator(lastMark())).not.toThrow();

    // 页 12（完成页：正文从声明渲染 → 下一步 → L2 mark + onComplete）
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成'));
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(4));
    expect(lastMark().pageNumber).toBe('1.12');
    expect(() => g4TaskTraceValidator(lastMark())).not.toThrow();
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  }, 30000);
});

describe('超时分流（L2 页走 Frame submitOnTimeout 通道）', () => {
  it('L2 页（页 5）超时：l2 超时 mark（TIMER_COMPLETE+SUBMIT_ATTEMPT timeout，actor=system）+ 跳完成页', async () => {
    const flowContext = {
      flowId: 'flow-1',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      getTimerSnapshot: () => ({ remainingTime: 0, totalSeconds: 2400 }),
    };
    const utils = renderModule('route-analysis', { flowContext });
    await waitFor(() => {
      expect(utils.container.querySelector('[data-route-map="inst_route_map_analysis"]')).toBeTruthy();
    });
    await waitFor(
      () => expect(submitPageMarkData.mock.calls.length).toBe(1),
      { timeout: 5000 }
    );
    const mark = lastMark();
    // L2 超时管线：appendL2TimeoutOperations 补 TIMER_COMPLETE + SUBMIT_ATTEMPT(timeout)
    expect(mark.pageNumber).toBe('1.05');
    const eventTypes = mark.operationList.map(op => op.eventType);
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes).toContain('TIMER_COMPLETE');
    const timeoutSubmit = mark.operationList.find(
      op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'timeout'
    );
    expect(timeoutSubmit).toBeTruthy();
    expect(timeoutSubmit.value.metadata.actor).toBe('system');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    // 跳转到完成页（保留原跳转目标）
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成'));
  }, 15000);

  it('L2 页（页 8，CP-09）超时：方案页超时 mark 过任务校验器 + 跳完成页', async () => {
    const flowContext = {
      flowId: 'flow-1',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      getTimerSnapshot: () => ({ remainingTime: 0, totalSeconds: 2400 }),
    };
    const utils = renderModule('user-solution-design', { flowContext });
    await waitFor(() => {
      expect(
        utils.container.querySelector('[data-timeline-board="inst_solution_plan_one"]')
      ).toBeTruthy();
    });
    await waitFor(
      () => expect(submitPageMarkData.mock.calls.length).toBe(1),
      { timeout: 5000 }
    );
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.08');
    const eventTypes = mark.operationList.map(op => op.eventType);
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes).toContain('TIMER_COMPLETE');
    expect(eventTypes).toContain('SUBMIT_ATTEMPT');
    // 无必答（方案未放置）超时不阻断：missing_fields 为空
    const timeoutSubmit = mark.operationList.find(
      op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'timeout'
    );
    expect(timeoutSubmit).toBeTruthy();
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成'));
  }, 15000);
});

describe('页 10-12 迁移形态（HCI-CP-10：声明实例 + L2 提交）', () => {
  it('页 11 车票计价：声明式组件渲染（共享键盘）+ 空白 blocked 走 L2 footerSlot', async () => {
    const utils = renderModule('ticket-pricing');
    await waitFor(() =>
      expect(
        utils.container.querySelector('[data-pricing-keyboard="inst_page11_pricing"]')
      ).toBeTruthy()
    );
    // 声明式共享键盘渲染（旧隐藏 next-button 接线退役）
    expect(utils.container.querySelectorAll('[data-testid="next-button"]').length).toBe(0);
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    // L2 blocked：SUBMIT_ATTEMPT(blocked) 留痕 + footerSlot 提示（旧文案首分支）
    await waitFor(() => expect(utils.getByTestId('g4-l2-validation-error')).toBeTruthy());
    expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe('请选择推荐的车次');
  });

  it('页 10-12 有声明实例（declaration 登记身份 + 实例齐备——CP-10 迁移完成）', async () => {
    const { G4_TASK_DECLARATION } = await import('../declaration');
    ['ticket-filter', 'ticket-pricing', 'task-completion'].forEach(pageId => {
      const page = G4_TASK_DECLARATION.pages.find(item => item.pageId === pageId);
      expect(page).toBeTruthy();
      expect(page.instances.length).toBeGreaterThan(0);
      expect(page.facts.some(fact => fact.id.startsWith('fact_pending_migration'))).toBe(false);
    });
  });

  it('页 11 超时（CP-10）：L2 超时 mark（TIMER_COMPLETE+SUBMIT_ATTEMPT timeout，actor=system）+ 跳完成页', async () => {
    const flowContext = {
      flowId: 'flow-1',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      getTimerSnapshot: () => ({ remainingTime: 0, totalSeconds: 2400 }),
    };
    const utils = renderModule('ticket-pricing', { flowContext });
    await waitFor(() => {
      expect(
        utils.container.querySelector('[data-filter-table="inst_page11_filter"]')
      ).toBeTruthy();
    });
    await waitFor(
      () => expect(submitPageMarkData.mock.calls.length).toBe(1),
      { timeout: 5000 }
    );
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.11');
    const eventTypes = mark.operationList.map(op => op.eventType);
    expect(eventTypes).toContain('START_PAGE');
    expect(eventTypes).toContain('TIMER_COMPLETE');
    const timeoutSubmit = mark.operationList.find(
      op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'timeout'
    );
    expect(timeoutSubmit.value.metadata.actor).toBe('system');
    // 必答缺失经 missing_fields 表达（占位答案 legacy 通道不再适用）
    expect(timeoutSubmit.value.metadata.missing_fields).toContain('recommended_train_selection');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成'));
  }, 15000);
});

describe('既有末尾出口（页 12 完成 → Flow onComplete）', () => {
  it('页 12 提交成功后触发 onComplete（Flow 999 出口链路保持；L2 mark 过任务校验器）', async () => {
    const onComplete = vi.fn();
    const flowContext = {
      flowId: 'flow-1',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      onComplete,
    };
    const utils = renderModule('task-completion', { flowContext });
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成'));
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    // L2 页 mark（页码 1.12；纯 START_PAGE+SUBMIT_ATTEMPT(success)，无作答）
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.12');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    expect(mark.answerList).toEqual([]);
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    // 完成后不重复触发（防重入由 Flow completionSignaled 承载——onComplete 只调一次）
    expect(onComplete).toHaveBeenCalledTimes(1);
  });
});

describe('无 Flow 页码兜底（C7R4 同款口径）', () => {
  it('L2 页无 flowContext 时页码第一段=1（与事件前缀同源）', async () => {
    const utils = renderModule('problem-identification');
    const textarea = await waitFor(() => {
      const el = utils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    await act(async () => {
      fireEvent.change(textarea, { target: { value: '无 Flow 探针' } });
      fireEvent.blur(textarea);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.03');
    mark.operationList.forEach(op => {
      if (op.eventType === 'SUBMIT_ATTEMPT') {
        expect(op.targetElement).toContain('P1.03_');
      }
    });
  });
});

describe('AC04 专项回归（HCI-CP-10：入口/页码恢复/隐藏导航/会话失效）', () => {
  it('页 10/11/12 经 initialPageId 直入（会话级恢复入口）；Frame 步数/计时可见；无向后导航', async () => {
    const expectations = [
      { pageId: 'ticket-filter', probe: '[data-filter-table="inst_page10_filter"]' },
      { pageId: 'ticket-pricing', probe: '[data-pricing-keyboard="inst_page11_pricing"]' },
      { pageId: 'task-completion', probe: 'img[alt="小明一家在成都旅游"]' },
    ];
    for (const { pageId, probe } of expectations) {
      const utils = renderModule(pageId);
      await waitFor(() => expect(utils.container.querySelector(probe)).toBeTruthy());
      // 无向后导航（只向前）
      expect(utils.queryByText('上一步')).toBeNull();
      expect(utils.getByTestId('frame-next-button')).toBeTruthy();
      // 进度导航可见（页序步进条渲染；hidden 仅注意事项页）
      expect(utils.container.textContent).toContain('进度');
      // 计时可见（experiment 模式；隐藏计时只在注意事项页）
      expect(utils.container.textContent).toContain('剩余时间');
      utils.unmount();
    }
  });

  it('注意事项页隐藏导航/计时不变（navigationMode=hidden 语义保留）', async () => {
    const utils = renderModule('notices');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('我已阅读并理解火车购票注意事项')
    );
    expect(utils.queryByText('剩余时间')).toBeNull();
    expect(utils.queryByText('进度')).toBeNull();
  });

  it('会话失效：401 提交失败走统一 handleSessionExpired（页面不崩溃、不推进）', async () => {
    const handleSessionExpiredModule = await import(
      '@shared/services/submission/handleSessionExpired.js'
    );
    // usePageSubmission 消费命名导出 handleSessionExpired（PageRouter 的
    // legacy 401 路径消费 default——mock 两者）
    const spy = handleSessionExpiredModule.handleSessionExpired;
    spy.mockClear();
    submitPageMarkData.mockResolvedValueOnce({ code: 401, message: 'session已过期' });
    const utils = renderModule('ticket-filter');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy()
    );
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    await waitFor(() => expect(spy).toHaveBeenCalled());
    // 会话失效不推进（仍在页 10；统一登出流程承载后续跳转）
    expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy();
  });
});
