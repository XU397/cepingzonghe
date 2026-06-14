import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_06 (B3_TEXT_MATRIX_EVALUATION). 3 methods × (advantage, disadvantage) = 6 fields.
// Theme: 观察法/落球法/流速法 (banana parity: 图像法/网格法/称重法). Structural slots
// (method_1/2/3, advantage/disadvantage) are identical to banana; theme words live in display only.
const METHODS: Array<{ slot: string; name: string; advantageKey: string; disadvantageKey: string }> = [
  { slot: 'method_1', name: '观察法', advantageKey: 'Q4a_观察法优点', disadvantageKey: 'Q4b_观察法缺点' },
  { slot: 'method_2', name: '落球法', advantageKey: 'Q4c_落球法优点', disadvantageKey: 'Q4d_落球法缺点' },
  { slot: 'method_3', name: '流速法', advantageKey: 'Q4e_流速法优点', disadvantageKey: 'Q4f_流速法缺点' },
];

const Page07HoneyEvaluation: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_evaluation' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const handleChange = (key: string, value: string) => {
    collectAnswer({ targetElement: key, value });
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>6</div>
        <h1 className={styles.title}>方案评估</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.guideText}>请分别写出每种方法的优点和缺点：</p>
        <div className={styles.methodGrid}>
          {METHODS.map(method => (
            <div key={method.slot} className={styles.methodCard}>
              <p className={styles.methodTitle}>{method.name}</p>
              <div className={styles.inputGroup} style={{ marginBottom: 8 }}>
                <label className={styles.inputLabel}>优点</label>
                <textarea
                  className={styles.textInput}
                  style={{ minHeight: 70 }}
                  value={(answers[method.advantageKey] as string) || ''}
                  onChange={event => handleChange(method.advantageKey, event.target.value)}
                  placeholder="优点"
                />
              </div>
              <div className={styles.inputGroup}>
                <label className={styles.inputLabel}>缺点</label>
                <textarea
                  className={styles.textInput}
                  style={{ minHeight: 70 }}
                  value={(answers[method.disadvantageKey] as string) || ''}
                  onChange={event => handleChange(method.disadvantageKey, event.target.value)}
                  placeholder="缺点"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Page07HoneyEvaluation;
