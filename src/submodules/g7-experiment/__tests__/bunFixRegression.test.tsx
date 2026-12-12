import '@testing-library/jest-dom';
import React, { createElement } from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import type { MarkObject } from '@shared/services/submission/schema.ts';
import G7BunExperiment from '../Component';
import { G7BunProvider } from '../context/G7BunContext';
import fs from 'node:fs';
import path from 'node:path';
import Page03DialogueQuestion from '../pages/Page03DialogueQuestion';
import Page06DesignIdeas from '../pages/Page06DesignIdeas';
import Page13SolutionSelection from '../pages/Page13SolutionSelection';
import { getInitialPage, getSubPageNumByPageId } from '../mapping';
import { getDeclarationPageByStandardPageId } from '../declaration';
import BunLineChart from '../components/BunLineChart';
import { bunFermentationModel } from '../models';

/**
 * HCI-CP-07 修复轮回归（C7R1-C7R7，审查序列逐项落测）。
 */

const submitSpy = vi.fn(async (_options?: { markOverride?: MarkObject }) => true);
/** legacy 页（无 L2）走 defaultSubmit：经 buildMark 采集提交 mark */
const defaultSubmitMarks: MarkObject[] = [];

vi.mock('@shared/ui/PageFrame', async () => {
  const ReactModule = await import('react');
  const { useG7BunContext } = await import('../context/G7BunContext');

  const AssessmentPageFrame = ({ children, footerSlot, onNext, submission }: any) => {
    const { currentPageId, operations, validationError } = useG7BunContext();

    return ReactModule.createElement(
      'div',
      {},
      ReactModule.createElement(
        'pre',
        { 'data-testid': 'frame-state' },
        JSON.stringify({ currentPageId, operations, validationError })
      ),
      children,
      footerSlot,
      ReactModule.createElement(
        'button',
        {
          'data-testid': 'frame-next-button',
          onClick: async () => {
            await onNext({
              defaultSubmit: async () => {
                const mark = submission.buildMark();
                defaultSubmitMarks.push(mark);
                return true;
              },
              submit: submitSpy,
            });
          },
        },
        '下一步'
      )
    );
  };

  return { AssessmentPageFrame };
});

const RUNTIME_FLOW_CONTEXT = {
  flowId: 'flow-bun-fix',
  submoduleId: 'g7-experiment',
  stepIndex: 0,
};

const USER_CONTEXT = {
  user: { studentName: '测试学生', examNo: 'E001', batchCode: 'B001' },
  session: { pageNum: '1', moduleUrl: '/flow/test', isAuthenticated: true },
  helpers: { logOperation: vi.fn(), collectAnswer: vi.fn(), navigateToPage: vi.fn() },
};

type FrameState = {
  currentPageId: string;
  validationError: string;
  operations: Array<{ eventType: string; targetElement?: string; value: Record<string, unknown> }>;
};

const readFrameState = (): FrameState =>
  JSON.parse(
    screen.getByTestId('frame-state').textContent ||
      '{"currentPageId":"","validationError":"","operations":[]}'
  );

describe('C7R1 注意事项满足条件后可推进（真实 Frame 旅程）', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('10s 倒计时+勾选+下一步 → 1 次提交 + 双答案（ack/reading_duration）+ 导航', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(
      createElement(G7BunExperiment, {
        initialPageId: 'Page_01_Precautions',
        userContext: USER_CONTEXT,
        flowContext: RUNTIME_FLOW_CONTEXT,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_01_Precautions');
      },
      { timeout: 5000 }
    );

    // 未倒计时完成：勾选 disabled → 下一步 blocked（不提交）
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(readFrameState().validationError).toBeTruthy();
      },
      { timeout: 5000 }
    );
    expect(submitSpy).not.toHaveBeenCalled();

    // 分段推进 10s 倒计时（fake timers 下 passive effect 每段一次机会）
    for (let step = 0; step < 12; step += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1100);
      });
    }
    const checkbox = screen.getByTestId('notice-acknowledge-checkbox') as HTMLInputElement;
    expect(checkbox.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(checkbox);
    });

    defaultSubmitMarks.length = 0;
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(defaultSubmitMarks).toHaveLength(1);
      },
      { timeout: 5000 }
    );
    const mark = defaultSubmitMarks[0];
    // 双答案走映射（E1 修复+C7R1 接线后推进可达）。P 页码前缀由
    // frame 提交管线在 submitImpl 前统一添加（模块内 buildMark 无前缀）
    expect(mark.answerList).toEqual([
      { code: 1, targetElement: '确认：已阅读并同意注意事项？', value: 'A. 已阅读并同意' },
      { code: 2, targetElement: '阅读注意事项所用时长（秒）', value: '10' },
    ]);
    // 导航离开注意事项页
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_02_Introduction');
      },
      { timeout: 5000 }
    );
    vi.useRealTimers();
  });
});

describe('C7R2 题干/理由 label 唯一源=声明（双向）', () => {
  it('Page03 题干段落文本=声明 questionText（页面无副本）', () => {
    render(
      <G7BunProvider initialPageId="Page_03_Dialogue_Question" initialFlowContext={{ flowId: 'f', submoduleId: 'g7-experiment', stepIndex: 0 }}>
        <Page03DialogueQuestion />
      </G7BunProvider>
    );
    const paragraph = screen.getByTestId('question-text-from-declaration');
    const declarationQuestion = getDeclarationPageByStandardPageId('page_02_question_generation')
      ?.instances.find(inst => inst.instanceId === 'inst_input_question_1')?.questionText;
    expect(paragraph.textContent).toBe(declarationQuestion);
  });

  it('Page13 理由 label=声明 questionText（页面无副本）', () => {
    render(
      <G7BunProvider initialPageId="Page_18_Solution_Selection" initialFlowContext={{ flowId: 'f', submoduleId: 'g7-experiment', stepIndex: 0 }}>
        <Page13SolutionSelection />
      </G7BunProvider>
    );
    const label = screen.getByTestId('reason-label-from-declaration');
    const declarationQuestion = getDeclarationPageByStandardPageId('page_12_solution_selection')
      ?.instances.find(inst => inst.instanceId === 'inst_reason_text')?.questionText;
    expect(label.textContent).toBe(declarationQuestion);
  });

  it('页面源码不含题干/理由副本特征字面量', () => {
    const page03 = fs.readFileSync(
      path.join(process.cwd(), 'src/submodules/g7-experiment/pages/Page03DialogueQuestion.tsx'),
      'utf8'
    );
    expect(page03).not.toContain("'根据左侧对话，请写出接下来小明要探究的科学问题？'");
    const page13 = fs.readFileSync(
      path.join(process.cwd(), 'src/submodules/g7-experiment/pages/Page13SolutionSelection.tsx'),
      'utf8'
    );
    expect(page13).not.toContain('请说明理由:');
    expect(page13).not.toContain('推荐理由');
  });
});

describe('C7R3 恢复键 14 → 末尾内容页（旧实际行为）', () => {
  it("getInitialPage('14')=Page_18_Solution_Selection 且为末尾内容页", () => {
    expect(getInitialPage('14')).toBe('Page_18_Solution_Selection');
    expect(getSubPageNumByPageId('Page_18_Solution_Selection')).toBe(13);
  });

  it('动态对照：initialPageId=Page_18 实际渲染方案选择页（非注意事项）', async () => {
    render(
      createElement(G7BunExperiment, {
        initialPageId: getInitialPage('14'),
        userContext: USER_CONTEXT,
        flowContext: RUNTIME_FLOW_CONTEXT,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_18_Solution_Selection');
      },
      { timeout: 5000 }
    );
    expect(screen.getByText('选择发酵方案')).toBeInTheDocument();
    expect(screen.queryByTestId('notice-acknowledge-checkbox')).not.toBeInTheDocument();
  });
});

describe('C7R4 无 Flow 提交页码与事件前缀同源一致（旧行为 1.xx）', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.clearAllMocks());

  it('无 flowContext：Page_02 提交页码=1.02（非 2.02），mark 内前缀一致', async () => {
    render(
      createElement(G7BunExperiment, {
        initialPageId: 'Page_15_Simulation_Question_1',
        userContext: USER_CONTEXT,
        flowContext: null,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_15_Simulation_Question_1');
      },
      { timeout: 5000 }
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /25°C/ }));
    });
    submitSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(submitSpy).toHaveBeenCalledTimes(1);
      },
      { timeout: 5000 }
    );
    const mark = submitSpy.mock.calls[0][0]?.markOverride as MarkObject;
    expect(mark.pageNumber).toBe('1.10');
    // 同一 mark 内 START_PAGE 与 SUBMIT_ATTEMPT 的 target 前缀一致（均 P1.10_）
    const startPage = mark.operationList.find(op => op.eventType === 'START_PAGE');
    const submitAttempt = mark.operationList.find(op => op.eventType === 'SUBMIT_ATTEMPT');
    expect(String(startPage?.targetElement)).toMatch(/^P1\.10_page$/);
    expect(String(submitAttempt?.targetElement)).toMatch(/^P1\.10_next_button$/);
  });

  it('有 flowContext(stepIndex=0)：页码同为 1.xx（Flow 场景不变）', async () => {
    render(
      createElement(G7BunExperiment, {
        initialPageId: 'Page_15_Simulation_Question_1',
        userContext: USER_CONTEXT,
        flowContext: RUNTIME_FLOW_CONTEXT,
      })
    );
    await waitFor(
      () => {
        expect(readFrameState().currentPageId).toBe('Page_15_Simulation_Question_1');
      },
      { timeout: 5000 }
    );
    await act(async () => {
      fireEvent.click(screen.getByRole('radio', { name: /25°C/ }));
    });
    submitSpy.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByTestId('frame-next-button'));
    });
    await waitFor(
      () => {
        expect(submitSpy).toHaveBeenCalledTimes(1);
      },
      { timeout: 5000 }
    );
    const mark = submitSpy.mock.calls[0][0]?.markOverride as MarkObject;
    expect(mark.pageNumber).toBe('1.10');
  });
});

describe('C7R6 方案设计素材图与分节渲染', () => {
  it('只展示一张发酵后面团图，保留三个想法，分节符不外显', () => {
    render(
      <G7BunProvider initialPageId="Page_11_Solution_Design_Measurement_Ideas" initialFlowContext={{ flowId: 'f', submoduleId: 'g7-experiment', stepIndex: 0 }}>
        <Page06DesignIdeas />
      </G7BunProvider>
    );
    expect(screen.queryByTestId('design-material-before')).not.toBeInTheDocument();
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getAllByRole('textbox')).toHaveLength(3);
    const after = screen.getByTestId('design-material-after') as HTMLImageElement;
    expect(after.getAttribute('src')).toContain('risen-dough.webp');
    // 分节符不外显（正文按 '|' 分节渲染）
    expect(document.body.textContent).not.toContain('|');
  });

  it('素材图进声明 materials（任务身份覆盖）', () => {
    const materials = getDeclarationPageByStandardPageId('page_05_plan_generation')
      ?.instances.find(inst => inst.fieldId === 'design_instruction_bun')?.content?.materials;
    expect(materials).toEqual(['assets/risen-dough.webp']);
  });
});

describe('C7R7 图表精确读数可达', () => {
  it('数据点 hover 读数（title+aria-label）：25°C 3h=105ml', () => {
    render(<BunLineChart />);
    const point = screen.getByTestId('chart-point-25-3');
    const title = point.querySelector('title');
    expect(title?.textContent).toBe('25°C 3h: 105 ml');
    expect(point.getAttribute('aria-label')).toBe('25°C 3h: 105 ml');
    expect(point.getAttribute('role')).toBe('img');
  });

  it('点温度后可聚焦该曲线上的八个读数，再点恢复四十个点', () => {
    render(<BunLineChart />);
    const series = screen.getByRole('button', { name: '25°C' });
    const chart = screen.getByTestId('bun-solution-chart');
    fireEvent.click(series);
    expect(series).toHaveAttribute('aria-pressed', 'true');
    expect(chart.querySelectorAll('[tabindex="0"]')).toHaveLength(8);
    fireEvent.focus(screen.getByTestId('chart-point-25-3'));
    expect(screen.getByText('25°C · 3 小时 · 105 mL')).toBeInTheDocument();
    fireEvent.click(series);
    expect(chart.querySelectorAll('[tabindex="0"]')).toHaveLength(40);
    expect(screen.queryByText('25°C · 3 小时 · 105 mL')).not.toBeInTheDocument();
  });

  it('纵轴含 105 关键刻度（70×1.5 最佳膨胀目标）', () => {
    render(<BunLineChart />);
    const svg = screen.getByTestId('bun-solution-chart');
    const labels = Array.from(svg.querySelectorAll('text')).map(node => node.textContent);
    expect(labels).toContain('105');
  });
});

describe('C7R8 膨胀动画起始态（首帧起始高度；浏览器级渐变见修复轮验证）', () => {
  it('重挂首渲染高度=上一运行高度（28%），rAF 后过渡到目标（42%）', async () => {
    const node = bunFermentationModel.renderResult({
      params: {},
      current: {
        expRunId: 'bun_fermentation_exp_run_2',
        runIndex: 2,
        params: {},
        result: {
          fermentation_time: 3,
          temperatures: [20, 25, 30, 35, 40],
          volumes: { '20': 75, '25': 105, '30': 98, '35': 95, '40': 70 },
        },
      },
      previous: {
        expRunId: 'bun_fermentation_exp_run_1',
        runIndex: 1,
        params: {},
        result: {
          fermentation_time: 1,
          temperatures: [20, 25, 30, 35, 40],
          volumes: { '20': 70, '25': 70, '30': 70, '35': 70, '40': 70 },
        },
      },
      runCount: 2,
    });
    expect(node).not.toBeNull();
    const { unmount } = render(<>{node}</>);
    // 首帧（rAF 未触发）：起始高度=70/250=28%（上一运行的 25°C 体积 70）
    const doughFirst = screen.getByTestId('bun-cylinder-dough-25');
    expect(doughFirst.style.height).toBe('28%');
    // rAF 触发后切目标高度=105/250=42%（CSS transition 从 28% 播放）
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 60));
    });
    expect(screen.getByTestId('bun-cylinder-dough-25').style.height).toBe('42%');
    unmount();
  });
});
