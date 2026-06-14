import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import { QUESTION_OPTIONS_MAP } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_10 (D2_SIMULATION_QUESTION). 5 options (25/30/35/40/45℃).
const QUESTION_CODE = 'Q6';
const ANSWER_KEY = 'Q6_温度阈值';

const Page11HoneyAnalysis2: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_analysis_2' as PageId,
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
        <div className={styles.badge}>10</div>
        <h1 className={styles.title}>实验分析（2/3）</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.contentText} style={{ fontWeight: 600 }}>
          含水量15%时，温度至少达到多少度才能使下落时间小于5秒？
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

export default Page11HoneyAnalysis2;
