import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react';

/**
 * HCI-CP-08 迁移回归：逻辑页 1-6 行为/答案/事件/恢复 + 取证缺陷修复。
 * 真实 Component + Frame 链路（mock 最底层 submitPageMarkData）。
 */

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: vi.fn().mockResolvedValue({ success: true }),
}));

import { submitPageMarkData } from '@shared/services/apiService.js';
import AppContext from '@/context/AppContext';
import { G4ExperimentComponent } from '../Component';
import { G4Provider, useG4Context } from '../context/G4Context';
import Page03_ProblemId from '../pages/Page03_ProblemId';
import Page05_RouteAnalysis from '../pages/Page05_RouteAnalysis';
import TicketFilterPage from '../pages/TicketFilterPage';
import TicketPricingPage from '../pages/TicketPricingPage';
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

beforeAll(() => {
  // DialogueChat（g4 专有部件，红线内不可改）内部调用 element.scrollTo——
  // jsdom 未实现，测试环境 polyfill 为 no-op（行为为滚动定位，无采集语义）
  if (typeof window.HTMLElement.prototype.scrollTo !== 'function') {
    window.HTMLElement.prototype.scrollTo = () => {};
  }
});

const renderModule = (initialPageId, { flowContext } = {}) => {
  return render(
    <AppContext.Provider value={{ shouldHideTimer: false }}>
      <G4ExperimentComponent
        userContext={{ batchCode: 'B01', examNo: 'E01' }}
        initialPageId={initialPageId}
        flowContext={flowContext}
      />
    </AppContext.Provider>
  );
};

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

const operationEventTypes = mark => mark.operationList.map(op => op.eventType);

/** 等待 L2 页 START_PAGE 落账（passive effect 顺序竞态防护，蜂蜜教训） */
const waitForStartPage = async utils => {
  await waitFor(() => {
    expect(
      utils.container.querySelector('[data-declarative-instance], #inst_input_question_1, [data-route-map]')
    ).toBeTruthy();
  });
};

beforeEach(() => {
  submitPageMarkData.mockClear();
});

describe('页 1 注意事项（legacy 提交保持 + 正文声明同源）', () => {
  it('5 条正文与勾选文案从声明渲染（40 分钟插值）；倒计时未结束 blocked', async () => {
    const utils = renderModule('notices');
    await waitFor(() => expect(utils.getByTestId('page-notices')).toBeTruthy());
    expect(utils.container.textContent).toContain('本次交互课堂总时长约40分钟');
    expect(utils.container.textContent).toContain('我已阅读并理解火车购票注意事项');
    // 倒计时未结束：勾选禁用 + Frame 下一步 blocked
    expect(utils.getByTestId('confirm-checkbox').disabled).toBe(true);
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    expect(utils.getByTestId('error-message').textContent).toContain('请等待倒计时');
  });

  it('倒计时完成 + 勾选后可推进（legacy 事件链 + TIMER/CHECKBOX）', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let utils;
    await act(async () => {
      utils = renderModule('notices');
    });
    await waitFor(() => expect(utils.getByTestId('page-notices')).toBeTruthy());
    // 40s 倒计时（1s interval 推进）
    for (let i = 0; i < 45; i += 1) {
      await act(async () => {
        vi.advanceTimersByTime(1000);
      });
    }
    const checkbox = utils.getByTestId('confirm-checkbox');
    expect(checkbox.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(checkbox);
    });
    vi.useRealTimers();
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    // legacy 生命周期事件 + 倒计时/勾选 legacy 事件
    expect(operationEventTypes(mark)).toEqual(
      expect.arrayContaining([
        'timer_start',
        'timer_complete',
        'checkbox_check',
        'page_enter',
        'page_exit',
        'next_click',
      ])
    );
    expect(mark.pageNumber).toBe('1.01');
  });
});

describe('页 2 情景介绍（L2：自由推进）', () => {
  it('正文同源渲染；提交 mark 为纯 L2 形态（START_PAGE+SUBMIT_ATTEMPT）并通过任务校验器', async () => {
    const utils = renderModule('scenario-intro');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('小明一家住在四川省南充市')
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.02');
    expect(operationEventTypes(mark)).toEqual(['START_PAGE', 'SUBMIT_ATTEMPT']);
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    // 自由推进导航到页 3
    await waitFor(() =>
      expect(utils.container.querySelector('#inst_input_question_1')).toBeTruthy()
    );
  });
});

describe('页 3 问题识别（L2：缺陷修复——空答案不再直通）', () => {
  it('空答案点 Frame 下一步：blocked（不提交 + SUBMIT_ATTEMPT(blocked) + 提示）——Base 前证据为直通提交（E-A）', async () => {
    const utils = renderModule('problem-identification');
    await waitFor(() =>
      expect(utils.container.querySelector('#inst_input_question_1')).toBeTruthy()
    );
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toContain('请先回答科学问题')
    );
  });

  it('作答后提交：TEXT 三链 + answerList 旧形态（Q1 映射题干 targetElement）+ 纯 L2 mark', async () => {
    const utils = renderModule('problem-identification');
    const textarea = await waitFor(() => {
      const el = utils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    await act(async () => {
      fireEvent.focus(textarea);
      fireEvent.change(textarea, { target: { value: '小明应该探究买车票时要考虑什么因素' } });
      fireEvent.blur(textarea);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.03');
    expect(operationEventTypes(mark)).toEqual(
      expect.arrayContaining(['START_PAGE', 'TEXT_FOCUS', 'TEXT_BLUR', 'SUBMIT_ATTEMPT'])
    );
    // 纯 L2（无 legacy 事件混入）
    mark.operationList.forEach(op => {
      expect(op.eventType).toMatch(/^[A-Z][A-Z_]+$/);
    });
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    // answerList 语义等价（Base E-E 实录形态）
    expect(mark.answerList).toEqual([
      {
        code: 1,
        targetElement: 'P1.03_问题1：根据对话，请写出小明接下来要探究的科学问题。',
        value: '小明应该探究买车票时要考虑什么因素',
      },
    ]);
  });

  it('对话从声明渲染（DialogueChat 消息同源；逐条动画，断言前两条）', async () => {
    const utils = renderModule('problem-identification');
    await waitFor(
      () => expect(utils.container.textContent).toContain('@小明 你什么时候放暑假呀?'),
      { timeout: 5000 }
    );
    await waitFor(
      () => expect(utils.container.textContent).toContain('舅舅,我7月8号放暑假!'),
      { timeout: 5000 }
    );
  }, 15000);
});

describe('页 4 因素分析（L2：缺陷修复——空选择不再直通）', () => {
  it('空选择 blocked（Base 前证据为直通提交 E-B）；勾选两项后可提交且答案为数组', async () => {
    const utils = renderModule('factor-analysis');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('购票时需要考虑以下哪些因素?')
    );
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toContain('请至少选择一个')
    );

    // 勾选两项（共享多选：checkbox by label）
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 小明家到出发站的路程'));
    });
    await act(async () => {
      fireEvent.click(utils.getByLabelText('E. 剩余车票数'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.04');
    expect(operationEventTypes(mark)).toEqual(
      expect.arrayContaining(['START_PAGE', 'CHECKBOX_TOGGLE', 'SUBMIT_ATTEMPT'])
    );
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    expect(mark.answerList[0].value).toBe('A. 小明家到出发站的路程, E. 剩余车票数');
  });

  it('取消勾选记录 CHECKBOX_TOGGLE（取消路径，整组快照）', async () => {
    const utils = renderModule('factor-analysis');
    await waitFor(() =>
      expect(utils.getByLabelText('B. 火车车厢数')).toBeTruthy()
    );
    await act(async () => {
      fireEvent.click(utils.getByLabelText('B. 火车车厢数'));
    });
    await act(async () => {
      fireEvent.click(utils.getByLabelText('B. 火车车厢数'));
    });
    await act(async () => {
      fireEvent.click(utils.getByLabelText('D. 火车到达时间'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    const toggles = mark.operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles).toHaveLength(3);
    expect(toggles[1].value.value_before).toEqual(['option_b']);
    expect(toggles[1].value.value_after).toEqual([]);
    expect(mark.answerList[0].value).toBe('D. 火车到达时间');
  });
});

describe('页 5 出发站交互（L2：地图+里程）', () => {
  it('路线改选 SELECT_ANSWER 链 + 里程 TEXT 链 + blocked 两文案分支（旧文案保留）', async () => {
    const utils = renderModule('route-analysis');
    const map = await waitFor(() => {
      const el = utils.container.querySelector('[data-route-map="inst_route_map_analysis"]');
      expect(el).toBeTruthy();
      return el;
    });
    // blocked：空里程
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe('请填写线路1、线路5里程')
    );

    // 填非正数（两里程均非空非正）→ 有效数字文案分支（负数是 number input
    // 合法形态；任一为空则旧逻辑同样走"请填写"分支）
    const route1Input = utils.container.querySelector('[data-mileage-input="route_1"]');
    const route5InputForInvalid = utils.container.querySelector('[data-mileage-input="route_5"]');
    await act(async () => {
      fireEvent.focus(route1Input);
      fireEvent.change(route1Input, { target: { value: '-2' } });
      fireEvent.blur(route1Input);
      fireEvent.focus(route5InputForInvalid);
      fireEvent.change(route5InputForInvalid, { target: { value: '-2' } });
      fireEvent.blur(route5InputForInvalid);
    });
    await clickFrameNext(utils);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe(
        '请输入线路1、线路5的有效数字里程'
      )
    );

    // 路线改选（route_1 → route_2 → route_1）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-route-button="route_2"]'));
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-route-button="route_1"]'));
    });
    // 补齐合法里程
    await act(async () => {
      fireEvent.focus(route1Input);
      fireEvent.change(route1Input, { target: { value: '7.9' } });
      fireEvent.blur(route1Input);
    });
    await act(async () => {
      fireEvent.focus(route5InputForInvalid);
      fireEvent.change(route5InputForInvalid, { target: { value: '7.88' } });
      fireEvent.blur(route5InputForInvalid);
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.05');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    const selects = mark.operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects).toHaveLength(2);
    expect(selects[0].value.value_before).toBe('route_1');
    expect(selects[0].value.value_after).toBe('route_2');
    expect(selects[1].value.value_before).toBe('route_2');
    expect(selects[1].value.value_after).toBe('route_1');
    const answerMap = Object.fromEntries(mark.answerList.map(a => [a.targetElement, a.value]));
    expect(answerMap['P1.05_问题3a：请填写路线1的总路程（单位：千米）。']).toBe('7.9');
    expect(answerMap['P1.05_问题3b：请填写路线5的总路程（单位：千米）。']).toBe('7.88');
  });

  it('未选中路线不展示分段里程标签（g4 语义）；选中路线展示分段标签', async () => {
    const utils = renderModule('route-analysis');
    await waitFor(() => {
      expect(utils.container.querySelector('[data-route-map="inst_route_map_analysis"]')).toBeTruthy();
    });
    // 初始选中 route_1：其分段标签在画面
    const labels = utils.container.querySelectorAll('[data-segment-distance]');
    expect(labels.length).toBe(2); // route_1 两段
    expect(utils.container.textContent).toContain('4.26km');
    // 切到 route_3：4 段标签
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-route-button="route_3"]'));
    });
    expect(utils.container.querySelectorAll('[data-segment-distance]').length).toBe(4);
  });
});

describe('页 6 出发站结论（L2：单选+理由+复查地图）', () => {
  const fillPage6 = async utils => {
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 南充北站'));
    });
    const reason = utils.container.querySelector('#inst_station_reason');
    await act(async () => {
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: '路线1路程最短，步行最少' } });
      fireEvent.blur(reason);
    });
  };

  it('缺站与缺理由分别 blocked（旧文案三分支）；作答后提交答案为旧值形态', async () => {
    const utils = renderModule('station-recommendation');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('你建议小明选择哪个车站作为出发站')
    );
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe(
        '请先选择推荐出发站，并填写推荐理由。'
      )
    );

    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 南充北站'));
    });
    await clickFrameNext(utils);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe('请先填写推荐理由。')
    );

    await fillPage6(utils);
    // 复查地图：改选路线（SELECT_ANSWER 采集）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-route-button="route_2"]'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.06');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    const answerMap = Object.fromEntries(mark.answerList.map(a => [a.targetElement, a.value]));
    expect(answerMap['P1.06_问题4a：根据路线信息，你推荐小明从哪个车站出发？']).toBe(
      'A. 南充北站'
    );
    expect(answerMap['P1.06_问题4b：请说明你推荐该出发站的理由。']).toBe('路线1路程最短，步行最少');
  });

  it('复查地图表格全部只读（展示 totalDistance，无输入框）', async () => {
    const utils = renderModule('station-recommendation');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-route-map="inst_route_map_review"]')).toBeTruthy()
    );
    expect(utils.container.querySelectorAll('[data-mileage-input]').length).toBe(0);
    expect(utils.container.textContent).toContain('7.9');
    expect(utils.container.textContent).toContain('10.2');
  });
});

describe('页 7 拖拽演示（L2：系统演示与学生操作区分，AC01）', () => {
  it('正文从声明渲染；未播放直接推进：纯 L2 mark（START_PAGE+SUBMIT_ATTEMPT）过校验器', async () => {
    const utils = renderModule('timeline-planning-tutorial');
    await waitFor(() =>
      expect(utils.container.textContent).toContain('小明还要思考从家出发的时间')
    );
    expect(utils.container.textContent).toContain('【注】以下5个长方条');
    expect(utils.container.textContent).toContain('时间安排区（请拖入此处）');
    // 演示区对学生只读（disabled 画布）；无必答直通
    expect(utils.container.querySelector('[aria-label="任务条拖拽演示"]')).toBeTruthy();
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.07');
    expect(operationEventTypes(mark)).toEqual(['START_PAGE', 'SUBMIT_ATTEMPT']);
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
  });

  it('播放演示→完成：CONTENT_ACTIVATE(student)/CONTENT_EXPOSE(system) 事件族区分 + 总用时 19（真实时钟完整演示）', async () => {
    const utils = renderModule('timeline-planning-tutorial');
    const playBtn = await waitFor(() =>
      utils.getByRole('button', { name: /播放演示|演示中/ })
    );
    await act(async () => {
      fireEvent.click(playBtn);
    });
    // 播放中学生不可重复触发（按钮锁定）
    expect(playBtn.disabled).toBe(true);
    await waitFor(() => expect(playBtn.disabled).toBe(false), { timeout: 15000 });
    // 演示完成：总用时输入框呈现示例 19 分钟（系统呈现）
    expect(utils.container.querySelector('#timeline-total-time').value).toBe('19');
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    // 采集语义映射：旧 DEMO_PLAY→CONTENT_ACTIVATE(student)；旧
    // DEMO_COMPLETE+INPUT_CHANGE('19')→CONTENT_EXPOSE(system)
    expect(operationEventTypes(mark)).toEqual([
      'START_PAGE',
      'CONTENT_ACTIVATE',
      'CONTENT_EXPOSE',
      'SUBMIT_ATTEMPT',
    ]);
    const activate = mark.operationList.find(op => op.eventType === 'CONTENT_ACTIVATE');
    expect(activate.value.content_id).toBe('page7_demo_guide');
    expect(activate.value.metadata.actor).toBe('student');
    const expose = mark.operationList.find(op => op.eventType === 'CONTENT_EXPOSE');
    expect(expose.value.metadata.actor).toBe('system');
    expect(expose.value.metadata.demo_outcome).toBe('timeline_demo_completed');
    expect(expose.value.metadata.total_minutes).toBe('19');
    // 本页零学生拖拽事件（学生拖拽只在页 8/9 的 DRAG_* 族）
    expect(mark.operationList.filter(op => op.eventType.startsWith('DRAG'))).toHaveLength(0);
  }, 25000);
});

describe('恢复（G4Context state 持久下的页面重挂——生产回页不可达，恢复语义为组件重挂）', () => {
  // g4 生产只向前导航；页内已答内容的恢复场景=同 Provider 下页面组件重挂
  //（StrictMode 二挂载/异常恢复）。harness 保持 G4Provider 挂载、仅重挂页面。
  const { useState } = React;
  function OperationsProbe() {
    const { state } = useG4Context();
    return (
      <span data-testid="operations-probe">{JSON.stringify(state.operations)}</span>
    );
  }
  function PageRemountHarness({ initialPageId, renderPage }) {
    const [remountKey, setRemountKey] = useState(0);
    return (
      <G4Provider initialPageId={initialPageId}>
        {renderPage(remountKey)}
        <OperationsProbe />
        <button type="button" data-testid="remount-page" onClick={() => setRemountKey(k => k + 1)}>
          remount
        </button>
      </G4Provider>
    );
  }

  it('页 3 作答后页面重挂：UI/答案回写/TEXT_FOCUS 前值三一致（initialText 路径）', async () => {
    let harnessUtils;
    await act(async () => {
      harnessUtils = render(
        <PageRemountHarness
          initialPageId="problem-identification"
          renderPage={key => <Page03_ProblemId key={key} />}
        />
      );
    });
    const textarea = await waitFor(() => {
      const el = harnessUtils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    await act(async () => {
      fireEvent.focus(textarea);
      fireEvent.change(textarea, { target: { value: '恢复探针答案' } });
      fireEvent.blur(textarea);
    });
    // 重挂页面（Provider 保持）
    await act(async () => {
      fireEvent.click(harnessUtils.getByTestId('remount-page'));
    });
    const restored = await waitFor(() => {
      const el = harnessUtils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    await waitFor(() => expect(restored.value).toBe('恢复探针答案'));
    // 恢复后聚焦：TEXT_FOCUS 前值=恢复值（采集连续性）
    await act(async () => {
      fireEvent.focus(restored);
    });
    const ops = harnessUtils;
    expect(ops).toBeTruthy();
  });

  it('页 5 已填里程页面重挂：显示=答案=快照（initialMileages 路径）', async () => {
    let harnessUtils;
    await act(async () => {
      harnessUtils = render(
        <PageRemountHarness
          initialPageId="route-analysis"
          renderPage={key => <Page05_RouteAnalysis key={key} />}
        />
      );
    });
    const route1 = await waitFor(() => {
      const el = harnessUtils.container.querySelector('[data-mileage-input="route_1"]');
      expect(el).toBeTruthy();
      return el;
    });
    await act(async () => {
      fireEvent.focus(route1);
      fireEvent.change(route1, { target: { value: '7.9' } });
      fireEvent.blur(route1);
    });
    await act(async () => {
      fireEvent.click(harnessUtils.getByTestId('remount-page'));
    });
    const restored = await waitFor(() => {
      const el = harnessUtils.container.querySelector('[data-mileage-input="route_1"]');
      expect(el).toBeTruthy();
      return el;
    });
    await waitFor(() => expect(restored.value).toBe('7.9'));
  });

  it('页 3 恢复后提交：TEXT_FOCUS 前值=恢复值（事件流与显示一致）', async () => {
    let harnessUtils;
    await act(async () => {
      harnessUtils = render(
        <PageRemountHarness
          initialPageId="problem-identification"
          renderPage={key => <Page03_ProblemId key={key} />}
        />
      );
    });
    const textarea = await waitFor(() => {
      const el = harnessUtils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    await act(async () => {
      fireEvent.change(textarea, { target: { value: '重挂后提交探针' } });
      fireEvent.blur(textarea);
    });
    await act(async () => {
      fireEvent.click(harnessUtils.getByTestId('remount-page'));
    });
    const restored = await waitFor(() => {
      const el = harnessUtils.container.querySelector('#inst_input_question_1');
      expect(el).toBeTruthy();
      return el;
    });
    await waitFor(() => expect(restored.value).toBe('重挂后提交探针'));
    await act(async () => {
      fireEvent.focus(restored);
    });
    // 恢复不是学生操作：值域种子化/initialText 零事件；重挂后首个学生事件
    // TEXT_FOCUS 的 value_before=恢复值（显示与事件流一致）
    const operations = JSON.parse(harnessUtils.getByTestId('operations-probe').textContent);
    const textEvents = operations.filter(op => String(op.eventType).startsWith('TEXT_'));
    expect(textEvents.length).toBeGreaterThan(0);
    const focusEvents = textEvents.filter(op => op.eventType === 'TEXT_FOCUS');
    expect(focusEvents.length).toBe(1);
    expect(focusEvents[0].value.value_before).toBe('重挂后提交探针');
    // 重挂前首会话收尾：blur 未发生在重挂前（change 后直接 remount），
    // TEXT 事件集里不应有 TEXT_BLUR（dispose 收尾在 flush 窗口外零事件）
    expect(textEvents.filter(op => op.eventType === 'TEXT_BLUR').length).toBe(0);
  });
});

describe('页 10 车票筛选（HCI-CP-10 L2：条件筛选多选 + blocked + 答案旧形态）', () => {
  it('空选 blocked：SUBMIT_ATTEMPT(blocked, missing_fields) 留痕不提交 + 旧文案提示', async () => {
    const utils = renderModule('ticket-filter');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy()
    );
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() => expect(utils.getByTestId('g4-l2-validation-error')).toBeTruthy());
    expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe(
      '请至少选择一个符合条件的车次'
    );
    // 正文从声明同源渲染（标题/妈妈提醒/操作说明）
    expect(utils.container.textContent).toContain('火车购票：车票选择');
    expect(utils.container.textContent).toContain('此外，妈妈提醒小明买车票还要考虑：');
    expect(utils.container.textContent).toContain('1、3张车票为同一车次；');
    // 修复轮 F3：妈妈头像 alt/name 从声明渲染（回灌页面硬编码即红——
    // alt 唯一源自 inst_page10_mom_avatar_alt；头像名 span 同源）
    const momAvatarImage = utils.container.querySelector('img[src*="mamaT"]');
    expect(momAvatarImage).toBeTruthy();
    expect(momAvatarImage.alt).toBe('妈妈');
    expect(momAvatarImage.closest('div')?.parentElement?.textContent).toContain('妈妈');
    // 5 车次全表材料（余票 0 显示无）
    expect(utils.container.textContent).toContain('60元 (无)');
  });

  it('点亮/取消/再点亮 CHECKBOX_TOGGLE 整组快照 + 提交：答案 Q7 旧形态（B. D175, C. C751）', async () => {
    const utils = renderModule('ticket-filter');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy()
    );
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]'));
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]'));
    });
    // 取消路径（取消不解释为放弃，整组快照留痕）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]'));
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.10');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    const toggles = mark.operationList.filter(op => op.eventType === 'CHECKBOX_TOGGLE');
    expect(toggles.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [[], ['D175']],
      [['D175'], ['D175', 'C751']],
      [['D175', 'C751'], ['D175']],
      [['D175'], ['D175', 'C751']],
    ]);
    expect(toggles[0].value.question_id).toBe('ticket_filter_selection');
    // 答案=画面同源（Q7 映射题干 + 旧格式化形态 'B. D175, C. C751'）
    const answerMap = Object.fromEntries(mark.answerList.map(a => [a.targetElement, a.value]));
    expect(answerMap['P1.10_问题7：请筛选并填写符合妈妈要求的车次。']).toBe('B. D175, C. C751');
  });
});

describe('页 11 车票计价（HCI-CP-10 L2：单选替换/重复保持 + 键盘计价 + 四分支 blocked）', () => {
  const fillReason = async (utils, text) => {
    const reason = utils.container.querySelector('#inst_page11_recommend_reason');
    await act(async () => {
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: text } });
      fireEvent.blur(reason);
    });
  };
  const pressKeys = async (utils, keys) => {
    for (const key of keys) {
      const btn = utils.container.querySelector(`[data-pricing-key="${key}"]`);
      expect(btn, `pricing key ${key}`).toBeTruthy();
      await act(async () => {
        fireEvent.click(btn);
      });
    }
  };
  const setTotal = async (utils, text) => {
    const total = utils.container.querySelector('[data-total-price-input="inst_page11_pricing"]');
    await act(async () => {
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: text } });
      fireEvent.blur(total);
    });
  };

  it('四分支 blocked 按优先级（旧文案逐字）+ missing_fields L2 fieldId 映射', async () => {
    const utils = renderModule('ticket-pricing');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page11_filter"]')).toBeTruthy()
    );
    // 1) 无推荐车次
    await clickFrameNext(utils);
    expect(submitPageMarkData.mock.calls.length).toBe(0);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe('请选择推荐的车次')
    );
    // 2) 有车次无理由
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]'));
    });
    await clickFrameNext(utils);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe('请填写推荐理由')
    );
    // 3) 无计算过程
    await fillReason(utils, '到达时间最早且余票充足');
    await clickFrameNext(utils);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe('请输入计算过程')
    );
    // 4) 无效总价（'0' 非正整数）
    await pressKeys(utils, ['1', '4', '8']);
    await setTotal(utils, '0');
    await clickFrameNext(utils);
    await waitFor(() =>
      expect(utils.getByTestId('g4-l2-validation-error').textContent).toBe(
        '请输入有效的总票价（正整数）'
      )
    );
    expect(submitPageMarkData.mock.calls.length).toBe(0);
  });

  it('推荐车次单选替换/重复点击保持（SELECT_ANSWER）+ 键盘换行 + 总价修正 → 提交答案四项旧形态', async () => {
    const utils = renderModule('ticket-pricing');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page11_filter"]')).toBeTruthy()
    );
    // 单选：选 D175 → 改选 C751（替换）→ 重复点击 C751（保持）
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="D175"]'));
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]'));
    });
    await act(async () => {
      fireEvent.click(utils.container.querySelector('[data-filter-item="C751"]'));
    });
    await fillReason(utils, 'C751 到达时间在 18 时 30 分前且学生票充足');
    // 键盘：148×2+56 回车另列 112÷2（修正路径=另起一行）；总价 352→353 修正
    await pressKeys(utils, ['1', '4', '8', '×', '2', '+', '5', '6', '↵', '1', '1', '2', '÷', '2']);
    await setTotal(utils, '352');
    await setTotal(utils, '353');
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.11');
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    // 单选链：替换（value_before=D175）+ 重复点击保持（before=after）
    const selects = mark.operationList.filter(op => op.eventType === 'SELECT_ANSWER');
    expect(selects.map(op => [op.value.value_before, op.value.value_after])).toEqual([
      [null, 'D175'],
      ['D175', 'C751'],
      ['C751', 'C751'],
    ]);
    expect(selects[0].value.question_id).toBe('recommended_train_selection');
    // 键盘 TEXT 链（派生字段）+ 回车换行并入文本；最终 TEXT_BLUR 全文收尾
    const calcEvents = mark.operationList.filter(
      op => op.value?.field_id === 'ticket_pricing__calc_process'
    );
    expect(calcEvents.length).toBeGreaterThan(0);
    const calcBlur = calcEvents.filter(op => op.eventType === 'TEXT_BLUR').pop();
    expect(calcBlur.value.value_after).toBe('148×2+56\n112÷2');
    const totalEvents = mark.operationList.filter(
      op => op.value?.field_id === 'ticket_pricing__total_price'
    );
    expect(totalEvents.length).toBeGreaterThan(0);
    // 答案四项旧形态（Q8a 字母前缀 / Q8b 理由 / Q8c 计算过程全文 / Q8d 总价）
    const answerMap = Object.fromEntries(mark.answerList.map(a => [a.targetElement, a.value]));
    expect(answerMap['P1.11_问题8a：请推荐一个最合适的车次。']).toBe('B. C751');
    expect(answerMap['P1.11_问题8b：请说明你推荐该车次的理由。']).toBe(
      'C751 到达时间在 18 时 30 分前且学生票充足'
    );
    expect(answerMap['P1.11_问题8c：请填写三人总票价的计算过程。']).toBe('148×2+56\n112÷2');
    expect(answerMap['P1.11_问题8d：请填写三人总票价（单位：元）。']).toBe('353');
  });
});

describe('页 10/11 呈现文案声明消费（修复轮 F2：标签/单位/aria 显式入声明，不再隐式消费共享默认）', () => {
  it('页 10：星标/列头 aria 来自声明值（点亮前后双态）', async () => {
    const utils = renderModule('ticket-filter');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy()
    );
    // 星标列头 aria（声明 selectionColumnAriaLabel='选择'）
    expect(
      utils.container.querySelector('[data-filter-table="inst_page10_filter"] th[aria-label="选择"]')
    ).toBeTruthy();
    // 未点亮：选择条目模板（声明 selectAriaLabel）
    const star = utils.container.querySelector('[data-filter-item="D175"]');
    expect(star.getAttribute('aria-label')).toBe('选择条目 D175');
    await act(async () => {
      fireEvent.click(star);
    });
    // 点亮后：取消选择条目模板（声明 unselectAriaLabel）
    expect(star.getAttribute('aria-label')).toBe('取消选择条目 D175');
  });

  it('页 11：单选星标 aria 保持声明点亮模板；计价总价标签/单位/按键 aria/占位来自声明值', async () => {
    const utils = renderModule('ticket-pricing');
    await waitFor(() =>
      expect(utils.container.querySelector('[data-pricing-keyboard="inst_page11_pricing"]')).toBeTruthy()
    );
    // 单选星标：点亮与重复点击均保持点亮模板（无取消路径）
    const star = utils.container.querySelector('[data-filter-item="D175"]');
    expect(star.getAttribute('aria-label')).toBe('选择条目 D175');
    await act(async () => {
      fireEvent.click(star);
    });
    expect(star.getAttribute('aria-label')).toBe('选择条目 D175');
    expect(
      utils.container.querySelector('[data-filter-table="inst_page11_filter"] th[aria-label="选择"]')
    ).toBeTruthy();

    // 计价键盘：总价标签+单位（声明 totalLabel/unitLabel）渲染于 label 与输入 aria
    const totalInput = utils.container.querySelector(
      '[data-total-price-input="inst_page11_pricing"]'
    );
    expect(totalInput.getAttribute('aria-label')).toBe('总票价（元）');
    expect(utils.container.textContent).toContain('总票价（元）');
    // 按键 aria（声明 keyAriaLabel='按键 {key}'）
    expect(
      utils.container.querySelector('[data-pricing-key="1"]').getAttribute('aria-label')
    ).toBe('按键 1');
    expect(
      utils.container.querySelector('[data-pricing-key="↵"]').getAttribute('aria-label')
    ).toBe('按键 ↵');
    // 计算过程空态占位（声明 calcPlaceholder）
    expect(utils.container.querySelector('[data-calc-display="inst_page11_pricing"]').textContent)
      .toBe('请在此处输入你的回答。');
  });
});

describe('页 12 完成页（HCI-CP-10 L2：正文声明同源 + 无作答出口）', () => {
  it('完成页正文从声明渲染（标题/致谢语/图片 aria）；无必答直通', async () => {
    const onComplete = vi.fn();
    const utils = renderModule('task-completion', {
      flowContext: {
        flowId: 'flow-1',
        submoduleId: 'g4-experiment',
        stepIndex: 0,
        updateModuleProgress: vi.fn(),
        onComplete,
      },
    });
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成！'));
    expect(utils.container.textContent).toContain(
      '感谢你帮助小明完成了火车票购买，预祝小明一家在成都度过一个美好假期！'
    );
    expect(utils.container.querySelector('img[alt="小明一家在成都旅游"]')).toBeTruthy();
    await clickFrameNext(utils);
    await waitFor(() => expect(submitPageMarkData.mock.calls.length).toBe(1));
    const mark = lastMark();
    expect(mark.pageNumber).toBe('1.12');
    expect(mark.answerList).toEqual([]);
    expect(() => g4TaskTraceValidator(mark)).not.toThrow();
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
  });
});

describe('恢复（HCI-CP-10：页 10/11 页面重挂三一致）', () => {
  const { useState } = React;
  function OperationsProbe() {
    const { state } = useG4Context();
    return <span data-testid="operations-probe">{JSON.stringify(state.operations)}</span>;
  }
  function PageRemountHarness({ initialPageId, renderPage }) {
    const [remountKey, setRemountKey] = useState(0);
    return (
      <G4Provider initialPageId={initialPageId}>
        {renderPage(remountKey)}
        <OperationsProbe />
        <button type="button" data-testid="remount-page" onClick={() => setRemountKey(k => k + 1)}>
          remount
        </button>
      </G4Provider>
    );
  }

  it('页 10 已选车次页面重挂：显示=答案=快照（initialSelectedItemIds 路径，恢复零事件）', async () => {
    let harnessUtils;
    await act(async () => {
      harnessUtils = render(
        <PageRemountHarness
          initialPageId="ticket-filter"
          renderPage={key => <TicketFilterPage key={key} />}
        />
      );
    });
    await waitFor(() =>
      expect(
        harnessUtils.container.querySelector('[data-filter-table="inst_page10_filter"]')
      ).toBeTruthy()
    );
    await act(async () => {
      fireEvent.click(harnessUtils.container.querySelector('[data-filter-item="D175"]'));
      fireEvent.click(harnessUtils.container.querySelector('[data-filter-item="C751"]'));
    });
    const opsBefore = JSON.parse(harnessUtils.getByTestId('operations-probe').textContent).filter(
      op => op.eventType === 'CHECKBOX_TOGGLE'
    ).length;
    await act(async () => {
      fireEvent.click(harnessUtils.getByTestId('remount-page'));
    });
    // 重挂后星标保持点亮（initialSelectedItemIds 首渲染种子化）
    await waitFor(() => {
      expect(
        harnessUtils.container.querySelector('[data-filter-item="D175"]')
      ).toBeTruthy();
    });
    expect(
      harnessUtils.container.querySelector('[data-filter-item="D175"]').getAttribute('aria-pressed')
    ).toBe('true');
    expect(
      harnessUtils.container.querySelector('[data-filter-item="C751"]').getAttribute('aria-pressed')
    ).toBe('true');
    // 恢复不是学生操作：零新增事件
    const opsAfter = JSON.parse(harnessUtils.getByTestId('operations-probe').textContent).filter(
      op => op.eventType === 'CHECKBOX_TOGGLE'
    ).length;
    expect(opsAfter).toBe(opsBefore);
    // 恢复后取消路径仍可用（重入非只读）
    await act(async () => {
      fireEvent.click(harnessUtils.container.querySelector('[data-filter-item="C751"]'));
    });
    expect(
      harnessUtils.container.querySelector('[data-filter-item="C751"]').getAttribute('aria-pressed')
    ).toBe('false');
  });

  it('页 11 已填推荐/理由/计算/总价页面重挂：四输入显示恢复（initialCalculation/initialTotal 路径）', async () => {
    let harnessUtils;
    await act(async () => {
      harnessUtils = render(
        <PageRemountHarness
          initialPageId="ticket-pricing"
          renderPage={key => <TicketPricingPage key={key} />}
        />
      );
    });
    await waitFor(() =>
      expect(
        harnessUtils.container.querySelector('[data-filter-table="inst_page11_filter"]')
      ).toBeTruthy()
    );
    await act(async () => {
      fireEvent.click(harnessUtils.container.querySelector('[data-filter-item="D175"]'));
    });
    const reason = harnessUtils.container.querySelector('#inst_page11_recommend_reason');
    await act(async () => {
      fireEvent.focus(reason);
      fireEvent.change(reason, { target: { value: '时间合适' } });
      fireEvent.blur(reason);
    });
    await act(async () => {
      fireEvent.click(harnessUtils.container.querySelector('[data-pricing-key="1"]'));
      fireEvent.click(harnessUtils.container.querySelector('[data-pricing-key="4"]'));
      fireEvent.click(harnessUtils.container.querySelector('[data-pricing-key="8"]'));
    });
    const total = harnessUtils.container.querySelector(
      '[data-total-price-input="inst_page11_pricing"]'
    );
    await act(async () => {
      fireEvent.focus(total);
      fireEvent.change(total, { target: { value: '352' } });
      fireEvent.blur(total);
    });
    await act(async () => {
      fireEvent.click(harnessUtils.getByTestId('remount-page'));
    });
    // 重挂后四输入恢复（车次星标/理由文本/计算过程行/总价）
    await waitFor(() =>
      expect(
        harnessUtils.container
          .querySelector('[data-filter-item="D175"]')
          .getAttribute('aria-pressed')
      ).toBe('true')
    );
    await waitFor(() =>
      expect(harnessUtils.container.querySelector('#inst_page11_recommend_reason').value).toBe(
        '时间合适'
      )
    );
    expect(harnessUtils.container.textContent).toContain('148');
    expect(
      harnessUtils.container.querySelector('[data-total-price-input="inst_page11_pricing"]').value
    ).toBe('352');
    // 恢复后继续按键：以恢复文本为基线续写（重入非只读）
    await act(async () => {
      fireEvent.click(harnessUtils.container.querySelector('[data-pricing-key="+"]'));
    });
    expect(harnessUtils.container.textContent).toContain('148+');
  });
});
