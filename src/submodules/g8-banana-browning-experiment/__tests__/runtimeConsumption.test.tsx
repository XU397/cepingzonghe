import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
import Page11SimulationQuestion2 from '../pages/Page11SimulationQuestion2';
import Page12SimulationQuestion3 from '../pages/Page12SimulationQuestion3';
import Page13SolutionSelection from '../pages/Page13SolutionSelection';

/**
 * C2R1-F9：运行时实际消费证明（逐页渲染，审查者逐页实挂口径）。
 *
 * 声明登记数（catalog instanceCount）与运行消费是两个口径：本测试渲染
 * 每个迁移页，断言共享组件真实挂载（data-declarative-instance 渲染位）；
 * 声明登记的素材/正文身份（content×24 中的其余 23 个）由 banana 专有
 * 部件消费（页面布局直接渲染），不经过共享组件——报告消费口径表与此对齐。
 */

const PageHost: React.FC<{ initialPageId: string; children: React.ReactNode }> = ({
  initialPageId,
  children,
}) => (
  <G8BananaBrowningProvider
    initialPageId={initialPageId}
    initialFlowContext={{ flowId: 'flow_consume', submoduleId: 'g8-banana-browning-experiment', stepIndex: 0 }}
  >
    <PageRouterHarness initialPageId={initialPageId}>{children}</PageRouterHarness>
  </G8BananaBrowningProvider>
);

const PageRouterHarness: React.FC<{ initialPageId: string; children: React.ReactNode }> = ({
  children,
}) => {
  const { currentPageId } = useG8BananaBrowningContext();
  void currentPageId;
  return <>{children}</>;
};

const renderPage = (initialPageId: string, ui: React.ReactNode) =>
  render(<PageHost initialPageId={initialPageId}>{ui}</PageHost>);

const mountedInstanceIds = () =>
  Array.from(document.querySelectorAll('[data-declarative-instance]'))
    .map(element => element.getAttribute('data-declarative-instance'))
    .filter(Boolean) as string[];

describe('C2R1-F9 runtime consumption per page (real mounted declarative instances)', () => {
  const cases: Array<{
    page: string;
    ui: React.ReactNode;
    expectedInstances: string[];
  }> = [
    {
      page: 'intro_notice（content×1 实际渲染）',
      ui: <Page01Notice />,
      expectedInstances: ['inst_notice_content'],
    },
    {
      page: 'banana_mystery（text×1）',
      ui: <Page03BananaMystery />,
      expectedInstances: ['inst_input_question_1'],
    },
    {
      page: 'banana_browning_reading（multi×1）',
      ui: <Page04BananaBrowningReading />,
      expectedInstances: ['inst_factor_selection'],
    },
    {
      page: 'banana_browning_design（text×3）',
      ui: <Page06BananaBrowningDesign />,
      expectedInstances: ['inst_input_idea_1', 'inst_input_idea_2', 'inst_input_idea_3'],
    },
    {
      page: 'banana_browning_evaluation（text×6）',
      ui: <Page07BananaBrowningEvaluation />,
      expectedInstances: [
        'inst_method_1_advantage',
        'inst_method_1_disadvantage',
        'inst_method_2_advantage',
        'inst_method_2_disadvantage',
        'inst_method_3_advantage',
        'inst_method_3_disadvantage',
      ],
    },
    {
      page: 'banana_browning_simulation_main（experiment×1）',
      ui: <Page09BananaBrowningSimulationMain />,
      expectedInstances: ['banana_browning'],
    },
    {
      page: 'simulation_question_1（experiment×1 + single×1）',
      ui: <Page10SimulationQuestion1 />,
      expectedInstances: ['banana_browning', 'question_1'],
    },
    {
      page: 'simulation_question_2（experiment×1 + single×1）',
      ui: <Page11SimulationQuestion2 />,
      expectedInstances: ['banana_browning', 'question_2'],
    },
    {
      page: 'simulation_question_3（experiment×1 + single×1）',
      ui: <Page12SimulationQuestion3 />,
      expectedInstances: ['banana_browning', 'question_3'],
    },
    {
      page: 'solution_selection（text×1）',
      ui: <Page13SolutionSelection />,
      expectedInstances: ['inst_reason_text'],
    },
  ];

  it.each(cases)('$page：共享组件实际挂载', async ({ ui, expectedInstances }) => {
    const { unmount } = renderPage('banana_mystery', ui);
    // lazy 页面解析与挂载
    await Promise.resolve();
    // 等待渲染稳定（内容锚点出现）
    await waitForAnyContent();
    expect(mountedInstanceIds().sort()).toEqual([...expectedInstances].sort());
    unmount();
  });
});

// 简易等待：任意 data-declarative-instance 出现（轮询 DOM，jsdom 友容）
async function waitForAnyContent() {
  for (let i = 0; i < 50; i += 1) {
    if (document.querySelector('[data-declarative-instance]')) {
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 10));
  }
}
