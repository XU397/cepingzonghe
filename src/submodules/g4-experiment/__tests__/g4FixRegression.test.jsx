import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act, cleanup, waitFor } from '@testing-library/react';

/**
 * HCI-CP-08 修复轮回归（主控终评 FAIL → C8R1/C8R2）：
 * - C8R1(P1)：提交/超时与 mark 构造消费同一同步操作快照——不失焦、
 *   未到 debounce 的提交与自动超时必须携带 TEXT_CHANGE/TEXT_BLUR 收尾
 *   （收编审查者 reviewEvidence 4/4 场景）；
 * - C8R2(P2)：出发站/因素选项的显示标签、事件 metadata 与最终答案
 *   格式化从任务声明同源派生——声明标签变异时三者一致变化（收编
 *   审查者 reviewStationMutation 形态，另补因素页同源对偶）。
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
import { G4_TASK_DECLARATION } from '../declaration';

const validate = createTaskTraceValidator({
  fieldRegistry: g4FieldRegistry,
  contentRegistry: g4ContentRegistry,
  schemaVersionLiteral: G4_SCHEMA_VERSION_LITERAL,
});

const renderPage = (pageId, flowContext) =>
  render(
    <AppContext.Provider value={{ shouldHideTimer: false }}>
      <G4ExperimentComponent
        userContext={{ batchCode: 'FIX', examNo: 'FIX' }}
        initialPageId={pageId}
        flowContext={flowContext}
      />
    </AppContext.Provider>
  );

const marks = () => submitPageMarkData.mock.calls.map(([payload]) => payload.mark ?? payload);
const clickNext = async utils => {
  await act(async () => {
    fireEvent.click(utils.getByTestId('frame-next-button'));
  });
};
const edit = async (el, value, blur = false) => {
  await act(async () => {
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value } });
    if (blur) {
      fireEvent.blur(el);
    }
  });
};

beforeAll(() => {
  if (typeof window.HTMLElement.prototype.scrollTo !== 'function') {
    window.HTMLElement.prototype.scrollTo = () => {};
  }
});
beforeEach(() => {
  submitPageMarkData.mockReset();
  submitPageMarkData.mockResolvedValue({ success: true });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('C8R1 提交/超时与 mark 构造同源（同步操作快照）', () => {
  it('场景 1：页 3 不失焦点提交——mark 含 TEXT_BLUR 全文收尾（审查 REVIEW_NO_BLUR 收编）', async () => {
    const utils = renderPage('problem-identification');
    const textarea = await waitFor(() => {
      const el = utils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    // 聚焦输入且不触发原生 blur、未到 debounce 窗口，直接提交
    await edit(textarea, '短答');
    await clickNext(utils);
    await waitFor(() => expect(marks()).toHaveLength(1));
    const mark = marks()[0];
    expect(() => validate(mark)).not.toThrow();
    // flush('submit') 收尾：TEXT_BLUR 携带全文（C8R1 修复前该事件被
    // dispatch 异步批处理吞掉——mark 只有 START_PAGE/TEXT_FOCUS）
    expect(
      mark.operationList.some(
        op => op.eventType === 'TEXT_BLUR' && op.value.value_after === '短答'
      )
    ).toBe(true);
    expect(
      mark.operationList.some(op => op.eventType === 'TEXT_CHANGE')
    ).toBe(true);
    // 答案与操作链同源
    expect(mark.answerList.some(answer => answer.value === '短答')).toBe(true);
  });

  it('场景 2：页 3 不失焦自动超时——超时 mark 含文本收尾（审查 REVIEW_TIMEOUT_TAIL 收编）', async () => {
    vi.useFakeTimers();
    let remainingTime = 2400;
    const flow = {
      flowId: 'fix-timeout',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      getTimerSnapshot: () => ({ remainingTime, totalSeconds: 2400 }),
    };
    const utils = renderPage('problem-identification', flow);
    const textarea = utils.container.querySelector('#inst_input_question_1');
    expect(textarea).toBeTruthy();
    await edit(textarea, '短答');
    remainingTime = 0;
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    await act(async () => {});
    expect(marks()).toHaveLength(1);
    const mark = marks()[0];
    expect(() => validate(mark)).not.toThrow();
    expect(
      mark.operationList.some(
        op => op.eventType === 'TEXT_BLUR' && op.value.value_after === '短答'
      )
    ).toBe(true);
    expect(
      mark.operationList.some(
        op => op.eventType === 'SUBMIT_ATTEMPT' && op.value.validation_status === 'timeout'
      )
    ).toBe(true);
  });

  it('场景 3：显式 blur 后超时——收尾不回归（审查 REVIEW_BLUR_CONTROL 收编）', async () => {
    vi.useFakeTimers();
    let remainingTime = 2400;
    const flow = {
      flowId: 'fix-blur-control',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      getTimerSnapshot: () => ({ remainingTime, totalSeconds: 2400 }),
    };
    const utils = renderPage('problem-identification', flow);
    const textarea = utils.container.querySelector('#inst_input_question_1');
    expect(textarea).toBeTruthy();
    await edit(textarea, '短答', true);
    remainingTime = 0;
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    await act(async () => {});
    expect(marks()).toHaveLength(1);
    const mark = marks()[0];
    expect(() => validate(mark)).not.toThrow();
    const blurEvents = mark.operationList.filter(
      op => op.eventType === 'TEXT_BLUR' && op.value.value_after === '短答'
    );
    expect(blurEvents.length).toBeGreaterThanOrEqual(1);
  });

  it('场景 4：页 5 里程保持聚焦超时——未失焦里程的全文收尾（审查 REVIEW_MAP_TIMEOUT 收编）', async () => {
    vi.useFakeTimers();
    let remainingTime = 2400;
    const flow = {
      flowId: 'fix-map-timeout',
      submoduleId: 'g4-experiment',
      stepIndex: 0,
      updateModuleProgress: vi.fn(),
      getTimerSnapshot: () => ({ remainingTime, totalSeconds: 2400 }),
    };
    const utils = renderPage('route-analysis', flow);
    const route1 = utils.container.querySelector('[data-mileage-input="route_1"]');
    const route5 = utils.container.querySelector('[data-mileage-input="route_5"]');
    expect(route1).toBeTruthy();
    expect(route5).toBeTruthy();
    await edit(route1, '7.9', true);
    // route_5 保持聚焦（未 blur、未到 debounce）时超时
    await edit(route5, '7.88');
    remainingTime = 0;
    await act(async () => {
      vi.advanceTimersByTime(1000);
    });
    await act(async () => {});
    expect(marks()).toHaveLength(1);
    const mark = marks()[0];
    expect(() => validate(mark)).not.toThrow();
    expect(
      mark.operationList.some(
        op =>
          op.eventType === 'TEXT_BLUR' &&
          op.value.field_id === 'route_map_analysis__mileage_route_5' &&
          op.value.value_after === '7.88'
      )
    ).toBe(true);
    const answerMap = Object.fromEntries(
      mark.answerList.map(answer => [answer.targetElement, answer.value])
    );
    expect(answerMap['P1.05_问题3b：请填写路线5的总路程（单位：千米）。']).toBe('7.88');
  });
});

describe('C8R2 出发站/因素选项同源（声明标签 → DOM/事件/最终答案一致）', () => {
  const stationInstance = () =>
    G4_TASK_DECLARATION.pages
      .find(page => page.pageId === 'station-recommendation')
      .instances.find(instance => instance.instanceId === 'inst_station_selection');
  const factorInstance = () =>
    G4_TASK_DECLARATION.pages
      .find(page => page.pageId === 'factor-analysis')
      .instances.find(instance => instance.instanceId === 'inst_factor_selection');

  afterEach(() => {
    // 变异恢复（原值取自声明初值快照）
    stationInstance().options[0].label = '南充北站';
    factorInstance().options[0].label = '小明家到出发站的路程';
  });

  it('出发站声明标签变异：DOM 选项、SELECT_ANSWER.option_text 与最终答案三者一致（审查 station-source-evidence 收编）', async () => {
    stationInstance().options[0].label = '高铁南充北站';
    const utils = renderPage('station-recommendation');
    // DOM：共享组件按声明标签渲染（'A. ' 前缀 + 变异标签）
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 高铁南充北站'));
    });
    const reason = utils.container.querySelector('#inst_station_reason');
    await edit(reason, '路线1路程最短', true);
    await clickNext(utils);
    await waitFor(() => expect(marks()).toHaveLength(1));
    const mark = marks()[0];
    expect(() => validate(mark)).not.toThrow();
    // 事件：SELECT_ANSWER metadata.option_text=声明标签
    const selected = mark.operationList.find(op => op.eventType === 'SELECT_ANSWER');
    expect(selected.value.metadata.option_text).toBe('高铁南充北站');
    // 最终答案：值回写（站名=声明标签）+格式化（'A. ' 前缀）同源一致
    expect(mark.answerList.some(answer => answer.value === 'A. 高铁南充北站')).toBe(true);
  });

  it('因素声明标签变异：DOM、事件与最终答案格式化一致（Q2 派生路径对偶）', async () => {
    factorInstance().options[0].label = '家到车站的距离';
    const utils = renderPage('factor-analysis');
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 家到车站的距离'));
    });
    await clickNext(utils);
    await waitFor(() => expect(marks()).toHaveLength(1));
    const mark = marks()[0];
    expect(() => validate(mark)).not.toThrow();
    const toggle = mark.operationList.find(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggle.value.metadata.option_label).toBe('家到车站的距离');
    // 答案值=factor 业务 id（departure-distance）→格式化经声明标签派生
    expect(mark.answerList.some(answer => answer.value === 'A. 家到车站的距离')).toBe(true);
  });

  it("恢复原值后基线形态复现（'A. 南充北站' 基线形态）", async () => {
    // 上一用例的 afterEach 已恢复——本用例证明恢复后形态回到基线
    const utils = renderPage('station-recommendation');
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 南充北站'));
    });
    const reason = utils.container.querySelector('#inst_station_reason');
    await edit(reason, '基线复核', true);
    await clickNext(utils);
    await waitFor(() => expect(marks()).toHaveLength(1));
    const mark = marks()[0];
    expect(mark.answerList.some(answer => answer.value === 'A. 南充北站')).toBe(true);
  });
});
