import { describe, it, expect, vi, beforeAll, beforeEach } from 'vitest';
import React from 'react';
import { render, fireEvent, act, waitFor } from '@testing-library/react';

/**
 * HCI-CP-10 修复轮 F1：同一模块实例从页 1 到页 12 的完整旅程回归。
 *
 * 与 g4FrameIntegration 的区别：本测试挂载**真实 Flow 编排**
 * （FlowModule + FlowOrchestrator + 单步 flow 定义，仅在最外层
 * API 边界 mock：定义 GET 与进度 POST 的网络通道），穿透真实完成机制：
 * - 页 12 Frame「下一步」→ L2 mark → goToNextPage 无下一页 →
 *   flowContext.onComplete（FlowModule handleSubmoduleComplete）→
 *   advanceFlowStep 无下一步 → TimerService.resetAll() + 完成态切换 +
 *   pushCompletionProgress（modulePageNum=999 统一完成标识）；
 * - 断言 999 进度 POST 实际发出（fetch 捕获）、计时器重置真实发生、
 *   Flow 级完成页实际渲染（g4 模块卸载）；
 * - 逐页推进断言每一步落在正确的下一页（mapping 页序破坏即红）。
 *
 * mock 边界（真实链路保留）：apiService.submitPageMarkData（提交通道）、
 * apiClient.get（flow 定义/进度 GET）、global fetch（进度 POST）、
 * react-router-dom（FlowModule 只消费 useParams/useNavigate——flowId 经
 * prop 直传，等价于 /flow/:flowId 路由解析结果）。
 * submoduleRegistry 只注册 g4 并短路 initialize 的全模块动态导入
 * （注册的 g4 子模块定义为真实定义，非测试替身）。
 */

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock('react-router-dom', () => ({
  useParams: () => ({}),
  useNavigate: () => vi.fn(),
}));

const flowApi = vi.hoisted(() => ({ definition: null }));
vi.mock('@shared/services/api/apiClient', () => {
  const apiClientStub = {
    get: vi.fn(async url => {
      if (String(url).includes('/progress')) {
        return '';
      }
      return flowApi.definition;
    }),
  };
  return { apiClient: apiClientStub, default: apiClientStub };
});

import { submitPageMarkData } from '@shared/services/apiService.js';
import AppContext from '@/context/AppContext';
import { FlowModule } from '@/flows/FlowModule';
import { submoduleRegistry } from '@/submodules/registry';
import { G4ExperimentSubmodule } from '../index';
import { TimerService } from '@shared/services/timers';

const FLOW_ID = 'g4-journey-flow';

/** 单步 flow 定义：g4-experiment 唯一步骤 + 独立完成页文案（与页 12「任务完成！」区分） */
flowApi.definition = {
  flowId: FLOW_ID,
  name: 'g4 完整旅程测试 Flow',
  status: 'draft',
  version: '0.1.0',
  steps: [
    {
      submoduleId: 'g4-experiment',
      displayName: '4年级火车购票-交互',
      transitionPage: null,
    },
  ],
  completionPage: {
    title: '旅程已完成',
    message: '真实 Flow 完成态已切换（F1 旅程回归锚点）',
    detail: '',
    tip: '',
    ctaLabel: '返回',
  },
};

const progressPosts = [];
let resetAllSpy;

beforeAll(() => {
  if (typeof window.HTMLElement.prototype.scrollTo !== 'function') {
    window.HTMLElement.prototype.scrollTo = () => {};
  }
  // 真实完成机制断言锚点：计时器统一重置 call-through spy——只记录调用，
  // 真实 reset 效果穿透（生产 resetAll 改空操作或移除调用 → 完成后归零断言即红）
  resetAllSpy = vi.spyOn(TimerService, 'resetAll');
  // 进度 POST 通道捕获（999 完成标识断言数据源；改 999→998 即红）
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, init) => {
      try {
        progressPosts.push({
          url: String(url),
          body: typeof init?.body === 'string' ? JSON.parse(init.body) : null,
        });
      } catch {
        // 非 JSON 请求体不参与断言
      }
      return { ok: true, status: 200, text: async () => '', json: async () => ({ code: 200 }) };
    })
  );
  // 只注册 g4 子模块（真实定义），短路 registry 的全模块动态导入
  submoduleRegistry.register(G4ExperimentSubmodule);
  vi.spyOn(submoduleRegistry, 'initialize').mockResolvedValue(undefined);
});

const renderFlow = (handleSessionExpired) =>
  render(
    <AppContext.Provider value={{ shouldHideTimer: false, handleSessionExpired }}>
      <FlowModule flowId={FLOW_ID} userContext={{ batchCode: 'B01', examNo: 'E01' }} />
    </AppContext.Provider>
  );

const clickFrameNext = async utils => {
  const button = utils.getByTestId('frame-next-button');
  await act(async () => {
    fireEvent.click(button);
  });
  await act(async () => {});
};

const marks = () => submitPageMarkData.mock.calls.map(([payload]) => payload.mark ?? payload);

const editField = async (utils, selector, value) => {
  const el = utils.container.querySelector(selector);
  expect(el, selector).toBeTruthy();
  await act(async () => {
    fireEvent.focus(el);
    fireEvent.change(el, { target: { value } });
    fireEvent.blur(el);
  });
};

const clickSelector = async (utils, selector) => {
  const el = utils.container.querySelector(selector);
  expect(el, selector).toBeTruthy();
  await act(async () => {
    fireEvent.click(el);
  });
};

beforeEach(() => {
  submitPageMarkData.mockClear();
  window.localStorage.clear();
});

describe('F1 完整旅程：同一模块实例页 1→12，真实 Flow 完成出口（999+计时器重置+完成态切换）', () => {
  it('routes a rejected heartbeat to session expiry and drops that student’s queued writes', async () => {
    const queueKey = `flow.${FLOW_ID}.progressQueue`;
    const prior = { flowId: FLOW_ID, examNo: 'E01', batchCode: 'B01', stepIndex: 0, modulePageNum: '2' };
    const other = { ...prior, examNo: 'E02' };
    localStorage.setItem(queueKey, JSON.stringify([other, prior]));
    fetch.mockClear();
    fetch.mockResolvedValueOnce({ ok: false, status: 401 });
    const handleSessionExpired = vi.fn();

    await act(async () => {
      renderFlow(handleSessionExpired);
    });
    await waitFor(() => expect(handleSessionExpired).toHaveBeenCalledTimes(1));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetch.mock.calls[0][1].body).examNo).toBe('E01');
    expect(JSON.parse(localStorage.getItem(queueKey))).toEqual([other]);
  });

  it('十二页逐页走通（页码链 1.01..1.12）→ 页 12 提交触发真实 Flow 完成机制', async () => {
    // ---- 页 1 注意事项（legacy：40s 倒计时 + 勾选；fake timers 推进倒计时 ----
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let utils;
    await act(async () => {
      utils = renderFlow();
    });
    await waitFor(() => expect(utils.getByTestId('page-notices')).toBeTruthy());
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
    await waitFor(() => expect(marks().length).toBe(1));
    expect(marks()[0].pageNumber).toBe('1.01');

    // ---- 页 2 情景介绍（自由推进）----
    await waitFor(() =>
      expect(utils.container.textContent).toContain('小明一家住在四川省南充市')
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(2));
    expect(marks()[1].pageNumber).toBe('1.02');

    // ---- 页 3 问题识别（必答文本）----
    await waitFor(() => expect(utils.container.querySelector('#inst_input_question_1')).toBeTruthy());
    await editField(utils, '#inst_input_question_1', '小明应该探究买车票时要考虑什么因素');
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(3));
    expect(marks()[2].pageNumber).toBe('1.03');

    // ---- 页 4 因素分析（必答多选；下一页必须是页 5 路线分析）----
    await waitFor(() =>
      expect(utils.container.textContent).toContain('购票时需要考虑以下哪些因素?')
    );
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 小明家到出发站的路程'));
    });
    await act(async () => {
      fireEvent.click(utils.getByLabelText('E. 剩余车票数'));
    });
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(4));
    expect(marks()[3].pageNumber).toBe('1.04');
    // 页序断言：页 4 的下一页是页 5（route map 渲染；mapping 破坏即红）
    await waitFor(() =>
      expect(
        utils.container.querySelector('[data-route-map="inst_route_map_analysis"]')
      ).toBeTruthy()
    );

    // ---- 页 5 出发站交互（两段里程必填）----
    await editField(utils, '[data-mileage-input="route_1"]', '7.9');
    await editField(utils, '[data-mileage-input="route_5"]', '7.88');
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(5));
    expect(marks()[4].pageNumber).toBe('1.05');

    // ---- 页 6 出发站结论（单选 + 理由）----
    await waitFor(() =>
      expect(utils.container.textContent).toContain('你建议小明选择哪个车站作为出发站')
    );
    await act(async () => {
      fireEvent.click(utils.getByLabelText('A. 南充北站'));
    });
    await editField(utils, '#inst_station_reason', '路线1路程最短，步行最少');
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(6));
    expect(marks()[5].pageNumber).toBe('1.06');

    // ---- 页 7 拖拽演示（无必答）----
    await waitFor(() =>
      expect(utils.container.querySelector('[aria-label="任务条拖拽演示"]')).toBeTruthy()
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(7));
    expect(marks()[6].pageNumber).toBe('1.07');

    // ---- 页 8 方案设计（无必答）----
    await waitFor(() => expect(utils.container.textContent).toContain('请你拖动长方条'));
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(8));
    expect(marks()[7].pageNumber).toBe('1.08');

    // ---- 页 9 方案评估（无必答）----
    await waitFor(() =>
      expect(utils.container.textContent).toContain('如下图，小明也提出了一种安排方案。')
    );
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(9));
    expect(marks()[8].pageNumber).toBe('1.09');

    // ---- 页 10 车票筛选（必答多选）----
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page10_filter"]')).toBeTruthy()
    );
    await clickSelector(utils, '[data-filter-item="D175"]');
    await clickSelector(utils, '[data-filter-item="C751"]');
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(10));
    expect(marks()[9].pageNumber).toBe('1.10');

    // ---- 页 11 车票计价（单选 + 理由 + 计算过程 + 总价）----
    await waitFor(() =>
      expect(utils.container.querySelector('[data-filter-table="inst_page11_filter"]')).toBeTruthy()
    );
    await clickSelector(utils, '[data-filter-item="D175"]');
    await editField(utils, '#inst_page11_recommend_reason', '到达时间最早且余票充足');
    await clickSelector(utils, '[data-pricing-key="1"]');
    await clickSelector(utils, '[data-pricing-key="4"]');
    await clickSelector(utils, '[data-pricing-key="8"]');
    await editField(utils, '[data-total-price-input="inst_page11_pricing"]', '352');
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(11));
    expect(marks()[10].pageNumber).toBe('1.11');

    // ---- 页 12 完成页（无作答；最后出口）----
    await waitFor(() => expect(utils.container.textContent).toContain('任务完成！'));
    // 完成前任务计时器真实在跑（g4 getDefaultTimers task=2400s；此锚点保证
    // 完成后归零断言非空洞——reset 前后状态必须真实翻转）
    expect(TimerService.getInstance('task').getDuration()).toBe(2400);
    await clickFrameNext(utils);
    await waitFor(() => expect(marks().length).toBe(12));
    expect(marks()[11].pageNumber).toBe('1.12');

    // ---- 真实 Flow 完成机制（999 统一标识 + 计时器重置 + 完成态切换）----
    // 1) 完成进度经真实 fetch POST 通道发出：modulePageNum=999 + completed
    await waitFor(() =>
      expect(
        progressPosts.some(
          post =>
            post.body &&
            post.body.flowId === FLOW_ID &&
            String(post.body.modulePageNum) === '999' &&
            post.body.completed === true
        )
      ).toBe(true)
    );
    // 2) 计时器统一重置真实发生（Flow advanceFlowStep 无下一步分支）
    expect(resetAllSpy).toHaveBeenCalled();
    // 2b) 真实重置效果断言（复审探针形态收编，call-through 下生产 reset 穿透）：
    //     任务计时器 storage 键已被 reset 清除——duration 2400→0、remaining→0、
    //     tick 循环停止（isRunning=false）。生产 resetAll 改空操作 → 此处红。
    const taskTimer = TimerService.getInstance('task');
    expect(taskTimer.getDuration()).toBe(0);
    expect(taskTimer.getRemaining()).toBe(0);
    expect(taskTimer.isRunning).toBe(false);
    // 3) 完成态切换：Flow 级完成页渲染（定义 completionPage 文案），
    //    g4 模块卸载（Frame 控件消失）
    await waitFor(() =>
      expect(utils.container.textContent).toContain('旅程已完成')
    );
    expect(utils.container.textContent).toContain('真实 Flow 完成态已切换（F1 旅程回归锚点）');
    expect(utils.queryByTestId('frame-next-button')).toBeNull();
    // 4) 完成标识本地持久化（orchestrator markCompleted）
    expect(window.localStorage.getItem(`flow.${FLOW_ID}.completed`)).toBe('true');
    // 提交次数不再增长（页 12 是唯一出口，无重复提交）
    const countAfterCompletion = marks().length;
    await act(async () => {});
    expect(marks().length).toBe(countAfterCompletion);

    // ---- HCI-CP-12 回归：完成后的页身份重置不得回写页面级进度 ----
    // 真实浏览器流程实证的缺陷形态：g4 完成后登出清理使 currentPageId 变化，
    // 页面级进度链把 modulePageNum='1' 回写并 POST，覆盖 999 完成哨兵
    // （xspj te_user_progress upsert 最新胜出）→ 跨会话恢复落回模块内页。
    // 复现：完成后以"页身份被重置回模块首页"的 AppContext rerender。
    const postsBeforeReset = progressPosts.length;
    await act(async () => {
      utils.rerender(
        <AppContext.Provider
          value={{
            shouldHideTimer: false,
            currentPageId: 'Page_01_Precautions',
            navigateToPage: () => {},
          }}
        >
          <FlowModule flowId={FLOW_ID} userContext={{ batchCode: 'B01', examNo: 'E01' }} />
        </AppContext.Provider>
      );
    });
    await act(async () => {});
    const latePageLevelPosts = progressPosts
      .slice(postsBeforeReset)
      .filter(post => post.body && String(post.body.modulePageNum) !== '999');
    expect(latePageLevelPosts).toEqual([]);
  }, 60000);
});
