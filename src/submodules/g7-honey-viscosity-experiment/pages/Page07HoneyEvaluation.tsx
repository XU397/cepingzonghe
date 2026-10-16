import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page07HoneyEvaluation.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  HoneyAssemblyProvider,
} from '../declarative/HoneyAssemblyPage';

/**
 * HCI-CP-06 迁移：六个优缺点（Q4a-f）文本位由声明组装渲染共享文本
 * 组件（DeclarativeTextInput ×6，多行无字数上限=蜂蜜原规则，值域按
 * instanceId 隔离）；三方法名称与描述正文唯一源自声明
 * method_material_1/2/3（R3-1 纪律）。方法示意 SVG 为蜂蜜原呈现。
 */
const ObservationSVG = () => (
  <svg viewBox="0 0 320 150" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="15" y="25" width="130" height="105" rx="4" fill="#fff" stroke="#ddd" strokeWidth="1.5" />
    <rect x="175" y="25" width="130" height="105" rx="4" fill="#fff" stroke="#ddd" strokeWidth="1.5" />
    <g className={styles.honeyDrop} style={{ transformOrigin: '80px 78px' }}>
      <ellipse cx="80" cy="80" rx="28" ry="26" fill="#e8a020" />
      <ellipse cx="80" cy="75" rx="22" ry="18" fill="#f5a623" />
      <ellipse cx="72" cy="68" rx="8" ry="5" fill="#ffd93d" opacity="0.6" />
      <ellipse cx="85" cy="72" rx="4" ry="3" fill="#ffd93d" opacity="0.4" />
    </g>
    <g transform="translate(240, 78)">
      <ellipse cx="0" cy="18" rx="55" ry="16" fill="#e8a020" opacity="0.5" />
      <ellipse cx="0" cy="14" rx="48" ry="13" fill="#f5a623" />
      <ellipse cx="0" cy="10" rx="38" ry="9" fill="#f7b742" />
      <ellipse cx="-18" cy="8" rx="10" ry="5" fill="#ffd93d" opacity="0.5" />
      <ellipse cx="12" cy="6" rx="6" ry="3" fill="#ffd93d" opacity="0.4" />
    </g>
  </svg>
);

const BallFallSVG = () => (
  <svg viewBox="0 0 320 150" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(50, 8)">
      <path d="M5 20 L5 115 Q5 128 18 128 L52 128 Q65 128 65 115 L65 20 Z" fill="#e8f4fc" stroke="#7ab8dc" strokeWidth="2" />
      <rect x="8" y="45" width="54" height="80" fill="#e8a020" opacity="0.75" />
      <line x1="62" y1="35" x2="70" y2="35" stroke="#666" strokeWidth="1" />
      <line x1="62" y1="55" x2="67" y2="55" stroke="#666" strokeWidth="0.7" />
      <line x1="62" y1="75" x2="67" y2="75" stroke="#666" strokeWidth="0.7" />
      <line x1="62" y1="95" x2="67" y2="95" stroke="#666" strokeWidth="0.7" />
      <g className={styles.ballFallLeft}>
        <circle cx="35" cy="30" r="7" fill="#4a4a4a" />
        <circle cx="33" cy="28" r="2.5" fill="#6a6a6a" />
      </g>
    </g>
    <g transform="translate(185, 8)">
      <path d="M5 20 L5 115 Q5 128 18 128 L52 128 Q65 128 65 115 L65 20 Z" fill="#e8f4fc" stroke="#7ab8dc" strokeWidth="2" />
      <rect x="8" y="45" width="54" height="80" fill="#f5c86a" opacity="0.65" />
      <line x1="62" y1="35" x2="70" y2="35" stroke="#666" strokeWidth="1" />
      <line x1="62" y1="55" x2="67" y2="55" stroke="#666" strokeWidth="0.7" />
      <line x1="62" y1="75" x2="67" y2="75" stroke="#666" strokeWidth="0.7" />
      <line x1="62" y1="95" x2="67" y2="95" stroke="#666" strokeWidth="0.7" />
      <g className={styles.ballFallRight}>
        <circle cx="35" cy="30" r="7" fill="#4a4a4a" />
        <circle cx="33" cy="28" r="2.5" fill="#6a6a6a" />
      </g>
    </g>
  </svg>
);

const FlowRateSVG = () => (
  <svg viewBox="0 0 320 150" fill="none" xmlns="http://www.w3.org/2000/svg">
    <g transform="translate(35, 10)">
      <path d="M0 0 L0 100 Q0 125 25 125 Q50 125 50 100 L50 0 L0 0 Z" fill="#f0f7fc" stroke="#7ab8dc" strokeWidth="2" />
      <ellipse cx="15" cy="20" rx="8" ry="6" fill="#e8a020" />
      <path d="M15 26 Q12 45 18 65 Q22 80 15 95" stroke="#e8a020" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.5" />
      <g className={styles.honeyFlowLeft}>
        <ellipse cx="15" cy="30" rx="6" ry="5" fill="#f5a623" />
      </g>
    </g>
    <g transform="translate(195, 10)">
      <path d="M0 0 L0 100 Q0 125 25 125 Q50 125 50 100 L50 0 L0 0 Z" fill="#f0f7fc" stroke="#7ab8dc" strokeWidth="2" />
      <ellipse cx="15" cy="20" rx="8" ry="6" fill="#f5c86a" />
      <path d="M15 26 Q10 50 20 75 Q25 95 18 115" stroke="#f5c86a" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.5" />
      <g className={styles.honeyFlowRight}>
        <ellipse cx="15" cy="30" rx="6" ry="5" fill="#f7c85a" />
      </g>
    </g>
    <line x1="30" y1="140" x2="290" y2="140" stroke="#999" strokeWidth="1" strokeDasharray="4 3" />
  </svg>
);

type Method = {
  id: string;
  name: string;
  materialFieldId: string;
  advantageSlotId: string;
  disadvantageSlotId: string;
  SVGComponent: React.FC;
};

const METHODS: Method[] = [
  {
    id: 'observation',
    name: '方法一：观察法',
    materialFieldId: 'method_material_1',
    advantageSlotId: 'inst_method_1_advantage',
    disadvantageSlotId: 'inst_method_1_disadvantage',
    SVGComponent: ObservationSVG,
  },
  {
    id: 'ballFall',
    name: '方法二：落球法',
    materialFieldId: 'method_material_2',
    advantageSlotId: 'inst_method_2_advantage',
    disadvantageSlotId: 'inst_method_2_disadvantage',
    SVGComponent: BallFallSVG,
  },
  {
    id: 'flowRate',
    name: '方法三：流速法',
    materialFieldId: 'method_material_3',
    advantageSlotId: 'inst_method_3_advantage',
    disadvantageSlotId: 'inst_method_3_disadvantage',
    SVGComponent: FlowRateSVG,
  },
];

const Page07HoneyEvaluation: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_evaluation' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <HoneyAssemblyProvider
      standardPageId="page_06_method_evaluation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <main className={styles.pageFrame}>
        <header className={styles.header}>
          <div className={styles.badge} aria-label="第6题">
            6
          </div>
          <div className={styles.headerContent}>
            <h1 className={styles.title}>蜂蜜变稀：方案评估</h1>
            <p className={styles.description}>
              <DeclarationInstructionText
                standardPageId="page_06_method_evaluation"
                fieldId="method_evaluation_instruction"
                highlightTerms={['优缺点', '相应的方框']}
                highlightClassName={styles.readingEmphasis}
              />
            </p>
          </div>
        </header>

        <section className={styles.cardsContainer} aria-label="方案卡片区域">
          {METHODS.map((method, index) => (
            <article key={method.id} className={styles.card}>
              <div className={styles.cardNumber}>
                <span className={styles.num}>{index + 1}</span>
                <span className={styles.methodName}>{method.name}</span>
              </div>
              <p className={styles.cardDescription}>
                <DeclarationInstructionText
                  standardPageId="page_06_method_evaluation"
                  fieldId={method.materialFieldId}
                />
              </p>
              <div className={styles.imagePlaceholder} role="img" aria-label={`${method.name}示意图`}>
                <method.SVGComponent />
              </div>
              <div className={styles.inputGroup}>
                <span className={`${styles.inputLabel} ${styles.pros}`}>优点：</span>
                <DeclarativeSlot
                  standardPageId="page_06_method_evaluation"
                  instanceId={method.advantageSlotId}
                />
              </div>
              <div className={styles.inputGroup}>
                <span className={`${styles.inputLabel} ${styles.cons}`}>缺点：</span>
                <DeclarativeSlot
                  standardPageId="page_06_method_evaluation"
                  instanceId={method.disadvantageSlotId}
                />
              </div>
            </article>
          ))}
        </section>
      </main>
    </HoneyAssemblyProvider>
  );
};

export default Page07HoneyEvaluation;
