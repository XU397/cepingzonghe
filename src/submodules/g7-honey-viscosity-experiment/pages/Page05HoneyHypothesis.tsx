import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page05HoneyHypothesis.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import WeatherCalendar from '../components/WeatherCalendar';

// honey page_04 (A1_FLOW). D7 (confirmed-decisions): legacy Page06_Hypothesis is a pure reading
// page with NO input controls — A1_FLOW V1 (theme content replacement). Layout mirrors legacy:
// splitLayout with leftPanel (hypothesis statement + guide text) + rightPanel (WeatherCalendar,
// 16-day Chengdu weather with animated SVG icons). validatePage returns success (default branch).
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
      <header className={styles.header}>
        <div className={styles.badge}>4</div>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>蜂蜜变稀：提出假设</h1>
        </div>
      </header>

      <div className={styles.content}>
        <div className={styles.leftPanel}>
          <div className={styles.hypothesisText}>
            <p>
              蜂蜜黏度受多种因素影响。小明分析认为，蜂蜜变稀可能与其存放于橱柜、暴露在成都高温多雨的环境有关（当月天气见右图）。
              <strong>他进而提出假设：</strong>
            </p>
          </div>

          <div className={styles.guideText}>
            <p>&ldquo;环境温度和水分含量是影响蜂蜜黏度变化的关键因素。&rdquo;</p>
          </div>

          <div className={styles.hypothesisText}>
            <p>接下来，请你通过实验，探究小明的假设是否正确吧！</p>
          </div>
        </div>

        <div className={styles.rightPanel}>
          <div className={styles.weatherCalendarContainer}>
            <WeatherCalendar />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page05HoneyHypothesis;
