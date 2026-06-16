import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page14HoneyTaskCompletion.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_13 (A1_FLOW task completion). Layout mirrors legacy Page13_Summary: summaryCard
// with checkIcon SVG (green circle + white check) + conclusion text + congratsBox (purple
// gradient). Component.goToNextPage calls flowContext.onComplete() on the last page.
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
    <div className={styles.summaryContainer}>
      <div className={styles.summaryCard}>
        <h1 className={styles.title}>任务完成</h1>

        <div className={styles.content}>
          <div className={styles.icon}>
            <svg viewBox="0 0 100 100" className={styles.checkIcon}>
              <circle cx="50" cy="50" r="45" fill="#4caf50" />
              <path
                d="M30 50 L45 65 L70 35"
                stroke="white"
                strokeWidth="8"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className={styles.conclusionText}>
            根据实验数据，结合小明家蜂蜜常储于 28℃的情况，推断变稀后的蜂蜜含水量约为 19%，但所购蜂蜜原始成分表标注的含水量为 15%。由此，小明得出结论：蜂蜜变稀是因含水量增加，这可能确实与成都降水多，湿度高有关。
          </p>

          <div className={styles.congratsBox}>
            <p className={styles.congratsText}>
              恭喜你完成了蜂蜜黏度探究任务！
            </p>
            <p className={styles.nextStepText}>
              接下来，请继续完成问卷调查部分。
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page14HoneyTaskCompletion;
