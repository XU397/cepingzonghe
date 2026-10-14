import React from 'react';
import SimulationQuestionPage from './SimulationQuestionPage';

/** 蒸馒头模拟实验问题 1（page_09_experiment_question_1，D2） */
const Page10SimulationQ1: React.FC = () => (
  <SimulationQuestionPage
    legacyPageId={'Page_15_Simulation_Question_1' as const}
    standardPageId="page_09_experiment_question_1"
    questionInstanceId="question_1"
    experimentInstanceId="bun_fermentation_q1"
  />
);

export default Page10SimulationQ1;
