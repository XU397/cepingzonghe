import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import { QUESTION_OPTIONS_MAP } from '../mapping';
import styles from '../styles/AnalysisPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { calculateFallTime } from '../components/physicsModel';
import IntegratedExperimentPanel from '../components/IntegratedExperimentPanel';

const WATER_CONTENT_OPTIONS = [15, 17, 19, 21];
const TEMPERATURE_OPTIONS = [25, 30, 35, 40, 45];

// honey page_09 (D2_SIMULATION_QUESTION). D8 (confirmed-decisions): legacy Page11_Analysis1 is
// a radio single-choice question (4 options 15/17/19/21%), isomorphic to banana D2. Layout
// mirrors legacy: left experiment area (IntegratedExperimentPanel, allows continued experiments)
// + right question card. validatePage requires BOTH EXECUTE_EXP and the answer; EXECUTE_EXP is
// emitted here via traceLogger.executeExp on each experiment completion.
const QUESTION_CODE = 'Q5';
const ANSWER_KEY = 'Q5_含水量下落时间最长';

const Page10HoneyAnalysis1: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const traceLogger = useTracePageStart({
    pageId: 'honey_analysis_1' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const [currentTemperature, setCurrentTemperature] = useState(TEMPERATURE_OPTIONS[0]);
  const options = QUESTION_OPTIONS_MAP[QUESTION_CODE];
  const selected = (answers[ANSWER_KEY] as string) || '';

  const handleSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    collectAnswer({ targetElement: ANSWER_KEY, value: event.target.value });
  };

  const handleExperimentStart = (waterContent: number, temperature: number) => {
    return calculateFallTime(waterContent, temperature);
  };

  const handleTemperatureChange = (prevTemp: number, nextTemp: number) => {
    setCurrentTemperature(nextTemp);
    traceLogger?.setExpParam('exp_param_temperature', '温度', prevTemp, nextTemp, {});
  };

  const handleExperimentComplete = (
    experimentData: Array<{ waterContent: number; fallTime: number }>
  ) => {
    const temperature = experimentData.length ? currentTemperature : TEMPERATURE_OPTIONS[0];
    traceLogger?.executeExp(`${temperature}C_run`, {
      water_content_options: WATER_CONTENT_OPTIONS,
      temperature,
      fall_times: experimentData.map(d => d.fallTime),
    });
  };

  const handleReset = () => {
    // RESET_EXP optional for D2.
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.badge}>9</div>
        <div className={styles.headerContent}>
          <div className={styles.pageTitle}>
            <h2>实验分析（1/3）</h2>
          </div>
        </div>
      </header>

      <div className={styles.contentLayout}>
        {/* 左侧：实验操作区（允许继续实验观察数据） */}
        <div className={styles.leftPanel}>
          <IntegratedExperimentPanel
            waterContentOptions={WATER_CONTENT_OPTIONS}
            temperatureOptions={TEMPERATURE_OPTIONS}
            onExperimentStart={handleExperimentStart}
            onExperimentComplete={handleExperimentComplete}
            onReset={handleReset}
            onTemperatureChange={handleTemperatureChange}
          />
        </div>

        {/* 右侧：问题区 */}
        <div className={styles.rightPanel}>
          <div className={styles.questionCard}>
            <div className={styles.questionHeader}>
              <span className={styles.questionNumber}>问题 1</span>
            </div>
            <div className={styles.questionBody}>
              <p className={styles.questionText}>
                模拟实验表明，在<strong>40℃</strong>条件下，蜂蜜的含水量为多少时，小钢球的下落时间
                <strong>最长</strong>？
              </p>
              <div className={styles.optionsGroup} role="radiogroup">
                {Object.entries(options).map(([code, text]) => (
                  <label
                    key={code}
                    className={`${styles.optionLabel} ${selected === code ? styles.selected : ''}`}
                  >
                    <input
                      type="radio"
                      name={ANSWER_KEY}
                      value={code}
                      checked={selected === code}
                      onChange={handleSelect}
                      className={styles.optionInput}
                    />
                    <span className={styles.optionText}>{text}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page10HoneyAnalysis1;
