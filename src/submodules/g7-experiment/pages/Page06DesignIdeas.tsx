import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  BunAssemblyProvider,
} from '../declarative/BunAssemblyPage';
import { getDeclarationPageByStandardPageId } from '../declaration';
import doughBeforeImage from '@/assets/images/05-1.png';
import doughAfterImage from '@/assets/images/05-2.png';
import styles from '../styles/SharedPage.module.css';

/**
 * HCI-CP-07 迁移：方案设计（page_05_plan_generation，B2）。三个测量
 * 想法由声明组装渲染共享文本组件（多行 300 字上限，至少 2 字=
 * 蒸馒头原 MIN_CHAR_COUNT 规则）；说明正文（两段）唯一源自声明
 * design_instruction_bun（'|' 分节）。
 */
const IDEA_INSTANCE_IDS = ['inst_input_idea_1', 'inst_input_idea_2', 'inst_input_idea_3'] as const;
const IDEA_LABELS = ['想法 1', '想法 2', '想法 3'] as const;

/** 指令正文按 '|' 分节渲染（分节符不外显；素材图沿用原 05-1/05-2） */
const DESIGN_INSTRUCTION_SECTIONS = (() => {
  const body = getDeclarationPageByStandardPageId('page_05_plan_generation')
    ?.instances.find(inst => inst.fieldId === 'design_instruction_bun')
    ?.content?.body || '';
  return body.split('|');
})();

/** 第二段高亮渲染（正文唯一源=声明分节；高亮词为呈现标记） */
const DESIGN_HIGHLIGHT_TERMS = ['测量面团发酵后体积', '三个'];
const escapeRegExp = (term: string) =>
  term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const renderDesignSectionHighlighted = (text: string) => {
  const pattern = new RegExp(`(${DESIGN_HIGHLIGHT_TERMS.map(escapeRegExp).join('|')})`);
  return text.split(pattern).map((part, index) =>
    DESIGN_HIGHLIGHT_TERMS.includes(part) ? (
      <span key={index} className={styles.highlight}>{part}</span>
    ) : (
      part
    )
  );
};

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
          <p style={{ margin: 0 }}>{DESIGN_INSTRUCTION_SECTIONS[0]}</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, margin: '12px 0' }}>
          <figure style={{ margin: 0, textAlign: 'center' }}>
            <img
              src={doughBeforeImage}
              alt="发酵前面团"
              style={{ height: 120, borderRadius: 8, border: '1px solid #e0e0e0' }}
              data-testid="design-material-before"
            />
            <figcaption style={{ fontSize: '0.85em', color: '#666' }}>发酵前</figcaption>
          </figure>
          <span style={{ fontSize: '1.6em', color: '#fb923c' }}>→</span>
          <figure style={{ margin: 0, textAlign: 'center' }}>
            <img
              src={doughAfterImage}
              alt="发酵后面团"
              style={{ height: 120, borderRadius: 8, border: '1px solid #e0e0e0' }}
              data-testid="design-material-after"
            />
            <figcaption style={{ fontSize: '0.85em', color: '#666' }}>发酵后</figcaption>
          </figure>
        </div>
        <div className={styles.instructionCard}>
          <p style={{ margin: 0 }}>{renderDesignSectionHighlighted(DESIGN_INSTRUCTION_SECTIONS[1] || '')}</p>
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
