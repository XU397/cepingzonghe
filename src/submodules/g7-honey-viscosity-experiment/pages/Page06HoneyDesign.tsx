import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page06HoneyDesign.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  HoneyAssemblyProvider,
} from '../declarative/HoneyAssemblyPage';

/**
 * HCI-CP-06 迁移：三个想法（Q3a/b/c）文本位由声明组装渲染共享文本
 * 组件（DeclarativeTextInput ×3，多行 300 字上限=蜂蜜原规则，值域按
 * instanceId 隔离互不覆盖）；指令正文唯一源自声明
 * plan_generation_instruction。卡片头部（序号/标签/勾选图标）为
 * 蜂蜜原呈现。
 */
const IDEA_SLOTS = [
  { instanceId: 'inst_input_idea_1', label: '想法 1' },
  { instanceId: 'inst_input_idea_2', label: '想法 2' },
  { instanceId: 'inst_input_idea_3', label: '想法 3' },
];

const Page06HoneyDesign: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_design' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <HoneyAssemblyProvider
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
            <h1 className={styles.title}>蜂蜜变稀：方案设计</h1>
          </div>
        </header>

        <div className={styles.instructionCard}>
          <p className={styles.instructionText}>
            <DeclarationInstructionText
              standardPageId="page_05_plan_generation"
              fieldId="plan_generation_instruction"
              highlightTerms={['三个可能的想法', '比较两瓶蜂蜜黏度的方法']}
              highlightClassName={styles.readingEmphasis}
            />
          </p>
        </div>

        <div className={styles.content}>
          {IDEA_SLOTS.map((slot, index) => (
            <div key={slot.instanceId} className={styles.inputCard} data-index={index + 1}>
              <div className={styles.inputHeader}>
                <div className={styles.inputNumber}>{index + 1}</div>
                <span className={styles.inputLabel}>{slot.label}</span>
                <svg
                  className={styles.checkIcon}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#67d5b5"
                  strokeWidth="3"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div className={styles.textareaWrapper}>
                <DeclarativeSlot
                  standardPageId="page_05_plan_generation"
                  instanceId={slot.instanceId}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page06HoneyDesign;
