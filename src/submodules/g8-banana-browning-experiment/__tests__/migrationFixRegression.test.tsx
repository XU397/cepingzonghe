import '@testing-library/jest-dom';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  G8BananaBrowningProvider,
  useG8BananaBrowningContext,
} from '../context/G8BananaBrowningContext';
import Page01Notice from '../pages/Page01Notice';
import Page03BananaMystery from '../pages/Page03BananaMystery';
import Page04BananaBrowningReading from '../pages/Page04BananaBrowningReading';
import Page06BananaBrowningDesign from '../pages/Page06BananaBrowningDesign';
import Page07BananaBrowningEvaluation from '../pages/Page07BananaBrowningEvaluation';
import Page09BananaBrowningSimulationMain from '../pages/Page09BananaBrowningSimulationMain';
import Page10SimulationQuestion1 from '../pages/Page10SimulationQuestion1';
import Page13SolutionSelection from '../pages/Page13SolutionSelection';

/**
 * HCI-CP-05 修复轮回归（C2R1 F1/F2/F4/F5/F7/兼容风险，审查者复现序列
 * R1-R6 为模板）。
 *
 * 恢复场景构造走真实链路：学生作答 → navigateToPage 离开 → 返回，
 * 页面重挂载后按既有答案恢复（与生产"提交后回到已答页"同路径）。
 */

/** 经 context 观察通道捕获 operation（事件流单一来源） */
const CaptureOperations: React.FC<{
  onOperation: (_op: unknown) => void;
  children: React.ReactNode;
}> = ({ onOperation, children }) => {
  const { registerTraceOperationObserver } = useG8BananaBrowningContext();
  React.useEffect(
    () => registerTraceOperationObserver(op => onOperation(op)),
    [registerTraceOperationObserver, onOperation]
  );
  return <>{children}</>;
};

/** 按 currentPageId 渲染页面的测试壳（模拟 Component 的 PageRouter） */
const PageShell: React.FC<{ pages: Record<string, React.ReactNode> }> = ({ pages }) => {
  const { currentPageId } = useG8BananaBrowningContext();
  return <>{pages[currentPageId] ?? null}</>;
};

/** 导航按钮（navigateToPage 真实通道；离页会清 operations） */
const NavButton: React.FC<{ to: string; testId: string; label: string }> = ({
  to,
  testId,
  label,
}) => {
  const { navigateToPage } = useG8BananaBrowningContext();
  return (
    <button type="button" data-testid={testId} onClick={() => navigateToPage(to)}>
      {label}
    </button>
  );
};

const renderJourney = (options: {
  initialPageId: string;
  pages: Record<string, React.ReactNode>;
  onOperation?: (_op: unknown) => void;
  timers?: { task: number };
}) => {
  const readOperations: Array<Record<string, unknown>> = [];
  const { onOperation, timers } = options;
  const Wrapper: React.FC = () => (
    <G8BananaBrowningProvider
      initialPageId={options.initialPageId}
      initialFlowContext={{ flowId: 'flow_fix', submoduleId: 'g8-banana-browning-experiment', stepIndex: 0 }}
      options={timers ? { timers } : undefined}
    >
      <CaptureOperations onOperation={op => readOperations.push(op as never)}>
        <PageShell pages={options.pages} />
        <NavButton to="__away__" testId="nav-away" label="离页" />
        <NavButton to={options.initialPageId} testId="nav-back" label="回页" />
      </CaptureOperations>
    </G8BananaBrowningProvider>
  );
  const renderResult = render(<Wrapper />);
  return { ...renderResult, readOperations, onOperation };
};

describe('C2R1-F1 text restoration consistency (ui / saved answer / focus before)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.clearAllMocks();
  });

  const cases: Array<{
    name: string;
    initialPageId: string;
    awayAndBackPage: React.ReactNode;
    label: RegExp;
    fieldId: string;
    typed: string;
  }> = [
    {
      name: 'input_question_1（Q1）',
      initialPageId: 'banana_mystery',
      awayAndBackPage: <Page03BananaMystery />,
      label: /根据左侧对话，请写出接下来小明要探究的科学问题/,
      fieldId: 'input_question_1',
      typed: 'saved-real-answer-q1',
    },
    {
      name: 'input_idea_1（Q3a）',
      initialPageId: 'banana_browning_design',
      awayAndBackPage: <Page06BananaBrowningDesign />,
      label: /想法1/,
      fieldId: 'input_idea_1',
      typed: 'saved-real-answer-q3a',
    },
    {
      name: 'input_idea_2（Q3b）',
      initialPageId: 'banana_browning_design',
      awayAndBackPage: <Page06BananaBrowningDesign />,
      label: /想法2/,
      fieldId: 'input_idea_2',
      typed: 'saved-real-answer-q3b',
    },
    {
      name: 'input_idea_3（Q3c）',
      initialPageId: 'banana_browning_design',
      awayAndBackPage: <Page06BananaBrowningDesign />,
      label: /想法3/,
      fieldId: 'input_idea_3',
      typed: 'saved-real-answer-q3c',
    },
    {
      name: 'method_1_advantage（Q4a）',
      initialPageId: 'banana_browning_evaluation',
      awayAndBackPage: <Page07BananaBrowningEvaluation />,
      label: /图像法的优点/,
      fieldId: 'method_1_advantage',
      typed: 'saved-real-answer-q4a',
    },
    {
      name: 'method_3_disadvantage（Q4f）',
      initialPageId: 'banana_browning_evaluation',
      awayAndBackPage: <Page07BananaBrowningEvaluation />,
      label: /称重法的缺点/,
      fieldId: 'method_3_disadvantage',
      typed: 'saved-real-answer-q4f',
    },
    {
      name: 'reason_text（Q8_理由，裁定①必修的旧缺陷）',
      initialPageId: 'solution_selection',
      awayAndBackPage: <Page13SolutionSelection />,
      label: /请说明理由/,
      fieldId: 'reason_text',
      typed: 'saved-reason-should-restore',
    },
  ];

  it.each(cases)(
    '$name：返回页面后 ui 显示已存答案且 TEXT_FOCUS 前值一致',
    async ({ initialPageId, awayAndBackPage, label, fieldId, typed }) => {
      const { readOperations } = renderJourney({
        initialPageId,
        pages: { [initialPageId]: awayAndBackPage, __away__: <div>away</div> },
      });

      // 学生作答（真实输入链路：collectAnswer 写入 answerDraft）
      const control = await screen.findByLabelText(label, {}, { timeout: 5000 });
      fireEvent.change(control, { target: { value: typed } });
      expect(control).toHaveValue(typed);

      // 离页 → 回页（页面重挂载，恢复路径生效）
      fireEvent.click(screen.getByTestId('nav-away'));
      fireEvent.click(screen.getByTestId('nav-back'));

      // ui：显示恢复值（与已存答案一致）
      const restoredControl = await screen.findByLabelText(label, {}, { timeout: 5000 });
      expect(restoredControl).toHaveValue(typed);

      // before：恢复后聚焦，TEXT_FOCUS 前值 = 恢复值（与 UI 一致）
      readOperations.length = 0;
      fireEvent.focus(restoredControl);
      const focusEvents = readOperations.filter(op => op.eventType === 'TEXT_FOCUS');
      expect(focusEvents).toHaveLength(1);
      expect((focusEvents[0].value as Record<string, unknown>).field_id).toBe(fieldId);
      expect((focusEvents[0].value as Record<string, unknown>).value_before).toBe(typed);
    }
  );
});

describe('C2R1-F2 experiment result only after run; zero before run and after reset', () => {
  it('未运行调参保持零结果；运行后展示快照；重置回零', async () => {
    renderJourney({
      initialPageId: 'banana_browning_simulation_main',
      pages: {
        banana_browning_simulation_main: <Page09BananaBrowningSimulationMain />,
        __away__: <div>away</div>,
      },
    });

    await screen.findByRole('button', { name: '增加储存天数' }, { timeout: 5000 });
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
      fireEvent.click(screen.getByRole('button', { name: '增加储存天数' }));
    });
    // 未运行：六项保持 0%（不得推算出 35% 等结果）
    expect(screen.queryByLabelText('海南2℃香蕉黑变比例35%')).toBeNull();
    expect(screen.getAllByLabelText(/香蕉黑变比例0%/)).toHaveLength(6);

    // SVG 与 3D 同步播放；先验证初态，再验证第六天已采集的快照。
    vi.useFakeTimers();
    try {
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: '开始实验' }));
      });
      expect(screen.getAllByLabelText(/香蕉黑变比例0%/)).toHaveLength(6);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(6000);
      });
    } finally {
      vi.useRealTimers();
    }
    expect(screen.getByLabelText('海南2℃香蕉黑变比例35%')).toBeInTheDocument();
    expect(screen.getByLabelText('菲律宾2℃香蕉黑变比例65%')).toBeInTheDocument();

    // 重置：回到零结果
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: '重置' }));
    });
    expect(screen.queryByLabelText('海南2℃香蕉黑变比例35%')).toBeNull();
    expect(screen.getAllByLabelText(/香蕉黑变比例0%/)).toHaveLength(6);
  });
});

describe('C2R1-F4 method evaluation inputs stay multiline and keep newlines', () => {
  it('六个 Q4 控件为 textarea 且保留换行', async () => {
    renderJourney({
      initialPageId: 'banana_browning_evaluation',
      pages: {
        banana_browning_evaluation: <Page07BananaBrowningEvaluation />,
        __away__: <div>away</div>,
      },
    });

    const labels = [
      /图像法的优点/,
      /图像法的缺点/,
      /网格法的优点/,
      /网格法的缺点/,
      /称重法的优点/,
      /称重法的缺点/,
    ];
    for (const label of labels) {
      const control = await screen.findByLabelText(label, {}, { timeout: 5000 });
      expect(control.tagName).toBe('TEXTAREA');
    }

    const control = screen.getByLabelText(/图像法的优点/);
    fireEvent.change(control, { target: { value: 'line-one\nline-two' } });
    expect(control).toHaveValue('line-one\nline-two');
  });
});

describe('C2R1-F5 experiment run lock during 1200ms presentation window', () => {
  it('锁定窗口内参数/运行交互被拦截（仅一次运行记录）；解锁后恢复', async () => {
    vi.useFakeTimers();
    try {
      const { readOperations } = renderJourney({
        initialPageId: 'simulation_question_1',
        pages: {
          simulation_question_1: <Page10SimulationQuestion1 />,
          __away__: <div>away</div>,
        },
      });

      // lazy 页面解析：推进 fake timers 让 Suspense/act 完成
      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      const increment = screen.getByRole('button', { name: '增加储存天数' });
      const run = screen.getByRole('button', { name: '开始实验' });

      act(() => {
        fireEvent.click(increment); // 0→3
      });
      act(() => {
        fireEvent.click(run); // EXECUTE day3 → 运行锁生效（effect 检测新运行）
      });
      act(() => {
        // 锁定窗口内的后续交互（参数 + 两次运行）必须被拦截
        fireEvent.click(increment);
        fireEvent.click(run);
        fireEvent.click(run);
      });

      const paramEvents = readOperations.filter(op => op.eventType === 'SET_EXP_PARAM');
      const executeEvents = readOperations.filter(op => op.eventType === 'EXECUTE_EXP');
      expect(paramEvents).toHaveLength(1);
      expect(executeEvents).toHaveLength(1);

      // 1200ms 后解锁：参数交互恢复
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1300);
      });
      act(() => {
        fireEvent.click(increment); // 3→6
      });
      expect(readOperations.filter(op => op.eventType === 'SET_EXP_PARAM')).toHaveLength(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it('R3-2: 重置在锁窗内立即可用并解除锁窗（Base 序列 SET×2/EXECUTE×2/RESET×1）', async () => {
    vi.useFakeTimers();
    try {
      const { readOperations } = renderJourney({
        initialPageId: 'simulation_question_1',
        pages: {
          simulation_question_1: <Page10SimulationQuestion1 />,
          __away__: <div>away</div>,
        },
      });

      await act(async () => {
        await vi.advanceTimersByTimeAsync(500);
      });
      const increment = screen.getByRole('button', { name: '增加储存天数' });
      const run = screen.getByRole('button', { name: '开始实验' });
      const reset = screen.getByRole('button', { name: '重置' });

      // 复审序列（分拍）：加天数 → 运行（锁窗开启）→ 重置（锁窗立即解除）→ 加天数 → 运行
      act(() => {
        fireEvent.click(increment); // SET 0→3
      });
      act(() => {
        fireEvent.click(run); // EXECUTE day3，进入 1200ms 锁窗
      });
      act(() => {
        fireEvent.click(reset); // RESET：锁窗立即解除（Base 行为）
      });
      act(() => {
        fireEvent.click(increment); // SET 0→3（重置后天数回 0）
      });
      act(() => {
        fireEvent.click(run); // EXECUTE day3
      });

      const paramEvents = readOperations.filter(op => op.eventType === 'SET_EXP_PARAM');
      const executeEvents = readOperations.filter(op => op.eventType === 'EXECUTE_EXP');
      const resetEvents = readOperations.filter(op => op.eventType === 'RESET_EXP');
      expect(paramEvents).toHaveLength(2);
      expect(executeEvents).toHaveLength(2);
      expect(resetEvents).toHaveLength(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('C2R1-F7 notice duration derives from options.timers.task', () => {
  it('任务计时配置 20 分钟时显示 20 分钟', async () => {
    renderJourney({
      initialPageId: 'intro_notice',
      timers: { task: 20 * 60 },
      pages: { intro_notice: <Page01Notice />, __away__: <div>away</div> },
    });

    await screen.findByText(/预计用时 20 分钟/, {}, { timeout: 5000 });
    expect(screen.queryByText(/预计用时 40 分钟/)).toBeNull();
  });

  it('未配置计时选项时回退默认 40 分钟', async () => {
    renderJourney({
      initialPageId: 'intro_notice',
      pages: { intro_notice: <Page01Notice />, __away__: <div>away</div> },
    });

    await screen.findByText(/预计用时 40 分钟/, {}, { timeout: 5000 });
  });
});

describe('C2R1 兼容风险：因素选择 target 保持旧 factor_selection 前缀', () => {
  it('CHECKBOX_TOGGLE 的 targetElement 为 factor_selection_<optionId>（非实例前缀）', async () => {
    const { readOperations } = renderJourney({
      initialPageId: 'banana_browning_reading',
      pages: {
        banana_browning_reading: <Page04BananaBrowningReading />,
        __away__: <div>away</div>,
      },
    });

    const humidity = await screen.findByRole('checkbox', { name: 'B. 环境湿度' }, { timeout: 5000 });
    act(() => {
      fireEvent.click(humidity);
    });

    const toggle = readOperations.find(op => op.eventType === 'CHECKBOX_TOGGLE') as {
      targetElement: string;
    };
    expect(toggle).toBeDefined();
    expect(toggle.targetElement).toMatch(/P[\d.]+_factor_selection_option_b$/);
    expect(toggle.targetElement).not.toContain('inst_factor_selection');
  });
});
