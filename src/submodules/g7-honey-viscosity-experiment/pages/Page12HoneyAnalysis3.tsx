import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/AnalysisPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarativeSlot, HoneyAssemblyProvider } from '../declarative/HoneyAssemblyPage';

/**
 * HCI-CP-06 迁移（page_11_experiment_question_3 D2）：左侧实验位=共享实验流程（蜂蜜
 * 专属模型+落球锁），右侧问题位=共享单选组（fieldId=question_3）。
 * 答案/事件经适配层保持 answerList 语义等价；validatePage 只必答选择
 * （实验可选观察=蜂蜜任务自有规则）。
 */
const Page: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_analysis_3' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <HoneyAssemblyProvider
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
            <div className={styles.pageTitle}>
              <h2>实验分析（3/3）</h2>
            </div>
          </div>
        </header>

        <div className={styles.contentLayout}>
          <div className={styles.leftPanel}>
            <DeclarativeSlot standardPageId="page_11_experiment_question_3" instanceId="honey_viscosity" />
          </div>

          <div className={styles.rightPanel}>
            <div className={styles.questionCard}>
              <div className={styles.questionHeader}>
                <span className={styles.questionNumber}>问题 3</span>
              </div>
              <div className={styles.questionBody}>
                <DeclarativeSlot standardPageId="page_11_experiment_question_3" instanceId="question_3" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page;
