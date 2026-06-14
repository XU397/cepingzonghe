import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// D7 (confirmed-decisions): legacy Page06_Hypothesis is a pure reading page with NO input
// controls. It is A1_FLOW V1 (theme content replacement), identical to banana page_04 transition.
const Page05HoneyHypothesis: React.FC = () => {
  const { getPagePrefix } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_hypothesis' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>4</div>
        <h1 className={styles.title}>假设陈述</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.contentText}>
          小明根据生活经验和查阅到的资料，提出如下假设：
        </p>
        <p className={styles.contentText}>
          <span className={styles.highlight}>假设一：</span>
          当蜂蜜的含水量升高时，蜂蜜变稀，黏度变小，小球下落得更快。
        </p>
        <p className={styles.contentText}>
          <span className={styles.highlight}>假设二：</span>
          当温度升高时，蜂蜜的黏度变小，小球下落得更快。
        </p>
        <p className={styles.guideText}>接下来，让我们设计实验来验证这些假设吧！</p>
      </div>
    </div>
  );
};

export default Page05HoneyHypothesis;
