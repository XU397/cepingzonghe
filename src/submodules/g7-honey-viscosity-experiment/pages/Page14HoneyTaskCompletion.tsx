import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// Task completion boundary. Component.goToNextPage calls flowContext.onComplete() on the
// last page (honey_task_finish). This page only renders the completion content; the Flow
// completion trigger is owned by Component.tsx (mirrors banana Page14TaskCompletion).
const Page14HoneyTaskCompletion: React.FC = () => {
  const { getPagePrefix } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_task_finish' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  return (
    <div className={styles.pageContainer}>
      <div className={styles.glassCard} style={{ textAlign: 'center' }}>
        <h1 className={styles.title}>
          任务完成
          <span style={{ marginLeft: 8 }}>🎉</span>
        </h1>
        <p className={styles.contentText}>
          你已完成<span className={styles.highlight}>蜂蜜黏度科学探究</span>任务，辛苦了！
        </p>
      </div>
    </div>
  );
};

export default Page14HoneyTaskCompletion;
