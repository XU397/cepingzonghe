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

describe('页 10-12 保留原行为（legacy 链路零改动）', () => {
  it('页 11 车票计价：旧页面渲染（虚拟键盘）+ blocked 不提交（legacy 提示链路）', async () => {
    const utils = renderModule('ticket-pricing');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('票价')
    );
    // 旧页面隐藏 next-button 存在（legacy 接线）
    expect(utils.container.querySelectorAll('[data-testid="next-button"]').length).toBe(1);
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    // legacy 页 blocked 走页面自身提示（非 L2 footerSlot）
    expect(utils.queryByTestId('g4-l2-validation-error')).toBeNull();
  });

  it('页 10-12 无声明实例（declaration 登记身份、实例空——CP-10 接缝）；页 7-9 已有实例', async () => {
    const { G4_TASK_DECLARATION } = await import('../declaration');
    ['ticket-filter', 'ticket-pricing', 'task-completion'].forEach(pageId => {
      const page = G4_TASK_DECLARATION.pages.find(item => item.pageId === pageId);
      expect(page).toBeTruthy();
      expect(page.instances).toEqual([]);
      expect(page.facts.some(fact => fact.id.startsWith('fact_pending_migration'))).toBe(true);
    });
    ['timeline-planning-tutorial', 'user-solution-design', 'plan-optimization'].forEach(
      pageId => {
        const page = G4_TASK_DECLARATION.pages.find(item => item.pageId === pageId);
        expect(page.instances.length).toBeGreaterThan(0);
      }
    );
  });
});

describe('既有末尾出口（页 12 完成 → Flow onComplete）', () => {
  it('页 12 提交成功后触发 onComplete（Flow 999 出口链路保持）', async () => {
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
    // legacy 页 mark（页码 1.12）
    expect(lastMark().pageNumber).toBe('1.12');
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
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
