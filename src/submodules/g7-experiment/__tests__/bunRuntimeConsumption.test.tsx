import '@testing-library/jest-dom';
import React from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { G7BunProvider } from '../context/G7BunContext';
import Page01Notice from '../pages/Page01Notice';
import Page02Intro from '../pages/Page02Intro';
import Page03DialogueQuestion from '../pages/Page03DialogueQuestion';
import Page04MaterialReading from '../pages/Page04MaterialReading';
import Page05HypothesisFocus from '../pages/Page05HypothesisFocus';
import Page06DesignIdeas from '../pages/Page06DesignIdeas';
import Page07Evaluation from '../pages/Page07Evaluation';
import Page08TransitionSimulation from '../pages/Page08TransitionSimulation';
import Page09SimulationExplore from '../pages/Page09SimulationExplore';
import Page10SimulationQ1 from '../pages/Page10SimulationQ1';
import Page11SimulationQ2 from '../pages/Page11SimulationQ2';
import Page12SimulationQ3 from '../pages/Page12SimulationQ3';
import Page13SolutionSelection from '../pages/Page13SolutionSelection';
import { G7_BUN_TASK_DECLARATION } from '../declaration';

/**
 * HCI-CP-07 运行时消费口径（C2R1-F9 纪律：登记 ≠ 消费）。
 *
 * 声明登记（catalog instanceCount）与运行时实际渲染位（data-declarative-
 * instance）分列；逐页断言共享交互组件真实挂载。蒸馒头全部迁移页的
 * 交互位（文本/选择/实验）均经共享组件渲染；说明性正文经声明正文
 * 渲染器/解析器消费（DeclarationInstructionText/对话 body 解析），
 * 不经共享 content 组件。
 */

const PAGE_BY_LEGACY_ID: Record<string, React.ReactNode> = {
  Page_01_Precautions: <Page01Notice />,
  Page_02_Introduction: <Page02Intro />,
  Page_03_Dialogue_Question: <Page03DialogueQuestion />,
  Page_04_Material_Reading_Factor_Selection: <Page04MaterialReading />,
  Page_10_Hypothesis_Focus: <Page05HypothesisFocus />,
  Page_11_Solution_Design_Measurement_Ideas: <Page06DesignIdeas />,
  Page_12_Solution_Evaluation_Measurement_Critique: <Page07Evaluation />,
  Page_13_Transition_To_Simulation: <Page08TransitionSimulation />,
  Page_14_Simulation_Intro_Exploration: <Page09SimulationExplore />,
  Page_15_Simulation_Question_1: <Page10SimulationQ1 />,
  Page_16_Simulation_Question_2: <Page11SimulationQ2 />,
  Page_17_Simulation_Question_3: <Page12SimulationQ3 />,
  Page_18_Solution_Selection: <Page13SolutionSelection />,
};

const LEGACY_ID_BY_PAGE_ID: Record<string, string> = {
  intro_notice: 'Page_01_Precautions',
  page_01_intro: 'Page_02_Introduction',
  page_02_question_generation: 'Page_03_Dialogue_Question',
  page_03_factor_selection: 'Page_04_Material_Reading_Factor_Selection',
  page_04_transition: 'Page_10_Hypothesis_Focus',
  page_05_plan_generation: 'Page_11_Solution_Design_Measurement_Ideas',
  page_06_method_evaluation: 'Page_12_Solution_Evaluation_Measurement_Critique',
  page_07_experiment_intro: 'Page_13_Transition_To_Simulation',
  page_08_simulation_explore: 'Page_14_Simulation_Intro_Exploration',
  page_09_experiment_question_1: 'Page_15_Simulation_Question_1',
  page_10_experiment_question_2: 'Page_16_Simulation_Question_2',
  page_11_experiment_question_3: 'Page_17_Simulation_Question_3',
  page_12_solution_selection: 'Page_18_Solution_Selection',
};

/** 每页运行时实际挂载的共享交互组件实例 id（experiment/text/choice） */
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
  page_08_simulation_explore: ['bun_fermentation'],
  page_09_experiment_question_1: ['bun_fermentation_q1', 'question_1'],
  page_10_experiment_question_2: ['bun_fermentation_q2', 'question_2'],
  page_11_experiment_question_3: ['bun_fermentation_q3', 'question_3'],
  page_12_solution_selection: ['inst_reason_text'],
};

describe('蒸馒头运行时消费口径（登记 vs 实际渲染）', () => {
  it('逐页断言共享交互组件实际挂载（data-declarative-instance）', () => {
    Object.entries(PAGE_BY_LEGACY_ID).forEach(([legacyPageId, page]) => {
      const pageId = Object.keys(LEGACY_ID_BY_PAGE_ID).find(
        key => LEGACY_ID_BY_PAGE_ID[key] === legacyPageId
      )!;
      const expected = EXPECTED_RENDERED_INSTANCE_IDS[pageId] ?? [];
      const { unmount } = render(
        <G7BunProvider
          initialPageId={legacyPageId}
          initialFlowContext={{ flowId: 'flow_bun_consumption', submoduleId: 'g7-experiment', stepIndex: 0 }}
        >
          {page}
        </G7BunProvider>
      );
      const rendered = Array.from(document.querySelectorAll('[data-declarative-instance]')).map(
        el => el.getAttribute('data-declarative-instance')
      );
      expect(rendered.sort(), `${pageId} 渲染位`).toEqual([...expected].sort());
      unmount();
    });
  });

  it('13 页全部有渲染位断言（拓扑完整，无遗漏页）', () => {
    expect(Object.keys(PAGE_BY_LEGACY_ID)).toHaveLength(13);
    expect(G7_BUN_TASK_DECLARATION.pages.map(page => page.pageId)).toEqual(
      Object.keys(LEGACY_ID_BY_PAGE_ID)
    );
  });
});
