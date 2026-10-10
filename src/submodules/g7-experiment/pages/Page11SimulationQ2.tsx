import React from 'react';
import SimulationQuestionPage from './SimulationQuestionPage';

/** 蒸馒头模拟实验问题 2（page_10_experiment_question_2，D2） */
const Page11SimulationQ2: React.FC = () => (
  <SimulationQuestionPage
    legacyPageId={'Page_16_Simulation_Question_2' as const}
    standardPageId="page_10_experiment_question_2"
    questionInstanceId="question_2"
    experimentInstanceId="bun_fermentation_q2"
  />
);

export default Page11SimulationQ2;
