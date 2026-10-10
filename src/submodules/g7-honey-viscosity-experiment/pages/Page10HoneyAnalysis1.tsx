import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/AnalysisPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarativeSlot, HoneyAssemblyProvider } from '../declarative/HoneyAssemblyPage';

/**
 * HCI-CP-06 迁移（page_09 D2）：左侧实验位=共享实验流程（蜂蜜专属
 * 模型+落球锁），右侧问题位=共享单选组（DeclarativeSingleChoice，
 * fieldId=question_1）。题干经共享组件 legend 同源呈现（旧页面 strong
 * 高亮为呈现差异，同 banana 字母前缀先例）；答案/事件经适配层保持
 * answerList 语义等价（option_a → 'A'）。validatePage 只必答选择
 * （实验可选观察=蜂蜜任务自有规则，Component.tsx 既有逻辑零改动）。
 */
const Page10HoneyAnalysis1: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_analysis_1' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <HoneyAssemblyProvider
      standardPageId="page_09_experiment_question_1"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.badge}>9</div>
          <div className={styles.headerContent}>
            <div className={styles.pageTitle}>
              <h2>实验分析（1/3）</h2>
            </div>
          </div>
        </header>

        <div className={styles.contentLayout}>
          {/* 左侧：实验操作区（允许继续实验观察数据） */}
          <div className={styles.leftPanel}>
            <DeclarativeSlot
              standardPageId="page_09_experiment_question_1"
              instanceId="honey_viscosity"
            />
          </div>

          {/* 右侧：问题区 */}
          <div className={styles.rightPanel}>
            <div className={styles.questionCard}>
              <div className={styles.questionHeader}>
                <span className={styles.questionNumber}>问题 1</span>
              </div>
              <div className={styles.questionBody}>
                <DeclarativeSlot
                  standardPageId="page_09_experiment_question_1"
                  instanceId="question_1"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page10HoneyAnalysis1;
