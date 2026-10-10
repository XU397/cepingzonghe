import React from 'react';
import SimulationQuestionPage from './SimulationQuestionPage';

/** 蒸馒头模拟实验问题 3（page_11_experiment_question_3，D2） */
const Page12SimulationQ3: React.FC = () => (
  <SimulationQuestionPage
    legacyPageId={'Page_17_Simulation_Question_3' as const}
    standardPageId="page_11_experiment_question_3"
    questionInstanceId="question_3"
    experimentInstanceId="bun_fermentation_q3"
  />
);

export default Page12SimulationQ3;
