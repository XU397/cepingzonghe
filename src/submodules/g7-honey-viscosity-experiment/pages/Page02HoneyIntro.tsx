import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import HoneyBackground from '../components/HoneyBackground';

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
    <div className={`${styles.pageContainer} ${styles.pageContainerWithBg}`}>
      <HoneyBackground />
      <div className={`${styles.glassCard} ${styles.glassCardAboveBg}`}>
        <h1 className={styles.title}>
          蜂蜜的奥秘
          <span style={{ marginLeft: 8 }}>🍯</span>
        </h1>
        <p className={styles.contentText}>
          蜂蜜源自大自然的馈赠，富含多种有益成分。成都的中学生
          <span className={styles.highlight}>小明</span> 在超市购买了一瓶蜂蜜，存放一段时间后，
          他发现蜂蜜的状态似乎发生了变化——蜂蜜似乎
          <span className={styles.highlight}>变稀了</span>，倒出来时比刚买来时流得更快。
        </p>
        <p className={styles.contentText}>这是怎么回事呢？请你和他一起探索吧！</p>
      </div>
    </div>
  );
};

export default Page02HoneyIntro;
