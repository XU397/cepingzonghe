import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page09BananaBrowningSimulationMain from '../Page09BananaBrowningSimulationMain';
import Page10SimulationQuestion1 from '../Page10SimulationQuestion1';
import Page11SimulationQuestion2 from '../Page11SimulationQuestion2';
import Page12SimulationQuestion3 from '../Page12SimulationQuestion3';

/**
 * HCI-CP-05 迁移后回归：页面交互位由声明组装渲染（共享实验流程
 * DeclarativeExperimentPanel + banana 专属模型；共享单选组
 * DeclarativeSingleChoice）。断言保持迁移前语义基线：START_PAGE 元
 * 数据、EXECUTE_EXP 的参数/结果快照、SELECT_ANSWER 的注册字段/
 * target 定位/题序元数据、选项文案答案回写与恢复。
 */

type MockAnswerValue = string | number | boolean | null;

interface MockPageContext {
  logOperation: ReturnType<typeof vi.fn>;
  setPageStartTime: ReturnType<typeof vi.fn>;
  collectAnswer: ReturnType<typeof vi.fn>;
  registerTraceCollectorFlush: ReturnType<typeof vi.fn>;
  registerTraceOperationObserver: ReturnType<typeof vi.fn>;
  answers: Record<string, MockAnswerValue>;
  getPagePrefix: ReturnType<typeof vi.fn>;
}

interface TraceOperationValue {
  exp_run_id?: string;
  question_id?: string;
  option_id?: string;
  value_before?: unknown;
  value_after?: unknown;
  metadata?: Record<string, unknown>;
}

interface TraceOperation {
  eventType: string;
  targetElement: string;
  value: TraceOperationValue;
}

let mockPageContext: MockPageContext | null = null;

vi.mock('../../context/G8BananaBrowningContext', async () => {
  const actual = await vi.importActual<typeof import('../../context/G8BananaBrowningContext')>(
    '../../context/G8BananaBrowningContext'
  );

  return {
    ...actual,
    useG8BananaBrowningContext: () => mockPageContext ?? actual.useG8BananaBrowningContext(),
  };
});

const LEGACY_EVENT_TYPES = new Set([
  'simulation_operation',
  'simulation_run_result',
  'radio_select',
  'click',
]);

const cases: Array<{
  answerLabel: string;
  labeledAnswer: string;
  optionId: string;
  savedAnswer: string;
  savedAnswerOptionId: string;
  questionKey: string;
  questionId: string;
  questionIndex: number;
  PageComponent: ComponentType;
  targetPrefix: string;
}> = [
  {
    answerLabel: '6天',
    labeledAnswer: 'B. 6天',
    optionId: 'option_b',
    savedAnswer: '3天',
    savedAnswerOptionId: 'option_a',
    questionKey: 'Q5_海南香蕉变黑时间',
    questionId: 'question_1',
    questionIndex: 1,
    PageComponent: Page10SimulationQuestion1,
    targetPrefix: 'P1.10_',
  },
  {
    answerLabel: '海南香蕉',
    labeledAnswer: 'A. 海南香蕉',
    optionId: 'option_a',
    savedAnswer: '菲律宾香蕉',
    savedAnswerOptionId: 'option_b',
    questionKey: 'Q6_常温储存品种',
    questionId: 'question_2',
    questionIndex: 2,
    PageComponent: Page11SimulationQuestion2,
    targetPrefix: 'P1.11_',
  },
  {
    answerLabel: '18℃',
    labeledAnswer: 'C. 18℃',
    optionId: 'option_c',
    savedAnswer: '2℃',
    savedAnswerOptionId: 'option_a',
    questionKey: 'Q7_平缓温度',
    questionId: 'question_3',
    questionIndex: 3,
    PageComponent: Page12SimulationQuestion3,
    targetPrefix: 'P1.12_',
  },
];

const buildMockPageContext = (
  answerOverrides: Record<string, MockAnswerValue> = {},
  targetPrefix = 'P1.10_'
): MockPageContext => {
  const answers = { ...answerOverrides };

  return {
    logOperation: vi.fn(),
    setPageStartTime: vi.fn(),
    collectAnswer: vi.fn(({ targetElement, value }: { targetElement: string; value: string }) => {
      answers[targetElement] = value;
    }),
    registerTraceCollectorFlush: vi.fn(() => () => undefined),
    registerTraceOperationObserver: vi.fn(() => () => undefined),
    answers,
    getPagePrefix: vi.fn(() => targetPrefix),
  };
};

const readMockOperations = (): TraceOperation[] =>
  (mockPageContext?.logOperation.mock.calls ?? []).map(([operation]) => operation);

const expectNoLegacyEvents = (operations: TraceOperation[]) => {
  operations.forEach(operation => {
    expect(LEGACY_EVENT_TYPES.has(operation.eventType)).toBe(false);
  });
};

/** 在共享实验面板上执行一次"天数 0→3 后运行"旅程（真实组件操作） */
const runExperimentOnce = () => {
  fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
  fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
};

describe('Simulation question pages (declarative assembly)', () => {
  beforeEach(() => {
    mockPageContext = null;
  });

  afterEach(() => {
    mockPageContext = null;
    vi.clearAllMocks();
  });

  it('simulation main page starts with L2 START_PAGE and runs the shared experiment', () => {
    mockPageContext = buildMockPageContext({}, 'P1.9_');

    render(<Page09BananaBrowningSimulationMain />);
    runExperimentOnce();

    const operations = readMockOperations();

    expect(operations[0]).toEqual(
      expect.objectContaining({
        targetElement: 'P1.9_page',
        eventType: 'START_PAGE',
        value: expect.objectContaining({
          metadata: expect.objectContaining({
            initial_state: { days: 0 },
          }),
        }),
      })
    );
    expect(operations.some(operation => operation.eventType === 'EXECUTE_EXP')).toBe(true);
    expect(operations.some(operation => operation.eventType === 'SET_EXP_PARAM')).toBe(true);
    expectNoLegacyEvents(operations);
  });

  it.each(cases)('starts $questionId with L2 START_PAGE metadata', ({ PageComponent, targetPrefix }) => {
    mockPageContext = buildMockPageContext({}, targetPrefix);

    render(<PageComponent />);

    expect(mockPageContext.setPageStartTime).toHaveBeenCalledTimes(1);
    expect(readMockOperations()[0]).toEqual(
      expect.objectContaining({
        targetElement: `${targetPrefix}page`,
        eventType: 'START_PAGE',
        value: expect.objectContaining({
          metadata: expect.objectContaining({
            initial_state: { selected_option: null },
          }),
        }),
      })
    );
    expectNoLegacyEvents(readMockOperations());
  });

  it.each(cases)('shared experiment panel emits EXECUTE_EXP for $questionId', ({ PageComponent, targetPrefix }) => {
    mockPageContext = buildMockPageContext({}, targetPrefix);

    render(<PageComponent />);
    runExperimentOnce();

    const operations = readMockOperations();
    const executeOperations = operations.filter(operation => operation.eventType === 'EXECUTE_EXP');

    expect(executeOperations).toHaveLength(1);
    expect(executeOperations[0]).toEqual(
      expect.objectContaining({
        targetElement: `${targetPrefix}execute_exp`,
        value: expect.objectContaining({
          // banana 实例前缀 + 运行序号（与迁移前 banana_browning_exp_run_N 语义一致）
          exp_run_id: 'banana_browning_exp_run_1',
          metadata: expect.objectContaining({
            param_snapshot: { days: 3 },
            result_snapshot: {
              day: 3,
              results: [
                { origin: '海南', temperature: '2℃', browning: 0.05 },
                { origin: '海南', temperature: '10℃', browning: 0.03 },
                { origin: '海南', temperature: '18℃', browning: 0.04 },
                { origin: '菲律宾', temperature: '2℃', browning: 0.03 },
                { origin: '菲律宾', temperature: '10℃', browning: 0.02 },
                { origin: '菲律宾', temperature: '18℃', browning: 0.03 },
              ],
            },
            click_debounce_applied: false,
            run_seq: 1,
          }),
        }),
      })
    );
    expectNoLegacyEvents(operations);
  });

  it.each(cases)(
    'SELECT_ANSWER logs option id and metadata for $questionId',
    ({ PageComponent, answerLabel, labeledAnswer, optionId, questionKey, questionId, questionIndex, targetPrefix }) => {
      mockPageContext = buildMockPageContext({}, targetPrefix);

      render(<PageComponent />);
      fireEvent.click(screen.getByLabelText(labeledAnswer));

      expect(mockPageContext.collectAnswer).toHaveBeenCalledWith({
        targetElement: questionKey,
        value: answerLabel,
      });

      const operations = readMockOperations();
      const selectionOperations = operations.filter(operation => operation.eventType === 'SELECT_ANSWER');

      expect(selectionOperations).toHaveLength(1);
      expect(selectionOperations[0]).toEqual(
        expect.objectContaining({
          targetElement: `${targetPrefix}${questionId}_${optionId}`,
          value: expect.objectContaining({
            question_id: questionId,
            option_id: optionId,
            value_before: null,
            value_after: optionId,
            metadata: expect.objectContaining({
              option_text: answerLabel,
              question_index: questionIndex,
              total_question_count: 3,
            }),
          }),
        })
      );
      expectNoLegacyEvents(operations);
    }
  );

  it.each(cases)(
    'SELECT_ANSWER uses rehydrated saved answer as value_before for $questionId',
    ({
      PageComponent,
      answerLabel,
      labeledAnswer,
      optionId,
      savedAnswer,
      savedAnswerOptionId,
      questionId,
      targetPrefix,
    }) => {
      mockPageContext = buildMockPageContext({ [questionKeyOf(questionId)]: savedAnswer }, targetPrefix);

      render(<PageComponent />);
      fireEvent.click(screen.getByLabelText(labeledAnswer));

      const selectionOperation = readMockOperations().find(
        operation => operation.eventType === 'SELECT_ANSWER'
      );

      expect(selectionOperation).toEqual(
        expect.objectContaining({
          targetElement: `${targetPrefix}${questionId}_${optionId}`,
          value: expect.objectContaining({
            value_before: savedAnswerOptionId,
            value_after: optionId,
          }),
        })
      );
      expectNoLegacyEvents(readMockOperations());
      void answerLabel;
    }
  );

  it.each(cases)(
    'rehydrates selected option from saved answer on mount for $questionId',
    ({ PageComponent, answerLabel, labeledAnswer, questionKey, targetPrefix }) => {
      mockPageContext = buildMockPageContext({ [questionKey]: answerLabel }, targetPrefix);

      render(<PageComponent />);

      expect(screen.getByLabelText(labeledAnswer)).toBeChecked();
      expectNoLegacyEvents(readMockOperations());
    }
  );
});

const questionKeyOf = (questionId: string): string => {
  const caseItem = cases.find(item => item.questionId === questionId);
  if (!caseItem) {
    throw new Error(`unknown questionId ${questionId}`);
  }
  return caseItem.questionKey;
};
