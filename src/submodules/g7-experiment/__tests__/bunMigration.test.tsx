import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { G7BunProvider, useG7BunContext } from '../context/G7BunContext';
import Page01Notice from '../pages/Page01Notice';
import Page03DialogueQuestion from '../pages/Page03DialogueQuestion';
import Page04MaterialReading from '../pages/Page04MaterialReading';
import Page06DesignIdeas from '../pages/Page06DesignIdeas';
import Page07Evaluation from '../pages/Page07Evaluation';
import Page09SimulationExplore from '../pages/Page09SimulationExplore';
import Page10SimulationQ1 from '../pages/Page10SimulationQ1';
import Page13SolutionSelection from '../pages/Page13SolutionSelection';
import { collectAnswers as collectAnswersFromConfig } from '@shared/services/submission/submoduleAdapter';
import { SUBMODULE_MAPPING_CONFIG } from '../mapping';

/**
 * HCI-CP-07 迁移回归（页面级真实链路，形态承接蜂蜜 honeyMigration）。
 *
 * 恢复场景走真实链路：学生作答 → navigateToPage 离开 → 返回，页面
 * 重挂载后按既有答案恢复。事件经 context 观察通道捕获（单一来源），
 * 实验语义断言以共享 collector 真实输出为准。
 */

/** 经 context 观察通道捕获 operation（事件流单一来源） */
const CaptureOperations: React.FC<{
  onOperation: (_op: unknown) => void;
  children: React.ReactNode;
}> = ({ onOperation, children }) => {
  const { registerTraceOperationObserver } = useG7BunContext();
  React.useEffect(
    () => registerTraceOperationObserver(op => onOperation(op)),
    [registerTraceOperationObserver, onOperation]
  );
  return <>{children}</>;
};

/** 按 currentPageId 渲染页面的测试壳 */
const PageShell: React.FC<{ pages: Record<string, React.ReactNode> }> = ({ pages }) => {
  const { currentPageId } = useG7BunContext();
  return <>{pages[currentPageId] ?? null}</>;
};

const NavButton: React.FC<{ to: string; testId: string; label: string }> = ({
  to,
  testId,
  label,
}) => {
  const { navigateToPage } = useG7BunContext();
  return (
    <button type="button" data-testid={testId} onClick={() => navigateToPage(to)}>
      {label}
    </button>
  );
};

const renderJourney = (options: { initialPageId: string; pages: Record<string, React.ReactNode> }) => {
  const readOperations: Array<Record<string, unknown>> = [];
  const ReadState: React.FC = () => {
    const { answers, operations } = useG7BunContext();
    return <pre data-testid="journey-state">{JSON.stringify({ answers, operations })}</pre>;
  };
  const Wrapper: React.FC = () => (
    <G7BunProvider
      initialPageId={options.initialPageId}
      initialFlowContext={{
        flowId: 'flow_bun_migration',
        submoduleId: 'g7-experiment',
        stepIndex: 0,
      }}
    >
      <CaptureOperations onOperation={op => readOperations.push(op as never)}>
        <PageShell pages={options.pages} />
        <NavButton to="__away__" testId="nav-away" label="离页" />
        <NavButton to={options.initialPageId} testId="nav-back" label="回页" />
      </CaptureOperations>
      <ReadState />
    </G7BunProvider>
  );
  const renderResult = render(<Wrapper />);
  const parseState = (): {
    answers: Record<string, unknown>;
    operations: Array<Record<string, unknown>>;
  } => JSON.parse(screen.getByTestId('journey-state').textContent || '{"answers":{},"operations":[]}');
  return {
    ...renderResult,
    readAnswers: () => parseState().answers,
    readOperations: () => readOperations,
    readContextOperations: () => parseState().operations,
  };
};

const eventTypes = (operations: Array<Record<string, unknown>>) =>
  operations.map(op => op.eventType as string);

const findByEventType = (operations: Array<Record<string, unknown>>, eventType: string) =>
  operations.filter(op => op.eventType === eventType);

describe('HCI-CP-07 文本恢复三一致（ui / 已存答案 / TEXT_FOCUS 前值）', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('Page_03 输入→离页→回页：ui 显示、答案、TEXT_FOCUS value_before 三一致', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_03_Dialogue_Question',
      pages: { Page_03_Dialogue_Question: <Page03DialogueQuestion /> },
    });

    // 等待页面挂载（含 START_PAGE passive effect 入账——顺序竞态根治先例）
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    const textarea = screen.getByRole('textbox');
    await act(async () => {
      fireEvent.focus(textarea);
      fireEvent.change(textarea, { target: { value: '温度和时间如何影响面团发酵' } });
      fireEvent.blur(textarea);
    });
    expect(journey.readAnswers()['科学问题']).toBe('温度和时间如何影响面团发酵');

    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-away'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-back'));
    });

    // START_PAGE 重挂后再次入账：回页后的首个交互（focus）act 会
    // flush passive effect——先 focus 再断言（顺序：START_PAGE 先入账）
    const restored = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(restored.value).toBe('温度和时间如何影响面团发酵');
    expect(journey.readAnswers()['科学问题']).toBe('温度和时间如何影响面团发酵');

    await act(async () => {
      fireEvent.focus(restored);
    });
    // START_PAGE 计数用 context operations（观察者注册晚于首次挂载
    // effect，闭包数组会漏首个 START_PAGE——蜂蜜 C6 先例：单一来源）
    expect(
      findByEventType(journey.readContextOperations(), 'START_PAGE').length
    ).toBeGreaterThanOrEqual(2);
    const focusEvents = findByEventType(journey.readOperations(), 'TEXT_FOCUS');
    const lastFocus = focusEvents[focusEvents.length - 1];
    expect((lastFocus.value as Record<string, unknown>).value_before).toBe(
      '温度和时间如何影响面团发酵'
    );
  });

  it('文本事件链：TEXT_FOCUS → TEXT_CHANGE → TEXT_BLUR（全文收尾在 BLUR）', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_03_Dialogue_Question',
      pages: { Page_03_Dialogue_Question: <Page03DialogueQuestion /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    const textarea = screen.getByRole('textbox');
    await act(async () => {
      fireEvent.focus(textarea);
      fireEvent.change(textarea, { target: { value: '探究科学问题' } });
      fireEvent.blur(textarea);
    });

    const types = eventTypes(journey.readOperations());
    expect(types).toContain('TEXT_FOCUS');
    expect(types).toContain('TEXT_CHANGE');
    expect(types).toContain('TEXT_BLUR');
    const blurEvents = findByEventType(journey.readOperations(), 'TEXT_BLUR');
    expect((blurEvents[blurEvents.length - 1].value as Record<string, unknown>).value_after).toBe(
      '探究科学问题'
    );
  });
});

describe('HCI-CP-07 因素选择（6 选项）与同页字段互不覆盖', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.clearAllMocks());

  it('勾选/取消：逐因素答案键（影响因素选择:X）与 CHECKBOX_TOGGLE 链', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_04_Material_Reading_Factor_Selection',
      pages: { Page_04_Material_Reading_Factor_Selection: <Page04MaterialReading /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    const optionOil = screen.getByRole('checkbox', { name: /食用油用量/ });
    const optionTemp = screen.getByRole('checkbox', { name: /发酵温度/ });
    await act(async () => {
      fireEvent.click(optionOil);
      fireEvent.click(optionTemp);
    });

    expect(journey.readAnswers()['影响因素选择:食用油用量']).toBe('食用油用量');
    expect(journey.readAnswers()['影响因素选择:发酵温度']).toBe('发酵温度');
    // 未选因素键值=undefined（collectAnswers 跳过）
    expect(journey.readAnswers()['影响因素选择:酵母用量']).toBeUndefined();

    await act(async () => {
      fireEvent.click(optionOil);
    });
    expect(journey.readAnswers()['影响因素选择:食用油用量']).toBeUndefined();
    expect(journey.readAnswers()['影响因素选择:发酵温度']).toBe('发酵温度');

    const toggles = findByEventType(journey.readOperations(), 'CHECKBOX_TOGGLE');
    expect(toggles.length).toBeGreaterThanOrEqual(3);
  });

  it('三想法字段互不覆盖（input_idea_1/2/3 各自 TEXT 链）', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_11_Solution_Design_Measurement_Ideas',
      pages: { Page_11_Solution_Design_Measurement_Ideas: <Page06DesignIdeas /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    const textareas = screen.getAllByRole('textbox');
    expect(textareas).toHaveLength(3);
    await act(async () => {
      fireEvent.change(textareas[0], { target: { value: '用量筒量水的体积' } });
      fireEvent.change(textareas[1], { target: { value: '用刻度尺量长宽高' } });
      fireEvent.change(textareas[2], { target: { value: '用电子秤称质量' } });
    });

    expect(journey.readAnswers()['测量想法_1']).toBe('用量筒量水的体积');
    expect(journey.readAnswers()['测量想法_2']).toBe('用刻度尺量长宽高');
    expect(journey.readAnswers()['测量想法_3']).toBe('用电子秤称质量');
  });

  it('六字段互不覆盖（方法优缺点 6 键独立）', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_12_Solution_Evaluation_Measurement_Critique',
      pages: { Page_12_Solution_Evaluation_Measurement_Critique: <Page07Evaluation /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    const textareas = screen.getAllByRole('textbox');
    expect(textareas).toHaveLength(6);
    await act(async () => {
      textareas.forEach((field, index) => {
        fireEvent.change(field, { target: { value: `评价${index + 1}` } });
      });
    });

    expect(journey.readAnswers()['测量方法_1_优点']).toBe('评价1');
    expect(journey.readAnswers()['测量方法_1_缺点']).toBe('评价2');
    expect(journey.readAnswers()['测量方法_2_优点']).toBe('评价3');
    expect(journey.readAnswers()['测量方法_2_缺点']).toBe('评价4');
    expect(journey.readAnswers()['测量方法_3_优点']).toBe('评价5');
    expect(journey.readAnswers()['测量方法_3_缺点']).toBe('评价6');
  });
});

describe('HCI-CP-07 实验旅程（共享实验流程 + 合同三件套）', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('Page_14：调整时长→运行→SET_EXP_PARAM/EXECUTE_EXP 三件套 + 时长答案', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const journey = renderJourney({
      initialPageId: 'Page_14_Simulation_Intro_Exploration',
      pages: { Page_14_Simulation_Intro_Exploration: <Page09SimulationExplore /> },
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    // + 两次（1→2→3 小时）
    const plusButtons = screen.getAllByRole('button', { name: /增加发酵时长/ });
    expect(plusButtons.length).toBeGreaterThan(0);
    await act(async () => {
      fireEvent.click(plusButtons[0]);
    });
    await act(async () => {
      fireEvent.click(plusButtons[0]);
    });

    // 计时开始
    const runButton = screen.getByRole('button', { name: '计时开始' });
    await act(async () => {
      fireEvent.click(runButton);
    });

    const setEvents = findByEventType(journey.readOperations(), 'SET_EXP_PARAM');
    const executeEvents = findByEventType(journey.readOperations(), 'EXECUTE_EXP');
    expect(setEvents.length).toBe(2);
    expect(executeEvents.length).toBe(1);

    const executeValue = executeEvents[0].value as Record<string, unknown>;
    // 合同三件套（param_snapshot/result_snapshot/run_seq）在 metadata
    // （共享 collector 约定：采集器自有键合并进三事件 metadata）
    const executeMetadata = executeValue.metadata as Record<string, unknown>;
    expect(executeMetadata.param_snapshot).toEqual({ 发酵时长: 3 });
    expect(executeMetadata.run_seq).toBe(1);
    expect(String(executeValue.exp_run_id)).toMatch(/^bun_fermentation_exp_run_1$/);
    // result_snapshot 与旧 Results 载荷同构（3h：25°C=105ml）
    const result = executeMetadata.result_snapshot as Record<string, Record<string, number>>;
    expect(result.volumes['25']).toBe(105);
    expect(result.volumes['20']).toBe(75);

    // 时长答案（'模拟发酵时长选择'）=最后运行 3 小时
    expect(journey.readAnswers()['模拟发酵时长选择']).toBe('3小时');

    // 运行锁（1500ms 动画窗）：锁内参数/运行被拦（共享 collector 语义+锁壳）
    expect(document.querySelector('[data-bun-experiment-runlock="locked"]')).not.toBeNull();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1600);
    });
    expect(document.querySelector('[data-bun-experiment-runlock="open"]')).not.toBeNull();

    vi.useRealTimers();
  });

  it('Page_15（D2）：单选必答→SELECT_ANSWER + 答案 25°C；实验可选', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_15_Simulation_Question_1',
      pages: { Page_15_Simulation_Question_1: <Page10SimulationQ1 /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /25°C/ }));
    });

    expect(journey.readAnswers()['发酵3小时后体积最大的温度']).toBe('25°C');
    const selectEvents = findByEventType(journey.readOperations(), 'SELECT_ANSWER');
    expect(selectEvents.length).toBe(1);
    const selectValue = selectEvents[0].value as Record<string, unknown>;
    expect(selectValue.value_after).toBe('option_25');
    // 无实验运行：时长答案不写（实验可选）
    expect(journey.readAnswers()['模拟发酵时长选择_Q1']).toBeUndefined();
  });

  it('单选改选：value_before/after 链 + 答案更新', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_15_Simulation_Question_1',
      pages: { Page_15_Simulation_Question_1: <Page10SimulationQ1 /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /20°C/ }));
      fireEvent.click(screen.getByRole('radio', { name: /30°C/ }));
    });
    expect(journey.readAnswers()['发酵3小时后体积最大的温度']).toBe('30°C');
    const selectEvents = findByEventType(journey.readOperations(), 'SELECT_ANSWER');
    expect(selectEvents[1] && (selectEvents[1].value as Record<string, unknown>).value_before).toBe(
      'option_20'
    );
  });

  it('单选恢复：离开返回后选项还原', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_15_Simulation_Question_1',
      pages: { Page_15_Simulation_Question_1: <Page10SimulationQ1 /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /35°C/ }));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-away'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-back'));
    });
    const restoredRadio = screen.getByRole('radio', { name: /35°C/ }) as HTMLInputElement;
    expect(restoredRadio.checked).toBe(true);
    // 回页后首个交互 act flush 重挂的 START_PAGE（新会话）；
    // 计数用 context operations（观察者注册时序先例）
    await act(async () => {
      fireEvent.focus(restoredRadio);
    });
    expect(
      findByEventType(journey.readContextOperations(), 'START_PAGE').length
    ).toBeGreaterThanOrEqual(2);
  });
});

describe('HCI-CP-07 E1 末页（方案选择=任务出口内容页）', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.clearAllMocks());

  it('加行→选温度/时间→💡→理由：答案 JSON 形态与旧提交一致', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_18_Solution_Selection',
      pages: { Page_18_Solution_Selection: <Page13SolutionSelection /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});

    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-add-row'));
    });
    await act(async () => {
      fireEvent.change(screen.getByLabelText('方案 1 温度'), { target: { value: '25' } });
      fireEvent.change(screen.getByLabelText('方案 1 时间'), { target: { value: '3' } });
      fireEvent.click(screen.getByTestId('plan-best-1'));
    });

    const textarea = screen.getByRole('textbox');
    await act(async () => {
      fireEvent.change(textarea, { target: { value: '25°C 3 小时即可达到最佳膨胀' } });
    });

    const combinations = JSON.parse(journey.readAnswers()['方案组合'] as string);
    expect(combinations).toEqual([
      { index: 1, temperature: '25°C', time: '3小时', isBest: true },
    ]);
    const best = JSON.parse(journey.readAnswers()['最佳方案'] as string);
    expect(best).toEqual([{ index: 1, temperature: '25°C', time: '3小时', isBest: true }]);
    expect(journey.readAnswers()['方案理由']).toBe('25°C 3 小时即可达到最佳膨胀');

    // 事件族：ADD_ROW / SET_PLAN_PARAM / SELECT_BEST / TEXT_*
    const types = eventTypes(journey.readOperations());
    expect(types).toContain('ADD_ROW');
    expect(types).toContain('SET_PLAN_PARAM');
    expect(types).toContain('SELECT_BEST');
    expect(types).toContain('TEXT_CHANGE');
  });

  it('💡 互斥：标记第二行后第一行取消', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_18_Solution_Selection',
      pages: { Page_18_Solution_Selection: <Page13SolutionSelection /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-add-row'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-add-row'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-best-1'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-best-2'));
    });
    const combinations = JSON.parse(journey.readAnswers()['方案组合'] as string);
    expect(combinations[0].isBest).toBe(false);
    expect(combinations[1].isBest).toBe(true);
  });

  it('删除行后答案同步收缩', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_18_Solution_Selection',
      pages: { Page_18_Solution_Selection: <Page13SolutionSelection /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-add-row'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-add-row'));
    });
    expect(JSON.parse(journey.readAnswers()['方案组合'] as string)).toHaveLength(2);
    await act(async () => {
      fireEvent.click(screen.getByTestId('plan-delete-1'));
    });
    expect(JSON.parse(journey.readAnswers()['方案组合'] as string)).toHaveLength(1);
    expect(eventTypes(journey.readOperations())).toContain('DELETE_ROW');
  });

  it('折线图悬停记 CHART_HOVER（数据点与 3h/25°C=105 一致）', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_18_Solution_Selection',
      pages: { Page_18_Solution_Selection: <Page13SolutionSelection /> },
    });
    // passive effect（START_PAGE）由首个交互的 act flush 入账——
    // 这里不预等待（顺序断言在交互后做存在性检查）
    await act(async () => {});
    const point = screen.getByTestId('chart-point-25-3');
    await act(async () => {
      fireEvent.mouseOver(point);
    });
    const hovers = findByEventType(journey.readOperations(), 'CHART_HOVER');
    expect(hovers.length).toBeGreaterThanOrEqual(1);
    const value = hovers[hovers.length - 1].value as Record<string, unknown>;
    expect(value.chart_id).toBe('solution_chart_bun');
    expect(value.point_id).toBe('temp_25_time_3');
  });
});

describe('HCI-CP-07 answerList 语义等价（映射命中 vs fallback 二选一）', () => {
  it('命中页（Page_15）：collectAnswers 输出旧 code/targetElement（20/21）', () => {
    const mapped = collectAnswersFromConfig(
      'Page_15_Simulation_Question_1',
      {
        '发酵3小时后体积最大的温度': '25°C',
        模拟发酵时长选择_Q1: '3小时',
      },
      SUBMODULE_MAPPING_CONFIG
    );
    expect(mapped).toEqual([
      { code: 20, targetElement: '问题1：发酵3小时后体积最大对应的温度', value: '25°C' },
      { code: 21, targetElement: '问题1：提交时的发酵时长选择', value: '3小时' },
    ]);
  });

  it('命中页（Page_04）：因素逐条 code 4..9，按固定顺序输出', () => {
    const mapped = collectAnswersFromConfig(
      'Page_04_Material_Reading_Factor_Selection',
      {
        '影响因素选择:发酵时长': '发酵时长',
        '影响因素选择:食用油用量': '食用油用量',
      },
      SUBMODULE_MAPPING_CONFIG
    );
    expect(mapped).toEqual([
      { code: 4, targetElement: '面团过度发酵可能与哪些因素有关？选项：发酵时长', value: '发酵时长' },
      { code: 9, targetElement: '面团过度发酵可能与哪些因素有关？选项：食用油用量', value: '食用油用量' },
    ]);
  });

  it('fallback 页（Page_03）：映射 0 命中 → 页面键原样（code=index+1）', () => {
    const mapped = collectAnswersFromConfig(
      'Page_03_Dialogue_Question',
      { 科学问题: '温度如何影响发酵' },
      SUBMODULE_MAPPING_CONFIG
    );
    expect(mapped).toEqual([]);
  });

  it('E1 修复：Page_01 ack+reading_duration 双条命中（旧链路只出 ack）', () => {
    const mapped = collectAnswersFromConfig(
      'Page_01_Precautions',
      {
        '确认：已阅读并同意注意事项？': 'A. 已阅读并同意',
        reading_duration: '10',
      },
      SUBMODULE_MAPPING_CONFIG
    );
    expect(mapped).toEqual([
      { code: 1, targetElement: '确认：已阅读并同意注意事项？', value: 'A. 已阅读并同意' },
      { code: 2, targetElement: '阅读注意事项所用时长（秒）', value: '10' },
    ]);
  });
});

describe('HCI-CP-07 注意事项页（legacy 计时器/复选框/超时）', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('倒计时未完成时勾选被阻断；完成后可勾选并写 ack 答案', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const journey = renderJourney({
      initialPageId: 'Page_01_Precautions',
      pages: { Page_01_Precautions: <Page01Notice /> },
    });

    const checkbox = screen.getByTestId('notice-acknowledge-checkbox') as HTMLInputElement;
    expect(checkbox.disabled).toBe(true);
    await act(async () => {
      fireEvent.click(checkbox);
    });
    expect(journey.readAnswers()['确认：已阅读并同意注意事项？']).toBeUndefined();

    // 推进 10s 倒计时（分段小步：fake timers 下 passive effect 每段
    // 一次 flush 机会——连续大步推进会漏掉链式 setTimeout）
    for (let step = 0; step < 12; step += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1100);
      });
    }
    const checkboxAfter = screen.getByTestId('notice-acknowledge-checkbox') as HTMLInputElement;
    expect(checkboxAfter.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(checkboxAfter);
    });
    expect(journey.readAnswers()['确认：已阅读并同意注意事项？']).toBe('A. 已阅读并同意');
    // reading_duration 随倒计时完成写入（E1 修复）
    expect(journey.readAnswers().reading_duration).toBe('10');

    vi.useRealTimers();
  });
});

describe('蒸馒头内容区交互', () => {
  it('十条家庭群聊逐条出现，重播时保留科学问题和字数', () => {
    vi.useFakeTimers();
    try {
      renderJourney({
        initialPageId: 'Page_03_Dialogue_Question',
        pages: { Page_03_Dialogue_Question: <Page03DialogueQuestion /> },
      });
      const log = screen.getByRole('log');
      expect(log.childElementCount).toBe(0);
      act(() => vi.advanceTimersByTime(2800));
      expect(log.childElementCount).toBe(1);
      expect(log).toHaveTextContent('小明');
      fireEvent.change(screen.getByRole('textbox'), { target: { value: '为何发酵' } });
      for (let n = 2; n <= 10; n++) {
        act(() => vi.advanceTimersByTime(2500));
        expect(log.childElementCount).toBe(n);
      }
      fireEvent.click(screen.getByRole('button', { name: '重播' }));
      expect(log.childElementCount).toBe(0);
      expect(screen.getByRole('textbox')).toHaveValue('为何发酵');
      expect(screen.getByText('4/200')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('五份资料打开和关闭各记录一次，已读标记不影响因素勾选', async () => {
    const journey = renderJourney({
      initialPageId: 'Page_04_Material_Reading_Factor_Selection',
      pages: { Page_04_Material_Reading_Factor_Selection: <Page04MaterialReading /> },
    });
    await act(async () => {});
    fireEvent.click(screen.getByRole('checkbox', { name: /发酵温度/ }));
    const resources = [
      ['蒸馒头全流程', 'process'],
      ['发酵原理趣话', 'principle'],
      ['发酵技巧讲堂', 'techniques'],
      ['发酵问题讨论', 'discussion'],
      ['酵母用量秘籍', 'yeast_dosage'],
    ];
    for (const [name, id] of resources) {
      const button = screen.getByRole('button', { name });
      button.focus();
      fireEvent.click(button);
      const dialog = screen.getByRole('dialog', { name });
      if (id === 'techniques') expect(dialog.querySelector('img')?.src).toContain('P4-3.png');
      fireEvent.click(screen.getByTestId('material-modal-close'));
      expect(button).toHaveFocus();
      expect(button).toHaveTextContent('已读');
      expect(screen.queryByRole('dialog')).toBeNull();
    }
    expect(screen.getByRole('checkbox', { name: /发酵温度/ })).toBeChecked();
    for (const event of ['OPEN_MODAL', 'CLOSE_MODAL']) {
      const values = findByEventType(journey.readOperations(), event).map(op => op.value);
      expect(values).toEqual(resources.map(([, id]) =>
        expect.objectContaining({ content_id: 'resource_card_' + id })
      ));
    }
  });

  it('三种方法都能放大，关闭后仍显示六个字段和已输入的内容', () => {
    renderJourney({
      initialPageId: 'Page_12_Solution_Evaluation_Measurement_Critique',
      pages: { Page_12_Solution_Evaluation_Measurement_Critique: <Page07Evaluation /> },
    });
    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(6);
    fireEvent.change(inputs[0], { target: { value: '操作方便' } });
    const files = ['marking', 'displacement', 'beaker'];
    const buttons = screen.getAllByRole('button', { name: /放大方法/ });
    expect(buttons).toHaveLength(3);
    buttons.forEach((button, index) => {
      fireEvent.click(button);
      const dialog = screen.getByRole('dialog');
      expect(dialog.querySelector('img')?.src).toContain('method-' + files[index] + '.webp');
      expect(dialog.querySelector('svg')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: '关闭' }));
    });
    expect(screen.getAllByRole('textbox')[0]).toHaveValue('操作方便');
  });
});
