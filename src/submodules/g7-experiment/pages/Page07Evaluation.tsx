import React from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  BunAssemblyProvider,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
import method1Image from '@/assets/images/06-1.jpg';
import method2Image from '@/assets/images/06-2.jpeg';
import method3Image from '@/assets/images/06-3.png';
import styles from '../styles/SharedPage.module.css';

/**
 * HCI-CP-07 迁移：方案评估（page_06_method_evaluation，B3）。三种测量
 * 方法卡（标记法/排水法/烧杯法的名称与说明）唯一源自声明（title +
 * body）；六个优缺点字段由声明组装渲染共享文本组件（多行，均必答
 * 非空——旧 filledFieldsCount === 6 规则）。
 */
const METHOD_CARDS = [
  { cardInstanceId: 'inst_method_card_1', fieldId: 'method_card_marking', image: method1Image, advId: 'inst_method_1_advantage', disId: 'inst_method_1_disadvantage' },
  { cardInstanceId: 'inst_method_card_2', fieldId: 'method_card_water_displacement', image: method2Image, advId: 'inst_method_2_advantage', disId: 'inst_method_2_disadvantage' },
  { cardInstanceId: 'inst_method_card_3', fieldId: 'method_card_beaker', image: method3Image, advId: 'inst_method_3_advantage', disId: 'inst_method_3_disadvantage' },
] as const;

const MethodCard: React.FC<{
  cardInstanceId: string;
  fieldId: string;
  image: string;
  advId: string;
  disId: string;
}> = ({ cardInstanceId, fieldId, image, advId, disId }) => {
  const instance = useBunDeclarationInstance('page_06_method_evaluation', cardInstanceId);
  return (
    <article className={styles.methodCard}>
      <div className={styles.methodCardTitle}>{instance?.content?.title}</div>
      <p style={{ fontSize: '0.92em', color: '#555' }}>
        <DeclarationInstructionText
          standardPageId="page_06_method_evaluation"
          fieldId={fieldId}
        />
      </p>
      <img src={image} alt={instance?.content?.title || ''} style={{ width: '100%', borderRadius: 8, marginBottom: 10 }} />
      <div className={styles.fieldCard} style={{ marginBottom: 10 }}>
        <span className={styles.fieldLabel}>优点：</span>
        <DeclarativeSlot standardPageId="page_06_method_evaluation" instanceId={advId} />
      </div>
      <div className={styles.fieldCard}>
        <span className={styles.fieldLabel}>缺点：</span>
        <DeclarativeSlot standardPageId="page_06_method_evaluation" instanceId={disId} />
      </div>
    </article>
  );
};

const Page07Evaluation: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_12_Solution_Evaluation_Measurement_Critique' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  return (
    <BunAssemblyProvider
      standardPageId="page_06_method_evaluation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <h1 className={styles.pageTitle}>蒸馒头：方案评估</h1>

        <p className={styles.instructionCard}>
          <DeclarationInstructionText
            standardPageId="page_06_method_evaluation"
            fieldId="evaluation_instruction_bun"
          />
        </p>

        <div className={styles.cardList}>
          {METHOD_CARDS.map(card => (
            <MethodCard key={card.cardInstanceId} {...card} />
          ))}
        </div>
      </div>
    </BunAssemblyProvider>
  );
};

export default Page07Evaluation;
