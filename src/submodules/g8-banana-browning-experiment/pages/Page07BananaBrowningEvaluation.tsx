import React from 'react';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import type { PageId } from '../mapping';
import imgMethod1 from '@/assets/images/xjbs07.jpg';
import imgMethod2 from '@/assets/images/xjbs08.jpg';
import imgMethod3 from '@/assets/images/xjbs09.jpg';
import styles from '../styles/Page07BananaBrowningEvaluation.module.css';
import { useContentActivationTrace } from '../trace/useContentActivationTrace';
import { useTracePageStart } from '../trace/useTracePageStart';
import { BananaAssemblyProvider, DeclarativeSlot, useBananaDeclarationInstance } from '../declarative/BananaAssemblyPage';
import { DeclarationInstructionText } from '../declarative/BananaAssemblyPage';

/**
 * HCI-CP-05 迁移：三种方法的优缺点（Q4a-Q4f）由声明组装渲染共享文本
 * 组件（DeclarativeTextInput × 6，fieldId=method_N_advantage/
 * disadvantage——矩阵评估六字段独立状态）；方法材料的呈现与内容激活
 * （CONTENT_ACTIVATE）保留 banana 专有采集。
 */

/**
 * C2R1-F3：方法名与描述文本唯一源自任务声明（method_material_N
 * content.title/body）；本表只保留运行时素材映射（图片/字段实例/
 * 内容激活身份），不得在此维护第二份正文副本。
 */
interface MethodAssetConfig {
  id: string;
  imageSrc: string;
  advantageInstanceId: string;
  disadvantageInstanceId: string;
  traceContentId: string;
}

const METHODS: MethodAssetConfig[] = [
  {
    id: 'method_image',
    imageSrc: imgMethod1,
    advantageInstanceId: 'inst_method_1_advantage',
    disadvantageInstanceId: 'inst_method_1_disadvantage',
    traceContentId: 'method_material_1',
  },
  {
    id: 'method_grid',
    imageSrc: imgMethod2,
    advantageInstanceId: 'inst_method_2_advantage',
    disadvantageInstanceId: 'inst_method_2_disadvantage',
    traceContentId: 'method_material_2',
  },
  {
    id: 'method_weigh',
    imageSrc: imgMethod3,
    advantageInstanceId: 'inst_method_3_advantage',
    disadvantageInstanceId: 'inst_method_3_disadvantage',
    traceContentId: 'method_material_3',
  },
];

const MethodMaterial: React.FC<{
  traceContentId: string;
  imageSrc: string;
  index: number;
}> = ({ traceContentId, imageSrc, index }) => {
  const materialInstance = useBananaDeclarationInstance('page_06_method_evaluation', `inst_${traceContentId}`);
  const title = materialInstance?.content?.title || '';
  const description = materialInstance?.content?.body || '';
  return (
    <>
      <div className={styles.cardHeader}>
        <div className={styles.cardNumber}>{index + 1}</div>
        <span className={styles.cardName}>{title}</span>
      </div>
      <p className={styles.cardDescription}>{description}</p>
      <div className={styles.imagePlaceholder}>
        <img src={imageSrc} alt={title} />
      </div>
    </>
  );
};

const Page07BananaBrowningEvaluation: React.FC = () => {
  const {
    collectAnswer,
    answers,
    getPagePrefix,
  } = useG8BananaBrowningContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'banana_browning_evaluation' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });
  const getContentActivationHandlers = useContentActivationTrace(traceLogger);

  return (
    <BananaAssemblyProvider
      standardPageId="page_06_method_evaluation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <header className={styles.header}>
          <div className={styles.badge}>6</div>
          <h1 className={styles.title}>香蕉变黑：方案评估</h1>
        </header>

        <p className={styles.description}>
          <DeclarationInstructionText
            standardPageId="page_06_method_evaluation"
            fieldId="method_evaluation_instruction"
            highlightTerms={['优缺点', '相应的方框']}
            highlightClassName={styles.readingEmphasis}
          />
        </p>

        <section className={styles.cardsContainer} aria-label="三种方法的材料与优缺点作答区">
          {METHODS.map((method, index) => (
            <article key={method.id} className={styles.card}>
              <div
                className={styles.methodMaterial}
                data-content-id={method.traceContentId}
                {...getContentActivationHandlers(method.traceContentId, {
                  sourceUiId: method.id,
                  metadata: {
                    phase: 'method_review',
                    content_type: 'method_material',
                    method_index: index + 1,
                    method_id: method.id,
                    method_name: method.name,
                  },
                })}
              >
                <MethodMaterial
                  traceContentId={method.traceContentId}
                  imageSrc={method.imageSrc}
                  index={index}
                />
              </div>
              <DeclarativeSlot
                standardPageId="page_06_method_evaluation"
                instanceId={method.advantageInstanceId}
              />
              <DeclarativeSlot
                standardPageId="page_06_method_evaluation"
                instanceId={method.disadvantageInstanceId}
              />
            </article>
          ))}
        </section>
      </div>
    </BananaAssemblyProvider>
  );
};

export default Page07BananaBrowningEvaluation;
