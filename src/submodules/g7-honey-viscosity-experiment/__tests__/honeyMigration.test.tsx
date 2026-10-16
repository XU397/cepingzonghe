import '@testing-library/jest-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  G7HoneyViscosityProvider,
  useG7HoneyViscosityContext,
} from '../context/G7HoneyViscosityContext';
import Page03HoneyQuestion from '../pages/Page03HoneyQuestion';
import Page04HoneyFactorSelection from '../pages/Page04HoneyFactorSelection';
import Page06HoneyDesign from '../pages/Page06HoneyDesign';
import Page07HoneyEvaluation from '../pages/Page07HoneyEvaluation';
import Page09HoneySimulationExplore from '../pages/Page09HoneySimulationExplore';
import Page10HoneyAnalysis1 from '../pages/Page10HoneyAnalysis1';
import Page13HoneySolution from '../pages/Page13HoneySolution';
import { createTaskTraceValidator } from '@shared/assembly/runtime/createTaskTraceValidator';
import type {
  TaskFieldRegistry,
  TaskContentRegistry,
} from '@shared/assembly/export/taskRegistry';
import fieldRegistryJson from '../generated/field-registry.json';
import contentRegistryJson from '../generated/content-registry.json';
import runtimeArtifacts from '../generated/task-contract-artifacts.json';
import { G8_BANANA_TASK_DECLARATION } from '../../g8-banana-browning-experiment/declaration';
import { G7_HONEY_TASK_DECLARATION } from '../declaration';
import { resolveExperimentModel } from '../models';

/**
 * HCI-CP-06 迁移回归（页面级真实链路）。
 *
 * 恢复场景构造走真实链路：学生作答 → navigateToPage 离开 → 返回，
 * 页面重挂载后按既有答案恢复（与生产"提交后回到已答页"同路径）。
 * 所有事件经 context 观察通道捕获（单一来源），实验语义断言以共享
 * collector 的真实输出为准。
 */

const honeyTaskTraceValidator = createTaskTraceValidator({
  fieldRegistry: fieldRegistryJson as unknown as TaskFieldRegistry,
  contentRegistry: contentRegistryJson as unknown as TaskContentRegistry,
  schemaVersionLiteral: runtimeArtifacts.schemaVersionLiteral,
});

/** 经 context 观察通道捕获 operation（事件流单一来源） */
const CaptureOperations: React.FC<{
  onOperation: (op: unknown) => void;
  children: React.ReactNode;
}> = ({ onOperation, children }) => {
  const { registerTraceOperationObserver } = useG7HoneyViscosityContext();
  React.useEffect(
    () => registerTraceOperationObserver(op => onOperation(op)),
    [registerTraceOperationObserver, onOperation]
  );
  return <>{children}</>;
};

/** 按 currentPageId 渲染页面的测试壳（模拟 Component 的 PageRouter） */
const PageShell: React.FC<{ pages: Record<string, React.ReactNode> }> = ({ pages }) => {
  const { currentPageId } = useG7HoneyViscosityContext();
  return <>{pages[currentPageId] ?? null}</>;
};

/** 导航按钮（navigateToPage 真实通道；离页会清 operations） */
const NavButton: React.FC<{ to: string; testId: string; label: string }> = ({
  to,
  testId,
  label,
}) => {
  const { navigateToPage } = useG7HoneyViscosityContext();
  return (
    <button type="button" data-testid={testId} onClick={() => navigateToPage(to)}>
      {label}
    </button>
  );
};

interface JourneyHandle {
  readAnswers: () => Record<string, unknown>;
  readOperations: () => Array<Record<string, unknown>>;
  /** context operations 状态（含挂载期 START_PAGE；导航离页会清空） */
  readContextOperations: () => Array<Record<string, unknown>>;
}

const renderJourney = (options: {
  initialPageId: string;
  pages: Record<string, React.ReactNode>;
}) => {
  const readOperations: Array<Record<string, unknown>> = [];
  const ReadState: React.FC = () => {
    const { answers, operations } = useG7HoneyViscosityContext();
    return (
      <pre data-testid="journey-state">
        {JSON.stringify({ answers, operations })}
      </pre>
    );
  };
  const Wrapper: React.FC = () => (
    <G7HoneyViscosityProvider
      initialPageId={options.initialPageId}
      initialFlowContext={{
        flowId: 'flow_honey_migration',
        submoduleId: 'g7-honey-viscosity-experiment',
        stepIndex: 0,
      }}
    >
      <CaptureOperations onOperation={op => readOperations.push(op as never)}>
        <PageShell pages={options.pages} />
        <NavButton to="__away__" testId="nav-away" label="离页" />
        <NavButton to={options.initialPageId} testId="nav-back" label="回页" />
      </CaptureOperations>
      <ReadState />
    </G7HoneyViscosityProvider>
  );
  const renderResult = render(<Wrapper />);
  const parseState = (): {
    answers: Record<string, unknown>;
    operations: Array<Record<string, unknown>>;
  } =>
    JSON.parse(
      screen.getByTestId('journey-state').textContent || '{"answers":{},"operations":[]}'
    );
  const handle: JourneyHandle = {
    readAnswers: () => parseState().answers,
    readOperations: () => readOperations,
    readContextOperations: () => parseState().operations,
  };
  return { ...renderResult, ...handle };
};

const eventTypes = (operations: Array<Record<string, unknown>>) =>
  operations.map(op => op.eventType as string);

const findByEventType = (
  operations: Array<Record<string, unknown>>,
  eventType: string
) => operations.filter(op => op.eventType === eventType);

const realDateNow = Date.now;

describe('HCI-CP-06 文本恢复三一致（ui / 已存答案 / TEXT_FOCUS 前值）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  const cases: Array<{
    name: string;
    initialPageId: string;
    page: React.ReactNode;
    fieldId: string;
    typed: string;
  }> = [
    {
      name: 'input_question_1（Q1，多行无字数上限=蜂蜜原规则）',
      initialPageId: 'honey_question',
      page: <Page03HoneyQuestion />,
      fieldId: 'input_question_1',
      typed: '蜂蜜的黏度和含水量温度有什么关系？',
    },
    {
      name: 'input_idea_1（Q3a）',
      initialPageId: 'honey_design',
      page: <Page06HoneyDesign />,
      fieldId: 'input_idea_1',
      typed: 'saved-real-answer-q3a',
    },
    {
      name: 'method_2_disadvantage（Q4d）',
      initialPageId: 'honey_evaluation',
      page: <Page07HoneyEvaluation />,
      fieldId: 'method_2_disadvantage',
      typed: 'saved-real-answer-q4d',
    },
    {
      name: 'reason_text（Q8_理由）',
      initialPageId: 'honey_solution',
      page: <Page13HoneySolution />,
      fieldId: 'reason_text',
      typed: '理由：落球时间两秒左右最接近。',
    },
  ];

  it.each(cases)('$name', async ({ initialPageId, page, fieldId, typed }) => {
    const journey = renderJourney({ initialPageId, pages: { [initialPageId]: page } });

    // 作答（真实输入链：focus → change）
    const domId = fieldId === 'input_question_1'
      ? 'inst_input_question_1'
      : fieldId === 'input_idea_1'
        ? 'inst_input_idea_1'
        : fieldId === 'method_2_disadvantage'
          ? 'inst_method_2_disadvantage'
          : 'inst_reason_text';
    const control = document.getElementById(domId) as HTMLInputElement | null;
    expect(control).not.toBeNull();
    await act(async () => {
      fireEvent.focus(control!);
    });
    await act(async () => {
      fireEvent.change(control!, { target: { value: typed } });
    });

    // 答案路径已写（answer key 形态）
    expect(journey.readAnswers()[fieldId === 'input_question_1' ? 'Q1_科学问题' : fieldId === 'input_idea_1' ? 'Q3a_想法1' : fieldId === 'method_2_disadvantage' ? 'Q4d_落球法缺点' : 'Q8_理由']).toBe(typed);

    // 离页 → 回页（真实导航通道）
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-away'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-back'));
    });

    // 三一致：UI 显示 / 已存答案 / TEXT_FOCUS 前值
    const restoredControl = document.getElementById(domId) as HTMLInputElement;
    expect(restoredControl.value).toBe(typed);
    expect(
      journey.readAnswers()[
        fieldId === 'input_question_1'
          ? 'Q1_科学问题'
          : fieldId === 'input_idea_1'
            ? 'Q3a_想法1'
            : fieldId === 'method_2_disadvantage'
              ? 'Q4d_落球法缺点'
              : 'Q8_理由'
      ]
    ).toBe(typed);

    // 恢复后的焦点探针：TEXT_FOCUS 前值=恢复值（三一致的第三面）
    await act(async () => {
      fireEvent.focus(restoredControl);
    });

    const operations = journey.readOperations();
    const focusEvents = findByEventType(operations, 'TEXT_FOCUS');
    expect(focusEvents.length).toBeGreaterThanOrEqual(2);
    const lastFocus = focusEvents[focusEvents.length - 1]!.value as Record<string, unknown>;
    expect(lastFocus.field_id).toBe(fieldId);
    expect(lastFocus.value_before).toBe(typed);

    // 首会话离页时 collector dispose 补齐收尾：TEXT_CHANGE（value_after
    // 合同语义为 null，合并粒度）+ TEXT_BLUR（全文证据 value_after=已答内容）
    const changeEvents = findByEventType(operations, 'TEXT_CHANGE');
    expect(changeEvents.length).toBeGreaterThanOrEqual(1);
    const blurEvents = findByEventType(operations, 'TEXT_BLUR');
    expect(blurEvents.length).toBeGreaterThanOrEqual(1);
    const lastBlur = blurEvents[blurEvents.length - 1]!.value as Record<string, unknown>;
    expect(lastBlur.value_after).toBe(typed);
    // 恢复+focus 探针本身不产生新的 TEXT_CHANGE（恢复不是学生操作）
    const changeCountBeforeProbe = changeEvents.length;
    await act(async () => {
      fireEvent.blur(restoredControl);
    });
    expect(findByEventType(journey.readOperations(), 'TEXT_CHANGE')).toHaveLength(
      changeCountBeforeProbe
    );
  });
});

describe('HCI-CP-06 逐页交互与事件（共享组件消费）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('Page04 因素选择：6 选项（含 option_e/f）勾选/取消 + 答案逗号串 + 任务校验器通过', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_factor_selection',
      pages: { honey_factor_selection: <Page04HoneyFactorSelection /> },
    });

    // 勾选 option_c（人为搅拌）与 option_e（倾倒速度）——option_e 在 banana
    // 绑定校验器下无法合法（其 registry 只注册 a-d），蜂蜜任务 registry 全量注册
    const optionC = document.getElementById('inst_factor_selection_option_c') as HTMLInputElement;
    const optionE = document.getElementById('inst_factor_selection_option_e') as HTMLInputElement;
    expect(optionC).not.toBeNull();
    expect(optionE).not.toBeNull();

    await act(async () => {
      fireEvent.click(optionC);
    });
    await act(async () => {
      fireEvent.click(optionE);
    });

    expect(journey.readAnswers()['Q2_影响因素']).toBe('option_c,option_e');

    const toggles = findByEventType(journey.readOperations(), 'CHECKBOX_TOGGLE');
    expect(toggles).toHaveLength(2);
    expect((toggles[1]!.value as Record<string, unknown>).value_after).toEqual([
      'option_c',
      'option_e',
    ]);

    // 取消 option_c：过程可追溯
    await act(async () => {
      fireEvent.click(optionC);
    });
    expect(journey.readAnswers()['Q2_影响因素']).toBe('option_e');
    const togglesAfterCancel = findByEventType(journey.readOperations(), 'CHECKBOX_TOGGLE');
    expect(
      (togglesAfterCancel[2]!.value as Record<string, unknown>).value_before
    ).toEqual(['option_c', 'option_e']);
    expect(
      (togglesAfterCancel[2]!.value as Record<string, unknown>).value_after
    ).toEqual(['option_e']);
  });

  it('Page04 资料弹层：OPEN_MODAL/CLOSE_MODAL（content_id=蜂蜜专属素材）', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_factor_selection',
      pages: { honey_factor_selection: <Page04HoneyFactorSelection /> },
    });

    await act(async () => {
      fireEvent.click(screen.getByText('蜂蜜酿造流程'));
    });
    const opens = findByEventType(journey.readOperations(), 'OPEN_MODAL');
    expect(opens).toHaveLength(1);
    expect((opens[0]!.value as Record<string, unknown>).content_id).toBe(
      'resource_card_brewing'
    );

    await act(async () => {
      fireEvent.click(screen.getByText('×'));
    });
    const closes = findByEventType(journey.readOperations(), 'CLOSE_MODAL');
    expect(closes).toHaveLength(1);
    expect((closes[0]!.value as Record<string, unknown>).content_id).toBe(
      'resource_card_brewing'
    );
  });

  it('Page06 三个想法字段独立（互不覆盖的 TEXT 链）', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_design',
      pages: { honey_design: <Page06HoneyDesign /> },
    });

    const idea1 = document.getElementById('inst_input_idea_1') as HTMLTextAreaElement;
    const idea2 = document.getElementById('inst_input_idea_2') as HTMLTextAreaElement;
    const idea3 = document.getElementById('inst_input_idea_3') as HTMLTextAreaElement;
    expect(idea1.tagName).toBe('TEXTAREA');
    expect(idea2.tagName).toBe('TEXTAREA');
    expect(idea3.tagName).toBe('TEXTAREA');
    // 300 字上限（蜂蜜原规则）进浏览器级约束
    expect(idea1.maxLength).toBe(300);

    await act(async () => {
      fireEvent.change(idea1, { target: { value: '观察流动性' } });
    });
    await act(async () => {
      fireEvent.change(idea2, { target: { value: '落球计时' } });
    });
    await act(async () => {
      fireEvent.change(idea3, { target: { value: '倾斜流速' } });
    });

    expect(journey.readAnswers()['Q3a_想法1']).toBe('观察流动性');
    expect(journey.readAnswers()['Q3b_想法2']).toBe('落球计时');
    expect(journey.readAnswers()['Q3c_想法3']).toBe('倾斜流速');
  });

  it('Page07 六优缺点字段多行且保留换行（multiline 逐实例配置）', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_evaluation',
      pages: { honey_evaluation: <Page07HoneyEvaluation /> },
    });

    const ids = [
      'inst_method_1_advantage',
      'inst_method_1_disadvantage',
      'inst_method_2_advantage',
      'inst_method_2_disadvantage',
      'inst_method_3_advantage',
      'inst_method_3_disadvantage',
    ];
    ids.forEach(id => {
      const control = document.getElementById(id) as HTMLTextAreaElement;
      expect(control.tagName).toBe('TEXTAREA');
      // 蜂蜜原规则：无字数上限
      expect(control.maxLength).toBe(-1);
    });

    const target = document.getElementById('inst_method_2_advantage') as HTMLTextAreaElement;
    await act(async () => {
      fireEvent.change(target, { target: { value: 'line-one\nline-two' } });
    });
    expect(journey.readAnswers()['Q4c_落球法优点']).toBe('line-one\nline-two');
  });

  it('Page09 实验旅程：调温/计时/重置的 SET_EXP_PARAM/EXECUTE_EXP/RESET_EXP + result_snapshot=四量筒落球时间', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    // 运行按钮文案=蜂蜜原"计时开始"（声明 presentation.runLabel 同源）
    const runButton = screen.getByRole('button', { name: '计时开始' });
    expect(runButton).toBeInTheDocument();

    // 调温 25→30（共享区间步进）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    const setEvents = findByEventType(journey.readOperations(), 'SET_EXP_PARAM');
    expect(setEvents).toHaveLength(1);
    const setValue = setEvents[0]!.value as Record<string, unknown>;
    expect(setValue.param_id).toBe('exp_param_temperature');
    expect(setValue.param_name).toBe('温度');
    expect(setValue.value_before).toBe(25);
    expect(setValue.value_after).toBe(30);

    // 计时开始（30℃：落球时间 [8.6, 3.1, 1.8, 1.1]，最长 8.6s）
    await act(async () => {
      fireEvent.click(runButton);
    });
    const executeEvents = findByEventType(journey.readOperations(), 'EXECUTE_EXP');
    expect(executeEvents).toHaveLength(1);
    const executeValue = executeEvents[0]!.value as Record<string, unknown>;
    expect(executeValue.exp_run_id).toBe('honey_viscosity_exp_run_1');
    const executeMeta = executeValue.metadata as Record<string, unknown>;
    expect(executeMeta.param_snapshot).toEqual({ 温度: 30 });
    expect(executeMeta.result_snapshot).toEqual({
      water_content_options: [15, 17, 19, 21],
      temperature: 30,
      fall_times: [8.6, 3.1, 1.6, 1.1],
    });
    expect(executeMeta.run_seq).toBe(1);
    expect(executeMeta.actor).toBe('student');
    expect(executeMeta.source_instance_id).toBe('honey_viscosity');

    // 未运行/重置=零结果的呈现边界在模型 renderResult 单测覆盖；
    // 此处验证结果位渲染了四量筒时间（DOM 值存在）
    expect(screen.getByTestId('honey-beaker-time-15').textContent).toBe('8.6');

    // 重置（蜂蜜原语义：动画期间不可用——先推进过动画窗口再重置）
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8600);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    const resetEvents = findByEventType(journey.readOperations(), 'RESET_EXP');
    expect(resetEvents).toHaveLength(1);
    const resetMeta = resetEvents[0]!.value as Record<string, unknown>;
    expect((resetMeta.metadata as Record<string, unknown>).param_snapshot_before_reset).toEqual({
      温度: 30,
    });
    expect((resetMeta.metadata as Record<string, unknown>).reset_count).toBe(1);

    // 重置后回零结果画面
    expect(screen.getByTestId('honey-beaker-time-15').textContent).toBe('0.0');
  });

  it('Page09 落球锁：动画窗口内温度/计时/重置全部拦截（蜂蜜原面板 isExperimenting 语义，无重置豁免）', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    // 锁经 effect 生效（分拍断言）
    expect(document.querySelector('[data-honey-experiment-runlock="locked"]')).not.toBeNull();

    // 动画窗口内（25℃ 最长 16.5s）：调温/再次计时/重置全部被拦
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    expect(findByEventType(journey.readOperations(), 'SET_EXP_PARAM')).toHaveLength(0);
    expect(findByEventType(journey.readOperations(), 'EXECUTE_EXP')).toHaveLength(1);
    expect(findByEventType(journey.readOperations(), 'RESET_EXP')).toHaveLength(0);

    // 动画结束（16.5s 后）恢复操作
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16500);
    });
    expect(document.querySelector('[data-honey-experiment-runlock="open"]')).not.toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    expect(findByEventType(journey.readOperations(), 'RESET_EXP')).toHaveLength(1);
  });

  it('Page10 分析页：单选作答（option_c→"C"）与恢复', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_analysis_1',
      pages: { honey_analysis_1: <Page10HoneyAnalysis1 /> },
    });

    const optionC = document.getElementById('question_1_option_c') as HTMLInputElement;
    await act(async () => {
      fireEvent.click(optionC);
    });

    // answerList 语义等价：旧形态=字母码（formatAnswerValue → "C. 19%"）
    expect(journey.readAnswers()['Q5_含水量下落时间最长']).toBe('C');

    const selectEvents = findByEventType(journey.readOperations(), 'SELECT_ANSWER');
    expect(selectEvents).toHaveLength(1);
    const selectValue = selectEvents[0]!.value as Record<string, unknown>;
    expect(selectValue.question_id).toBe('question_1');
    expect(selectValue.option_id).toBe('option_c');
    expect((selectValue.metadata as Record<string, unknown>).actor).toBe('student');

    // 离页回页恢复（选择类经 Seeder）
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-away'));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId('nav-back'));
    });
    expect((document.getElementById('question_1_option_c') as HTMLInputElement).checked).toBe(
      true
    );
  });

  it('Page13 方案选择：动态表格事件保留 + 理由文本共享组件（500 上限）', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_solution',
      pages: { honey_solution: <Page13HoneySolution /> },
    });

    const reason = document.getElementById('inst_reason_text') as HTMLTextAreaElement;
    expect(reason.tagName).toBe('TEXTAREA');
    expect(reason.maxLength).toBe(500);

    // 表格：默认一行，选温度+含水量 → 方案表格答案写入
    const tempSelect = screen.getByLabelText('组合1温度选择') as HTMLSelectElement;
    const waterSelect = screen.getByLabelText('组合1含水量选择') as HTMLSelectElement;
    await act(async () => {
      fireEvent.change(tempSelect, { target: { value: '35' } });
    });
    await act(async () => {
      fireEvent.change(waterSelect, { target: { value: '19' } });
    });

    const setPlanEvents = findByEventType(journey.readOperations(), 'SET_PLAN_PARAM');
    expect(setPlanEvents).toHaveLength(2);
    const tableAnswer = journey.readAnswers()['Q8_方案表格'] as string;
    expect(tableAnswer).toContain('"temperature":"35"');
    expect(tableAnswer).toContain('"waterContent":"19"');

    await act(async () => {
      fireEvent.change(reason, { target: { value: '落球时间约两秒的组合最合理' } });
    });
    expect(journey.readAnswers()['Q8_理由']).toBe('落球时间约两秒的组合最合理');
  });

  it('真实旅程事件通过蜂蜜任务级校验器（含 option_e/f 与蜂蜜素材身份）', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_factor_selection',
      pages: {
        honey_factor_selection: <Page04HoneyFactorSelection />,
      },
    });

    await act(async () => {
      fireEvent.click(screen.getByText('掺假蜂蜜探析'));
    });
    await act(async () => {
      fireEvent.click(screen.getByText('×'));
    });
    await act(async () => {
      fireEvent.click(document.getElementById('inst_factor_selection_option_e')!);
    });

    // context operations 状态含挂载期 START_PAGE（观察者通道在挂载后
    // 才注册，会漏挂载事件——mark 组装用 context 状态的单一来源）
    const operations = journey.readContextOperations();
    const answerPage = operations;
    const submitAttempt = {
      code: 999, // 占位：组装时按序重排（下一行 map 之后追加为末位 code）
      eventType: 'SUBMIT_ATTEMPT',
      targetElement: 'P1.04_next_button',
      time: '2026-06-14T10:00:05.000+08:00',
      value: {
        trace_id: 'honey-validator-submit',
        page_id: 'page_03_factor_selection',
        page_type: 'HONEY_INFO_SELECTION',
        target_id: 'next_button',
        target_type: 'button',
        submit_attempt_id: 'honey-submit-1',
        validation_status: 'success',
        metadata: {
          missing_fields: [],
          submit_trigger: 'next_button',
          actor: 'student',
        },
      },
    };
    const operationList = [
      ...answerPage.map((op, index) => ({
        ...op,
        code: index + 1,
      })),
      { ...submitAttempt, code: answerPage.length + 1 },
    ];
    expect(operationList.some(op => op.eventType === 'START_PAGE')).toBe(true);
    expect(() =>
      honeyTaskTraceValidator({
        pageNumber: '1.04',
        pageDesc: '资料阅读',
        beginTime: '2026-06-14T10:00:00.000+08:00',
        endTime: '2026-06-14T10:00:05.000+08:00',
        imgList: [],
        answerList: [],
        operationList,
      })
    ).not.toThrow();
  });
});

describe('C6R1 修复：对话与表格操作说明唯一源自声明', () => {
  it('Page03 对话 9 条从声明解析（角色交替=旧 dialogueMessages 序列）', async () => {
    const journey = renderJourney({
      initialPageId: 'honey_question',
      pages: { honey_question: <Page03HoneyQuestion /> },
    });
    void journey;
    // 声明唯一源的解析结果（页面 useMemo 同逻辑）：9 条、ming/dad 交替、小明起头
    const chatInstance = G7_HONEY_TASK_DECLARATION.pages
      .find(page => page.pageId === 'page_02_question_generation')!
      .instances.find(inst => inst.instanceId === 'inst_chat_dialogue')!;
    const messages = (chatInstance.content!.body || '')
      .split('|')
      .map(text => text.trim())
      .filter(Boolean)
      .map((text, index) => ({ role: index % 2 === 0 ? 'ming' : 'dad', text }));
    expect(messages).toHaveLength(9);
    expect(messages.map(message => message.role)).toEqual([
      'ming', 'dad', 'ming', 'dad', 'ming', 'dad', 'ming', 'dad', 'ming',
    ]);
    expect(messages[0].text).toBe('爸爸，今天倒蜂蜜时，我发现蜂蜜没有之前那么黏稠了。');
    expect(messages[6].text).toContain('蜂蜜是要避光保存的');
    expect(messages[8].text).toBe('好的！');
  });

  it('页面不再维护第二份副本（源码无对话/表格说明硬编码残留）', () => {
    const page03 = readFileSync(
      path.resolve(process.cwd(), 'src/submodules/g7-honey-viscosity-experiment/pages/Page03HoneyQuestion.tsx'),
      'utf8'
    );
    // 旧副本的特征字面量不得回归（双向第二面：删除页面旧副本后无第二源）
    expect(page03).not.toContain("role: 'ming', text: '爸爸");
    expect(page03).not.toContain('dialogueMessages = [');
    expect(page03).toContain('inst_chat_dialogue');

    const page13 = readFileSync(
      path.resolve(process.cwd(), 'src/submodules/g7-honey-viscosity-experiment/pages/Page13HoneySolution.tsx'),
      'utf8'
    );
    expect(page13).not.toContain('可以添加多个方案');
    expect(page13).toContain('plan_table_instruction');
  });
});

describe('C6R2 修复：重置保留已选温度（蜂蜜原语义）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('base-reset 序列：25→30→运行→完成→重置→运行，两次运行 param_snapshot 均 {温度:30}', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    // 30℃ 最长 8.6s：推过动画窗口解锁
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8600);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    // 重置后温度显示仍为 30（不回 25）
    expect(screen.getByText('30 ℃')).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });

    const executes = findByEventType(journey.readOperations(), 'EXECUTE_EXP');
    expect(executes).toHaveLength(2);
    const snapshots = executes.map(
      op => (op.value as Record<string, unknown>).metadata as Record<string, unknown>
    );
    // Base 行为 [30, 30]：重置只清结果不改参数选择
    expect(snapshots.map(meta => (meta.param_snapshot as Record<string, unknown>)['温度'])).toEqual([30, 30]);
    // 运行序号推进（两轮可区分）
    expect(snapshots.map(meta => meta.run_seq)).toEqual([1, 2]);
  });
});

describe('C6R7 修复：重置语义在 UI 与事件源两层一致（保留参数）', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('审查序列①：45→运行→完成→重置→降温——UI 显示 40 且 SET.value_before=45', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    for (let i = 0; i < 4; i += 1) {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
      });
    }
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1601);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '减少温度' }));
    });

    // UI 侧：显示 40
    expect(screen.getByText('40 ℃')).toBeInTheDocument();
    // 事件侧：重置后的 SET 前值=45（分叉缺陷形态=25）
    const setEvents = findByEventType(journey.readOperations(), 'SET_EXP_PARAM');
    const lastSet = setEvents[setEvents.length - 1]!.value as Record<string, unknown>;
    expect(lastSet.value_before).toBe(45);
    expect(lastSet.value_after).toBe(40);
  });

  it('审查序列②：30→运行→完成→重置→重置——两次 RESET 的 before 快照 [30,30]', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8600);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });

    const resetEvents = findByEventType(journey.readOperations(), 'RESET_EXP');
    expect(resetEvents).toHaveLength(2);
    const beforeSnapshots = resetEvents.map(
      op =>
        ((op.value as Record<string, unknown>).metadata as Record<string, unknown>)
          .param_snapshot_before_reset as Record<string, unknown>
    );
    // 分叉缺陷形态=[30,25]；修复后 UI/事件源一致 [30,30]
    expect(beforeSnapshots.map(snapshot => snapshot['温度'])).toEqual([30, 30]);
    expect(
      resetEvents.map(op => ((op.value as Record<string, unknown>).metadata as Record<string, unknown>).reset_count)
    ).toEqual([1, 2]);
  });

  it('审查序列③（通用防再分叉）：重置后任一参数操作——UI 显示值==事件流 value_before', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    // 40℃ 运行→完成→重置（保留 40）→连点降温两次（40→30）
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
      });
    }
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(8601);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });

    // 双侧一致性：每次参数操作前，UI 当前显示值必须等于即将发生的 SET.value_before
    const readUiTemperature = () =>
      Number(
        (document.querySelector('[data-experiment-param="exp_param_temperature"]') as HTMLElement)
          .textContent?.match(/(\d+)/)?.[1]
      );
    for (let step = 0; step < 2; step += 1) {
      const uiValueBeforeClick = readUiTemperature();
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: '减少温度' }));
      });
      const setEvents = findByEventType(journey.readOperations(), 'SET_EXP_PARAM');
      const lastSet = setEvents[setEvents.length - 1]!.value as Record<string, unknown>;
      expect(lastSet.value_before, `第 ${step + 1} 次降温前 UI=${uiValueBeforeClick}`).toBe(uiValueBeforeClick);
    }
  });
});

describe('C6R3/C6R4 修复：连续运行重启动画与零态球位置', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('零态（初始/重置后）小球带顶部夹持位置类（C6R4）', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    const idleBall = document.querySelector(
      '[data-testid="honey-beaker-ball-15"]'
    ) as HTMLElement | null;
    expect(idleBall).not.toBeNull();
    expect(idleBall!.className).toContain('ballIdle');

    // 运行 → 完成后重置 → 回零态（球回顶部夹持）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(16500);
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    const resetBall = document.querySelector(
      '[data-testid="honey-beaker-ball-15"]'
    ) as HTMLElement | null;
    expect(resetBall!.className).toContain('ballIdle');
    expect(resetBall!.className).not.toContain('ballFalling');
  });

  it('连续两次运行：第二次按新运行身份重建呈现子树（上一轮完成态 DOM 不残留）', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-14T02:00:00.000Z'));
    const journey = renderJourney({
      initialPageId: 'honey_simulation_explore',
      pages: { honey_simulation_explore: <Page09HoneySimulationExplore /> },
    });

    // 第一次运行（45℃ 最长 1.6s，锁窗最短便于连续运行）；分拍点击
    // （锁经 effect 生效；同参重运行被 collector 防抖抑制，第二次换参数）
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '增加温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1601);
    });

    const firstRunBall = document.querySelector('[data-testid="honey-beaker-ball-15"]');
    const firstRunContainer = document.querySelector('[data-testid="honey-viscosity-result"]');
    expect(firstRunBall).not.toBeNull();

    // 第二次运行（降温到 40℃，新 expRunId）：呈现子树按运行身份 key 重挂
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '减少温度' }));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: '计时开始' }));
    });

    const executes = findByEventType(journey.readOperations(), 'EXECUTE_EXP');
    expect(executes).toHaveLength(2);
    const secondRunId = (executes[1]!.value as Record<string, unknown>).exp_run_id;
    expect(secondRunId).toBe('honey_viscosity_exp_run_2');
    // key 重挂的直接证据：结果容器为全新 DOM 节点（旧节点已脱离文档）
    const rebuiltContainer = document.querySelector('[data-testid="honey-viscosity-result"]');
    expect(rebuiltContainer).not.toBe(firstRunContainer);
    expect(rebuiltContainer!.contains(firstRunBall)).toBe(false);
    // 新球处于动画中（ballFalling 类 + 本轮 duration=15%@40℃ 的 2.7s）
    const secondRunBall = rebuiltContainer!.querySelector(
      '[data-testid="honey-beaker-ball-15"]'
    ) as HTMLElement;
    expect(secondRunBall.className).toContain('ballFalling');
    expect(secondRunBall.style.animationDuration).toBe('2.7s');
  });
});

describe('AC04：蜂蜜与 banana 定义不串用（逐项对照）', () => {
  it('两任务各自保留六个因素，选项文案不串用', () => {
    const bananaFactor = G8_BANANA_TASK_DECLARATION.pages
      .find(page => page.pageId === 'page_03_factor_selection')
      ?.instances.find(inst => inst.instanceId === 'inst_factor_selection');
    expect(bananaFactor?.options?.map(option => option.label)).toEqual([
      '环境温度',
      '环境湿度',
      '香蕉形状',
      '香蕉品种',
      '磕碰损伤',
      '香蕉甜度',
    ]);

    const honeyFactor = G7_HONEY_TASK_DECLARATION.pages
      .find(page => page.pageId === 'page_03_factor_selection')
      ?.instances.find(inst => inst.instanceId === 'inst_factor_selection');
    expect(honeyFactor?.options?.map(option => option.label)).toEqual([
      '含水量',
      '环境湿度',
      '人为搅拌',
      '微生物发酵',
      '倾倒速度',
      '掺入杂质',
    ]);
    // 两任务的候选因素除"环境湿度"这一科学共同项外无相同文案
    const sharedLabels = bananaFactor!.options!
      .map(option => option.label)
      .filter(label => honeyFactor!.options!.some(option => option.label === label));
    expect(sharedLabels).toEqual(['环境湿度']);
  });

  it('实验参数/模型不同：蜂蜜温度域 vs banana 天数域；compute 输出互不含对方内容', () => {
    const honeyModel = resolveExperimentModel('model.honey-viscosity');
    expect(honeyModel.params[0]!.paramId).toBe('exp_param_temperature');
    expect(honeyModel.params[0]!.domain).toEqual({ kind: 'range', min: 25, max: 45, step: 5, unit: '℃' });
    // 蜂蜜模型目录 fail-closed：banana 模型不在蜂蜜目录
    expect(() => resolveExperimentModel('model.banana-browning')).toThrow(/未知实验模型/);

    const honeyResult = JSON.stringify(honeyModel.compute({ 温度: 40 }));
    expect(honeyResult).not.toContain('browning');
    expect(honeyResult).not.toContain('海南');
    expect(honeyResult).not.toContain('菲律宾');
    expect(honeyResult).toContain('fall_times');
  });

  it('registry 身份不同：蜂蜜事件字面量=蜂蜜 registry，非 banana 字面量', () => {
    // HCI-CP-14：1.5.1（page_08 补重置/再运行场景事实；此前 1.5.0 页型改名）
    expect(runtimeArtifacts.fieldRegistryVersion).toBe(
      'g7-honey-viscosity-experiment-field-registry-1.5.1'
    );
    expect(runtimeArtifacts.contentRegistryVersion).toBe(
      'g7-honey-viscosity-experiment-content-registry-1.5.1'
    );
    expect(runtimeArtifacts.bundleHash).not.toBe(
      'bf438fc518ca6dabfe348fdb014269917a8981a74a81be2043827fd9aefa61ae'
    );
    void realDateNow;
  });
});
