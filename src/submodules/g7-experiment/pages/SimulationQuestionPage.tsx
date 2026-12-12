import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  BunAssemblyProvider,
} from '../declarative/BunAssemblyPage';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';

/**
 * HCI-CP-07 迁移：模拟实验问题页（D2 三连页，page_09/10/11）。
 * 左侧实验面板（可选观察）+ 右侧单选必答；提交时附带最后运行的
 * 发酵时长答案（模拟发酵时长选择_Q1/Q2/Q3，由 Provider 值域回写）。
 * 三页结构同构，仅声明页/实例/legacy 页 ID 不同。
 */
export interface SimulationQuestionPageProps {
  legacyPageId: PageId;
  standardPageId: 'page_09_experiment_question_1' | 'page_10_experiment_question_2' | 'page_11_experiment_question_3';
  questionInstanceId: string;
  experimentInstanceId: string;
}

const SimulationQuestionPage: React.FC<SimulationQuestionPageProps> = ({
  legacyPageId,
  standardPageId,
  questionInstanceId,
  experimentInstanceId,
}) => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: legacyPageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  return (
    <BunAssemblyProvider
      standardPageId={standardPageId}
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <h1 className={styles.pageTitle}>面团发酵实验</h1>

        <div className={layout.analysisColumns}>
          <div className={styles.leftPanel}>
            <div className={styles.simulationPanel}>
              <DeclarativeSlot
                standardPageId={standardPageId}
                instanceId={experimentInstanceId}
              />
            </div>
          </div>

          <div className={styles.rightPanel}>
            <div className={layout.analysisQuestion} data-question={questionInstanceId}>
              <DeclarativeSlot
                standardPageId={standardPageId}
                instanceId={questionInstanceId}
              />
            </div>
          </div>
        </div>
      </div>
    </BunAssemblyProvider>
  );
};

export default SimulationQuestionPage;
