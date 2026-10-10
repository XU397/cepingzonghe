import React from 'react';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import type { PageId } from '../mapping';
import imgMethod1 from '@/assets/images/xjbs07.jpg';
import imgMethod2 from '@/assets/images/xjbs08.jpg';
import imgMethod3 from '@/assets/images/xjbs09.jpg';
import styles from '../styles/Page07BananaBrowningEvaluation.module.css';
import { useContentActivationTrace } from '../trace/useContentActivationTrace';
import { useTracePageStart } from '../trace/useTracePageStart';
import { BananaAssemblyProvider, DeclarativeSlot } from '../declarative/BananaAssemblyPage';

/**
 * HCI-CP-05 迁移：三种方法的优缺点（Q4a-Q4f）由声明组装渲染共享文本
 * 组件（DeclarativeTextInput × 6，fieldId=method_N_advantage/
 * disadvantage——矩阵评估六字段独立状态）；方法材料的呈现与内容激活
 * （CONTENT_ACTIVATE）保留 banana 专有采集。
 */

interface MethodConfig {
  id: string;
  name: string;
  description: string;
  imageSrc: string;
  advantageInstanceId: string;
  disadvantageInstanceId: string;
  traceContentId: string;
}

const METHODS: MethodConfig[] = [
  {
    id: 'method_image',
    name: '图像法',
    description:
      '取一根变黑的香蕉，用手机从多个角度拍摄，然后使用相关软件计算照片中黑色像素所占的比例。',
    imageSrc: imgMethod1,
    advantageInstanceId: 'inst_method_1_advantage',
    disadvantageInstanceId: 'inst_method_1_disadvantage',
    traceContentId: 'method_material_1',
  },
  {
    id: 'method_grid',
    name: '网格法',
    description:
      '取一根变黑的香蕉，将表皮展开，用透明网格板覆盖在表面，统计变黑的网格数占总网格数的比例。',
    imageSrc: imgMethod2,
    advantageInstanceId: 'inst_method_2_advantage',
    disadvantageInstanceId: 'inst_method_2_disadvantage',
    traceContentId: 'method_material_2',
  },
  {
    id: 'method_weigh',
    name: '称重法',
    description:
      '取一根变黑的香蕉，用电子秤称出整根香蕉皮的重量，然后沿变黑与未变黑的交界处切割，将黑色部分单独再称重，计算黑色部分重量与总皮重的比例。',
    imageSrc: imgMethod3,
    advantageInstanceId: 'inst_method_3_advantage',
    disadvantageInstanceId: 'inst_method_3_disadvantage',
    traceContentId: 'method_material_3',
  },
];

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
          小明提出了以下三种评估香蕉黑变比例的方法。请分析三种方法的优缺点，并写在相应的方框内。
        </p>

        <section className={styles.cardsContainer}>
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
                <div className={styles.cardHeader}>
                  <div className={styles.cardNumber}>{index + 1}</div>
                  <span className={styles.cardName}>{method.name}</span>
                </div>
                <p className={styles.cardDescription}>{method.description}</p>
                <div className={styles.imagePlaceholder}>
                  <img src={method.imageSrc} alt={method.name} />
                </div>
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
