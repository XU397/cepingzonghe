import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  BunAssemblyProvider,
} from '../declarative/BunAssemblyPage';
import styles from '../styles/SharedPage.module.css';

/**
 * HCI-CP-07 迁移：方案设计（page_05_plan_generation，B2）。三个测量
 * 想法由声明组装渲染共享文本组件（多行 300 字上限，至少 2 字=
 * 蒸馒头原 MIN_CHAR_COUNT 规则）；说明正文（两段）唯一源自声明
 * design_instruction_bun（'|' 分节）。
 */
const IDEA_INSTANCE_IDS = ['inst_input_idea_1', 'inst_input_idea_2', 'inst_input_idea_3'] as const;
const IDEA_LABELS = ['想法 1', '想法 2', '想法 3'] as const;

const Page06DesignIdeas: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_11_Solution_Design_Measurement_Ideas' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  return (
    <BunAssemblyProvider
      standardPageId="page_05_plan_generation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <h1 className={styles.pageTitle}>蒸馒头：方案设计</h1>

        <div className={styles.instructionCard}>
          <DeclarationInstructionText
            standardPageId="page_05_plan_generation"
            fieldId="design_instruction_bun"
            highlightTerms={['测量面团发酵后体积', '三个']}
            highlightClassName={styles.highlight}
          />
          <p style={{ margin: '6px 0 0', fontSize: '0.9em', color: '#666' }}>
            （发酵前→发酵后体积对比图沿用原素材呈现）
          </p>
        </div>

        <div className={styles.textFieldsColumn}>
          {IDEA_INSTANCE_IDS.map((instanceId, index) => (
            <div key={instanceId} className={styles.fieldCard}>
              <span className={styles.fieldLabel}>{IDEA_LABELS[index]}</span>
              <DeclarativeSlot standardPageId="page_05_plan_generation" instanceId={instanceId} />
              <p className={styles.charCount}>
                {(answers[`测量想法_${index + 1}`] as string)?.length ?? 0}/300
              </p>
            </div>
          ))}
        </div>
      </div>
    </BunAssemblyProvider>
  );
};

export default Page06DesignIdeas;
