import React from 'react';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page12SimulationQuestion3.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { BananaAssemblyProvider, DeclarativeSlot, DeclarationInstructionText } from '../declarative/BananaAssemblyPage';

/**
 * HCI-CP-05 迁移：交互位由声明组装渲染——
 * 实验位 = 共享实验流程（DeclarativeExperimentPanel + banana 专属模型），
 * 问题位 = 共享单选组（DeclarativeSingleChoice）。
 * 页面布局/题干/页码契约与迁移前一致；答案与事件经 banana 适配层
 * 保持 Stage1 回归基线语义。
 */
const Page12SimulationQuestion3: React.FC = () => {
  const { collectAnswer, answers, getPagePrefix } = useG8BananaBrowningContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'simulation_question_3' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: { selected_option: null },
    },
  });

  return (
    <BananaAssemblyProvider
      standardPageId="page_11_experiment_question_3"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.badge}>11</div>
          <div className={styles.headerContent}>
            <h1 className={styles.pageTitle}>香蕉变黑：模拟实验</h1>
          </div>
        </header>

        <div className={styles.contentLayout}>
          <div className={styles.simulationPanel}>
            <DeclarativeSlot
              standardPageId="page_11_experiment_question_3"
              instanceId="banana_browning"
            />
          </div>

          <div className={styles.questionPanel}>
            <p className={styles.instruction}>
              <DeclarationInstructionText standardPageId="page_11_experiment_question_3" fieldId="question_3_instruction" />
            </p>
            <div className={styles.questionBlock}>
              <DeclarativeSlot
                standardPageId="page_11_experiment_question_3"
                instanceId="question_3"
              />
            </div>
          </div>
        </div>
      </div>
    </BananaAssemblyProvider>
  );
};

export default Page12SimulationQuestion3;
