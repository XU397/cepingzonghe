import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import { QUESTION_OPTIONS_MAP } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_11 (D2_SIMULATION_QUESTION). 4 options (15/17/19/21%). Three-question group end.
const QUESTION_CODE = 'Q7';
const ANSWER_KEY = 'Q7_变化速度较慢含水量';

const Page12HoneyAnalysis3: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_analysis_3' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const options = QUESTION_OPTIONS_MAP[QUESTION_CODE];
  const selected = (answers[ANSWER_KEY] as string) || '';

  const handleSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    collectAnswer({ targetElement: ANSWER_KEY, value: event.target.value });
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>11</div>
        <h1 className={styles.title}>实验分析（3/3）</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.contentText} style={{ fontWeight: 600 }}>
          含水量为多少时下落时间随温度升高缩短但变化速度较慢？
        </p>
        <div className={styles.optionRow}>
          {Object.entries(options).map(([code, text]) => (
            <label key={code} className={styles.optionLabel}>
              <input
                type="radio"
                name={ANSWER_KEY}
                value={code}
                checked={selected === code}
                onChange={handleSelect}
              />
              <span>{code}. {text}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Page12HoneyAnalysis3;
