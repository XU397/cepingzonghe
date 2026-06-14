import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

const Page08HoneyExperimentIntro: React.FC = () => {
  const { getPagePrefix } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_experiment_intro' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>7</div>
        <h1 className={styles.title}>开启探索之旅</h1>
      </div>
      <div className={styles.glassCard}>
        <div className={styles.dialogSection}>
          <div className={styles.speechBubble}>
            <p className={styles.bubbleText}>
              我想用<span className={styles.highlight}>落球法</span>测量蜂蜜的黏度，并探究
              温度和含水量对蜂蜜黏度的影响。
            </p>
          </div>
        </div>
        <p className={styles.guideText}>
          接下来，让我们一起加入小明的实验，开启科学探索之旅吧！
        </p>
      </div>
    </div>
  );
};

export default Page08HoneyExperimentIntro;
