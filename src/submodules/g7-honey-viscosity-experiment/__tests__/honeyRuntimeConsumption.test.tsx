import '@testing-library/jest-dom';
import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { G7HoneyViscosityProvider } from '../context/G7HoneyViscosityContext';
import Page01Notice from '../pages/Page01Notice';
import Page02HoneyIntro from '../pages/Page02HoneyIntro';
import Page03HoneyQuestion from '../pages/Page03HoneyQuestion';
import Page04HoneyFactorSelection from '../pages/Page04HoneyFactorSelection';
import Page05HoneyHypothesis from '../pages/Page05HoneyHypothesis';
import Page06HoneyDesign from '../pages/Page06HoneyDesign';
import Page07HoneyEvaluation from '../pages/Page07HoneyEvaluation';
import Page08HoneyExperimentIntro from '../pages/Page08HoneyExperimentIntro';
import Page09HoneySimulationExplore from '../pages/Page09HoneySimulationExplore';
import Page10HoneyAnalysis1 from '../pages/Page10HoneyAnalysis1';
import Page11HoneyAnalysis2 from '../pages/Page11HoneyAnalysis2';
import Page12HoneyAnalysis3 from '../pages/Page12HoneyAnalysis3';
import Page13HoneySolution from '../pages/Page13HoneySolution';
import Page14HoneyTaskCompletion from '../pages/Page14HoneyTaskCompletion';
import { getDeclarationPageByStandardPageId, G7_HONEY_TASK_DECLARATION } from '../declaration';

/**
 * HCI-CP-06 运行时消费口径（C2R1-F9 纪律：登记 ≠ 消费）。
 *
 * 声明登记（catalog instanceCount）与运行时实际渲染位（data-declarative-
 * instance）分列；逐页断言共享组件真实挂载，未换装页（02/05/08/14）为
 * 素材身份登记、专有部件渲染（0 个共享交互位）。
 */
const PAGE_BY_LEGACY_ID: Record<string, React.ReactNode> = {
  intro_notice: <Page01Notice />,
  honey_intro: <Page02HoneyIntro />,
  honey_question: <Page03HoneyQuestion />,
  honey_factor_selection: <Page04HoneyFactorSelection />,
  honey_hypothesis: <Page05HoneyHypothesis />,
  honey_design: <Page06HoneyDesign />,
  honey_evaluation: <Page07HoneyEvaluation />,
  honey_experiment_intro: <Page08HoneyExperimentIntro />,
  honey_simulation_explore: <Page09HoneySimulationExplore />,
  honey_analysis_1: <Page10HoneyAnalysis1 />,
  honey_analysis_2: <Page11HoneyAnalysis2 />,
  honey_analysis_3: <Page12HoneyAnalysis3 />,
  honey_solution: <Page13HoneySolution />,
  honey_task_finish: <Page14HoneyTaskCompletion />,
};

const LEGACY_ID_BY_PAGE_ID: Record<string, string> = {
  intro_notice: 'intro_notice',
  page_01_intro: 'honey_intro',
  page_02_question_generation: 'honey_question',
  page_03_factor_selection: 'honey_factor_selection',
  page_04_transition: 'honey_hypothesis',
  page_05_plan_generation: 'honey_design',
  page_06_method_evaluation: 'honey_evaluation',
  page_07_experiment_intro: 'honey_experiment_intro',
  page_08_simulation_explore: 'honey_simulation_explore',
  page_09_experiment_question_1: 'honey_analysis_1',
  page_10_experiment_question_2: 'honey_analysis_2',
  page_11_experiment_question_3: 'honey_analysis_3',
  page_12_solution_selection: 'honey_solution',
  page_13_task_finish: 'honey_task_finish',
};

/** 每页运行时实际挂载的共享组件实例 id（experiment/text/choice；content 经声明正文渲染器消费不入此口径） */
const EXPECTED_RENDERED_INSTANCE_IDS: Record<string, string[]> = {
  intro_notice: [],
  page_01_intro: [],
  page_02_question_generation: ['inst_input_question_1'],
  page_03_factor_selection: ['inst_factor_selection'],
  page_04_transition: [],
  page_05_plan_generation: ['inst_input_idea_1', 'inst_input_idea_2', 'inst_input_idea_3'],
  page_06_method_evaluation: [
    'inst_method_1_advantage',
    'inst_method_1_disadvantage',
    'inst_method_2_advantage',
    'inst_method_2_disadvantage',
    'inst_method_3_advantage',
    'inst_method_3_disadvantage',
  ],
  page_07_experiment_intro: [],
  page_08_simulation_explore: ['honey_viscosity'],
  page_09_experiment_question_1: ['honey_viscosity', 'question_1'],
  page_10_experiment_question_2: ['honey_viscosity', 'question_2'],
  page_11_experiment_question_3: ['honey_viscosity', 'question_3'],
  page_12_solution_selection: ['inst_reason_text'],
  page_13_task_finish: [],
};

describe('蜂蜜运行时消费口径（登记 vs 实际渲染）', () => {
  it('逐页断言共享交互组件实际挂载（data-declarative-instance）', () => {
    Object.entries(PAGE_BY_LEGACY_ID).forEach(([legacyPageId, page]) => {
      const pageId = Object.keys(LEGACY_ID_BY_PAGE_ID).find(
        key => LEGACY_ID_BY_PAGE_ID[key] === legacyPageId
      )!;
      const expected = EXPECTED_RENDERED_INSTANCE_IDS[pageId] ?? [];
      const { unmount } = render(
        <G7HoneyViscosityProvider
          initialPageId={legacyPageId}
          initialFlowContext={{ flowId: 'flow_consumption', submoduleId: 'g7-honey-viscosity-experiment', stepIndex: 0 }}
        >
          {page}
        </G7HoneyViscosityProvider>
      );
      const rendered = Array.from(
        document.querySelectorAll('[data-declarative-instance]')
      ).map(el => el.getAttribute('data-declarative-instance'));
      expect(rendered.sort(), `${pageId} 渲染位`).toEqual([...expected].sort());
      unmount();
    });
  });

  it('登记口径：content 实例全部为素材/正文身份登记（页面正文经声明渲染器消费）', () => {
    const contentCount = G7_HONEY_TASK_DECLARATION.pages.reduce(
      (total, page) =>
        total +
        page.instances.filter(inst => inst.componentId === 'hci.content.block').length,
      0
    );
    // 4 注意事项 + 未换装 4 页各 1 + 对话/阅读指令/五资料/设计指令/评估指令/三方法材料/步骤/操作说明/图表/选择指令/表格/表格操作说明/理由说明
    expect(contentCount).toBe(27);

    const interactiveCount = G7_HONEY_TASK_DECLARATION.pages.reduce(
      (total, page) =>
        total +
        page.instances.filter(inst => inst.componentId !== 'hci.content.block').length,
      0
    );
    expect(interactiveCount).toBe(19);
  });

  it('声明页与 legacy 页渲染身份一一对应（14 页全覆盖）', () => {
    G7_HONEY_TASK_DECLARATION.pages.forEach(page => {
      expect(LEGACY_ID_BY_PAGE_ID[page.pageId], page.pageId).toBeDefined();
      expect(getDeclarationPageByStandardPageId(page.pageId)).toBeDefined();
    });
    expect(Object.keys(LEGACY_ID_BY_PAGE_ID)).toHaveLength(14);
  });
});
