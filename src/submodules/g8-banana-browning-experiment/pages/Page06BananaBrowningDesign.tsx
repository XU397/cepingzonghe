import React from 'react';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page06BananaBrowningDesign.module.css';
import { useContentActivationTrace } from '../trace/useContentActivationTrace';
import { useTracePageStart } from '../trace/useTracePageStart';
import { BananaAssemblyProvider, DeclarativeSlot, DeclarationInstructionText } from '../declarative/BananaAssemblyPage';

/**
 * HCI-CP-05 迁移：三个测量想法（Q3a/Q3b/Q3c）由声明组装渲染共享文本
 * 组件（DeclarativeTextInput × 3，fieldId=input_idea_1/2/3——同页三
 * 字段在共享值域按 instanceId 隔离，互不覆盖）；指令卡的内容激活
 * （CONTENT_ACTIVATE）保留 banana 专有采集。
 */

const Page06BananaBrowningDesign: React.FC = () => {
  const {
    collectAnswer,
    answers,
    getPagePrefix,
  } = useG8BananaBrowningContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'banana_browning_design' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });
  const getContentActivationHandlers = useContentActivationTrace(traceLogger);

  return (
    <BananaAssemblyProvider
      standardPageId="page_05_plan_generation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <header className={styles.header}>
          <div className={styles.badge}>5</div>
          <div className={styles.headerContent}>
            <h1 className={styles.title}>香蕉变黑：方案设计</h1>
          </div>
        </header>

        <div
          className={styles.instructionCard}
          data-content-id="plan_generation_instruction"
          {...getContentActivationHandlers('plan_generation_instruction', {
            sourceUiId: 'page05_instruction_card',
            metadata: {
              phase: 'before_idea_input',
              content_type: 'instruction_text',
            },
          })}
        >
          <p className={styles.instructionText}>
            <DeclarationInstructionText
              standardPageId="page_05_plan_generation"
              fieldId="plan_generation_instruction"
              highlightTerms={['黑变比例', '三个可能的想法']}
              highlightClassName={styles.readingEmphasis}
            />
          </p>
        </div>

        <div className={styles.content}>
          <div className={styles.inputCard}>
            <DeclarativeSlot
              standardPageId="page_05_plan_generation"
              instanceId="inst_input_idea_1"
            />
          </div>
          <div className={styles.inputCard}>
            <DeclarativeSlot
              standardPageId="page_05_plan_generation"
              instanceId="inst_input_idea_2"
            />
          </div>
          <div className={styles.inputCard}>
            <DeclarativeSlot
              standardPageId="page_05_plan_generation"
              instanceId="inst_input_idea_3"
            />
          </div>
        </div>
      </div>
    </BananaAssemblyProvider>
  );
};

export default Page06BananaBrowningDesign;
