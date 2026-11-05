/**
 * g4-campus-experiment 提交管道与组件测试。
 *
 * 覆盖：
 * - 14 个逻辑页的 MarkObject 构建与 validateMarkObject 100% 通过
 *   （pageNumber 1.01~1.14、pageDesc Flow 前缀、生命周期闭环、P 前缀、递增 code、
 *   flow_context 结构、answerList Q1~Q12 非空格式）；
 * - 内置按钮点击触发提交并切页；尾声提交后触发 flowContext.onComplete()；
 * - 按 subPageNum 恢复初始页；
 * - 缺少用户上下文时提交返回 false 且停留在当前页；
 * - 场景1 使用真实组件走通对白→选择→提交（其余场景以桩件驱动管道接线）。
 */

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { validateMarkObject } from '@shared/services/submission/schema.ts';
import G4CampusExperimentComponent from '../Component';
import { getInitialPage } from '../mapping';

const submittedMarks = [];
let submitPageMarkDataMockImpl = async payload => {
  submittedMarks.push(payload.mark);
  return { code: 200, msg: 'ok' };
};

vi.mock('@shared/services/apiService.js', () => ({
  submitPageMarkData: async (...args) => submitPageMarkDataMockImpl(...args),
}));

vi.mock('@shared/ui/TimerDisplay/TimerContainer', () => ({
  __esModule: true,
  default: () => null,
}));

// 场景桩件构造器：函数声明可被提升，vi.mock 工厂在 import 阶段执行时可安全调用。
function createSceneStub(testId, answerPatch, nextProp = 'onNext', extraDataset = {}) {
  return function SceneStub(props) {
    React.useEffect(() => {
      props.onAnswerChange?.(answerPatch);
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const dataset = {
      'data-testid': `campus-scene-${testId}`,
      'data-embedded': String(Boolean(props.embedded)),
      'data-scene1-response': props.scene1ResponseIdProp ?? '',
      ...Object.fromEntries(
        Object.entries(extraDataset).map(([key, value]) => [key, String(value)]),
      ),
    };
    return React.createElement(
      'div',
      dataset,
      React.createElement(
        'button',
        {
          'data-testid': 'campus-scene-next',
          onClick: () => props[nextProp]?.(),
        },
        '进入下一页',
      ),
    );
  };
}

// 场景2：以 onNextPage 触发离场提交，并回显 scene1ResponseIdProp。
vi.mock('../../g4-experiment/dev/scene02/Scene02Demo', () => ({
  default: createSceneStub('scene-02', { team_response: 'organize_information' }, 'onNextPage'),
}));
vi.mock('../../g4-experiment/dev/scene03/Scene3Demo', () => ({
  default: createSceneStub('scene-03', {
    letter_clues_cards: ['exclude_sports', 'exclude_classrooms'],
    route_planning_cards: ['start_gate', 'time_and_speed'],
  }),
}));
vi.mock('../../g4-experiment/dev/scene04/Scene4Demo', () => ({
  default: createSceneStub('scene-04', { understanding_choice: 'check_map_together' }),
}));
vi.mock('../../g4-experiment/dev/scene05/Scene5Demo', () => ({
  default: createSceneStub('scene-05', { reply_xiaoming: '我们按地图和线索逐项核对吧' }),
}));
vi.mock('../../g4-experiment/dev/scene06/Scene6Demo', () => ({
  default: createSceneStub('scene-06', {
    inferred_place: 'library',
    inferred_reason: '线索说信件不在上课的地方',
  }),
}));
vi.mock('../../g4-experiment/dev/scene07/Scene7Demo', () => ({
  default: createSceneStub('scene-07', {
    route_judgments: { route1: 'unfit', route2: 'fit', route3: 'fit', route4: 'unfit', route5: 'unfit' },
    best_route: 'route2',
    best_route_reason: '满足签到和两个打卡点规则',
  }),
}));
vi.mock('../../g4-experiment/dev/scene08/Scene8Demo', () => ({
  default: createSceneStub('scene-08', { discussion_reply: '先拿水，再顺路看展览' }),
}));
vi.mock('../../g4-experiment/dev/scene09/Scene9Demo', () => ({
  default: createSceneStub('scene-09', { contingency_choice: 'option3' }),
}));
vi.mock('../../g4-experiment/dev/scene10/Scene10Demo', () => ({
  default: createSceneStub('scene-10', { route1_proposal_reply: 'option4' }),
}));
vi.mock('../../g4-experiment/dev/scene11/Scene11Demo', () => ({
  default: createSceneStub('scene-11', { memo_errors: ['option1', 'option3'] }),
}));
vi.mock('../../g4-experiment/dev/scene12/Scene12Demo', () => ({
  default: createSceneStub('scene-12', {
    task_assignments: { task_a: 'xiaoming', task_b: 'xiaoli', task_c: 'captain' },
  }),
}));
vi.mock('../../g4-experiment/dev/scene14/Scene14Demo', () => ({
  default: createSceneStub('scene-14-ending', {}, 'onNext', { 'data-hide-restart': 'true' }),
}));

// 场景1 使用真实组件（见「场景1 真实组件交互」用例），不在此 mock。

vi.mock('../../g4-experiment/dev/scene02/CampusCoverScene', () => ({
  default: ({ onMeetTeam }) =>
    React.createElement(
      'div',
      { 'data-testid': 'campus-scene-cover' },
      React.createElement(
        'button',
        { 'data-testid': 'campus-cover-meet', onClick: onMeetTeam },
        '和队友会合',
      ),
    ),
}));

const USER_CONTEXT = { batchCode: '250619', examNo: 'campus-e2e' };

const createFlowContext = () => ({
  flowId: 'g4-campus-flow-001',
  submoduleId: 'g4-campus-experiment',
  stepIndex: 0,
  updateModuleProgress: vi.fn(),
  onComplete: vi.fn(),
  onTimeout: vi.fn(),
});

const pad2 = value => String(value).padStart(2, '0');

const RESERVED_TARGETS = new Set(['page', 'flow_context', 'page_submission']);

const PAGE_CASES = [
  // cover 的离场按钮是 CampusCoverScene 桩件的「和队友会合」；
  // scene-01 使用真实组件，在「场景1 真实组件交互」用例中单独覆盖同等校验。
  { pageId: 'cover', subPageNum: 1, desc: '任务封面', expectedAnswers: [], nextTestId: 'campus-cover-meet' },
  {
    pageId: 'scene-02',
    subPageNum: 3,
    desc: '场景2：两张资料卡',
    expectedAnswers: [
      { question: '问题2：看到队友的资料后，你会怎么说？', value: 'B. 信息有点乱，咱们先把信息分分类。' },
    ],
  },
  {
    pageId: 'scene-03',
    subPageNum: 4,
    desc: '场景3：一起整理资料',
    expectedAnswers: [
      { question: '问题3a：归入“信件线索”的信息卡', value: '1. 信件不在操场和体育馆, 3. 信件不在上课的地方' },
      { question: '问题3b：归入“路线规划”的信息卡', value: '2. 从校门口出发寻找信件, 4. 寻信限时30分（步行50米/分钟）' },
    ],
  },
  {
    pageId: 'scene-04',
    subPageNum: 5,
    desc: '场景4：大家的理解不一样',
    expectedAnswers: [
      { question: '问题4：小明和小丽的理解不一样，你觉得该怎么办？', value: 'C. 打开地图对照一下，看路是怎么画的。' },
    ],
  },
  {
    pageId: 'scene-05',
    subPageNum: 6,
    desc: '场景5：对照地图回应小明',
    expectedAnswers: [
      { question: '问题5：你会怎么跟小明说，让他明白自己的理解可能不对？', value: '我们按地图和线索逐项核对吧' },
    ],
  },
  {
    pageId: 'scene-06',
    subPageNum: 7,
    desc: '场景6：推理信件的位置',
    expectedAnswers: [
      { question: '问题6a：你认为信件最可能在哪？', value: 'B. 图书馆' },
      { question: '问题6b：请写出你认为信件在该位置的理由。', value: '线索说信件不在上课的地方' },
    ],
  },
  {
    pageId: 'scene-07',
    subPageNum: 8,
    desc: '场景7：比较寻信路线',
    expectedAnswers: [
      { question: '问题7a：五条寻信路线的规则符合性判断', value: '路线1: 不符合, 路线2: 符合, 路线3: 符合, 路线4: 不符合, 路线5: 不符合' },
      { question: '问题7b：你认为哪条路线最好？', value: 'B. 路线2' },
      { question: '问题7c：说说你选择该路线的理由。', value: '满足签到和两个打卡点规则' },
    ],
  },
  {
    pageId: 'scene-08',
    subPageNum: 9,
    desc: '场景8：一起商量路线',
    expectedAnswers: [
      { question: '问题8：小明想走路线2拿水，小丽想走路线3看展览。你会怎么说？', value: '先拿水，再顺路看展览' },
    ],
  },
  {
    pageId: 'scene-09',
    subPageNum: 10,
    desc: '场景9：提前想好怎么办',
    expectedAnswers: [
      { question: '问题9：如果当天食堂人太多挤不进去打卡，你会如何回应小丽？', value: 'C. 建议提前定好备选方案：路线2走不通就走路线3。' },
    ],
  },
  {
    pageId: 'scene-10',
    subPageNum: 11,
    desc: '场景10：面对新的路线建议',
    expectedAnswers: [
      { question: '问题10：小明想改走路线1，你怎么说？', value: 'D. 不行，路线1违规，路线2虽然远，但合规没超时。' },
    ],
  },
  {
    pageId: 'scene-11',
    subPageNum: 12,
    desc: '场景11：审核路线备忘录',
    expectedAnswers: [
      {
        question: '问题11：小丽的路线2备忘录中，哪些说法是错误的？（可多选）',
        value: 'A. 路线2经过了3个打卡点（教学楼、食堂、图书馆）。, C. 时间还剩余8.8分钟，我们可以去操场玩一圈再去食堂。',
      },
    ],
  },
  {
    pageId: 'scene-12',
    subPageNum: 13,
    desc: '场景12：出发前分好工',
    expectedAnswers: [
      { question: '问题12：请将三项任务分配给最适合的队员。', value: '任务A: 小明, 任务B: 小丽, 任务C: 你·队长' },
    ],
  },
  { pageId: 'scene-14-ending', subPageNum: 14, desc: '尾声：时光里的来信', expectedAnswers: [] },
];

const renderComponent = ({ pageId = 'cover', userContext = USER_CONTEXT, flowContext = createFlowContext() } = {}) => {
  const view = render(
    React.createElement(G4CampusExperimentComponent, {
      userContext,
      initialPageId: pageId,
      flowContext,
    }),
  );
  return { view, flowContext };
};

const submitCurrentPage = async (nextTestId = 'campus-scene-next') => {
  fireEvent.click(screen.getByTestId(nextTestId));
  await waitFor(() => {
    expect(submittedMarks.length).toBeGreaterThan(0);
  });
  return submittedMarks[submittedMarks.length - 1];
};

describe('g4-campus-experiment 提交管道', () => {
  beforeEach(() => {
    submittedMarks.length = 0;
    submitPageMarkDataMockImpl = async payload => {
      submittedMarks.push(payload.mark);
      return { code: 200, msg: 'ok' };
    };
    try {
      window.sessionStorage.clear();
    } catch {
      // 忽略存储清理失败
    }
  });

  it.each(PAGE_CASES)('逻辑页 $subPageNum（$pageId）构建合规 MarkObject 并切页', async testCase => {
    const { pageId, subPageNum, desc, expectedAnswers, nextTestId } = testCase;
    const { flowContext } = renderComponent({ pageId });

    await screen.findByTestId(`campus-scene-${pageId}`);
    if (pageId !== 'cover') {
      expect(screen.getByTestId(`campus-scene-${pageId}`).dataset.embedded).toBe('true');
    }

    const mark = await submitCurrentPage(nextTestId);

    // MarkObject 通过 Schema 校验（100% 通过要求）
    expect(() => validateMarkObject(mark)).not.toThrow();

    const expectedPageNumber = `1.${pad2(subPageNum)}`;
    expect(mark.pageNumber).toBe(expectedPageNumber);
    expect(mark.pageDesc).toBe(`[g4-campus-flow-001/g4-campus-experiment/0] ${desc}`);

    // 生命周期闭环：page_enter → flow_context → ... → next_click → page_exit
    const eventTypes = mark.operationList.map(operation => operation.eventType);
    expect(eventTypes[0]).toBe('page_enter');
    expect(eventTypes).toContain('flow_context');
    expect(eventTypes).toContain('next_click');
    expect(eventTypes[eventTypes.length - 1]).toBe('page_exit');

    // code 从 1 开始连续递增
    mark.operationList.forEach((operation, index) => {
      expect(operation.code).toBe(index + 1);
    });
    mark.answerList.forEach((answer, index) => {
      expect(answer.code).toBe(index + 1);
    });

    // targetElement 前缀：除系统保留字外均为 P<pageNumber>_
    const prefix = `P${expectedPageNumber}_`;
    mark.operationList.forEach(operation => {
      if (RESERVED_TARGETS.has(operation.targetElement)) return;
      expect(operation.targetElement.startsWith(prefix)).toBe(true);
    });

    // flow_context 结构
    const flowContextOperation = mark.operationList.find(
      operation => operation.eventType === 'flow_context',
    );
    expect(flowContextOperation.targetElement).toBe('flow_context');
    const flowContextValue = JSON.parse(flowContextOperation.value);
    expect(flowContextValue).toMatchObject({
      flowId: 'g4-campus-flow-001',
      submoduleId: 'g4-campus-experiment',
      stepIndex: 0,
      pageId,
    });

    // answerList：非空格式化值 + 完整问题文本 targetElement
    expect(mark.answerList).toHaveLength(expectedAnswers.length);
    expectedAnswers.forEach((expected, index) => {
      expect(mark.answerList[index].targetElement).toBe(`${prefix}${expected.question}`);
      expect(mark.answerList[index].value).toBe(expected.value);
    });

    // 切页 / 完成
    if (pageId === 'scene-14-ending') {
      await waitFor(() => {
        expect(flowContext.onComplete).toHaveBeenCalledTimes(1);
      });
      expect(flowContext.updateModuleProgress).not.toHaveBeenCalledWith('15');
    } else {
      const nextPageId = getInitialPage(String(subPageNum + 1));
      if (nextPageId === 'scene-01') {
        // 场景1 为真实组件（无桩件 testid），以其页面标题确认已切页
        await screen.findByText('校门口，三人会合');
      } else {
        await screen.findByTestId(`campus-scene-${nextPageId}`);
      }
      await waitFor(() => {
        expect(flowContext.updateModuleProgress).toHaveBeenCalledWith(String(subPageNum + 1));
      });
    }
  });

  it('按 subPageNum 恢复初始页（modulePageNum=7 → 场景6）', async () => {
    renderComponent({ pageId: getInitialPage('7') });
    await screen.findByTestId('campus-scene-scene-06');
  });

  it('缺少用户上下文时提交失败并停留在当前页', async () => {
    renderComponent({ pageId: 'scene-03', userContext: { batchCode: '', examNo: '' } });
    await screen.findByTestId('campus-scene-scene-03');
    fireEvent.click(screen.getByTestId('campus-scene-next'));
    await waitFor(() => {
      // 提交层返回 false（缺少 batchCode/examNo），不产生 MarkObject
      expect(submittedMarks).toHaveLength(0);
    });
    // 停留在当前页
    expect(screen.getByTestId('campus-scene-scene-03')).toBeTruthy();
  });
});

describe('场景1 真实组件交互（嵌入式提交）', () => {
  beforeEach(() => {
    submittedMarks.length = 0;
    try {
      window.localStorage.clear();
    } catch {
      // 忽略存储清理失败
    }
  });

  /** 走通真实场景1：4 句对白 → 选择回应（Q1=B）→ 回应 → 任务揭示。 */
  const playScene01ToExit = async () => {
    await screen.findByText('校门口，三人会合');

    for (let line = 0; line < 4; line += 1) {
      // eslint-disable-next-line testing-library/no-node-access
      const nextButton = document.querySelector('[data-scene1-dialogue-next]');
      expect(nextButton).toBeTruthy();
      fireEvent.click(nextButton); // 显示完整
      fireEvent.click(nextButton); // 继续 / 作出回应
    }

    // 选择回应（Q1：B）
    const option = document.querySelector('input[value="ask_and_pool_materials"]');
    expect(option).toBeTruthy();
    fireEvent.click(option);

    fireEvent.click(document.querySelector('[data-scene1-respond]'));
    fireEvent.click(document.querySelector('[data-scene1-reaction-next]'));
    fireEvent.click(document.querySelector('[data-scene1-next]'));
  };

  it('对白 → 选择回应 → 任务揭示 → 触发提交并进入场景2', async () => {
    const { flowContext } = renderComponent({ pageId: 'scene-01' });

    await playScene01ToExit();

    await waitFor(() => {
      expect(submittedMarks).toHaveLength(1);
    });

    const mark = submittedMarks[0];
    // 与桩件用例同等校验：Schema 100% 通过 + 1.02 页码 + Q1 答案格式
    expect(() => validateMarkObject(mark)).not.toThrow();
    expect(mark.pageNumber).toBe('1.02');
    expect(mark.pageDesc).toBe('[g4-campus-flow-001/g4-campus-experiment/0] 场景1：校门口三人会合');
    const eventTypes = mark.operationList.map(operation => operation.eventType);
    expect(eventTypes[0]).toBe('page_enter');
    expect(eventTypes).toContain('flow_context');
    expect(eventTypes).toContain('next_click');
    expect(eventTypes[eventTypes.length - 1]).toBe('page_exit');
    mark.operationList.forEach((operation, index) => {
      expect(operation.code).toBe(index + 1);
    });
    expect(mark.answerList).toHaveLength(1);
    expect(mark.answerList[0].targetElement).toBe('P1.02_问题1：选择队长接下来要怎么做');
    expect(mark.answerList[0].value).toBe('B. 先询问小明和小丽手里的资料，汇总后再决定');

    // 场景1 选择同步 scene1ResponseId（sessionStorage），场景2 首句匹配可用
    expect(window.sessionStorage.getItem('g4-campus-experiment:scene1ResponseId')).toBe(
      'ask_and_pool_materials',
    );

    // 提交成功后进入场景2（桩件渲染）
    const scene02 = await screen.findByTestId('campus-scene-scene-02');
    expect(scene02.dataset.scene1Response).toBe('ask_and_pool_materials');
    await waitFor(() => {
      expect(flowContext.updateModuleProgress).toHaveBeenCalledWith('3');
    });
  });
});
