import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

const Page02HoneyIntro: React.FC = () => {
  const { getPagePrefix } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_intro' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <div className={styles.pageContainer}>
      <div className={styles.glassCard}>
        <h1 className={styles.title}>
          蜂蜜的奥秘
          <span style={{ marginLeft: 8 }}>🍯</span>
        </h1>
        <p className={styles.contentText}>
          蜂蜜是常见的天然食品，甜美可口。但小明发现，自己存放了一段时间的蜂蜜似乎
          <span className={styles.highlight}>变稀了</span>，倒出来时比刚买来时流得更快。这是怎么回事呢？
        </p>
        <p className={styles.contentText}>请你和小明一起探索蜂蜜黏度的奥秘吧！</p>
      </div>
    </div>
  );
};

export default Page02HoneyIntro;
