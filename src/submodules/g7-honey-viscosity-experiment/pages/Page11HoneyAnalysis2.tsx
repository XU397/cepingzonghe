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

// honey page_10 (D2_SIMULATION_QUESTION). 5 options (25/30/35/40/45℃). Layout mirrors legacy
// Page12_Analysis2: left experiment area + right question card.
const QUESTION_CODE = 'Q6';
const ANSWER_KEY = 'Q6_温度阈值';

const Page11HoneyAnalysis2: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const traceLogger = useTracePageStart({
    pageId: 'honey_analysis_2' as PageId,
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
        <div className={styles.badge}>10</div>
        <div className={styles.headerContent}>
          <div className={styles.pageTitle}>
            <h2>实验分析（2/3）</h2>
          </div>
        </div>
      </header>

      <div className={styles.contentLayout}>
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

        <div className={styles.rightPanel}>
          <div className={styles.questionCard}>
            <div className={styles.questionHeader}>
              <span className={styles.questionNumber}>问题 2</span>
            </div>
            <div className={styles.questionBody}>
              <p className={styles.questionText}>
                模拟实验表明，当蜂蜜的含水量为<strong>15%</strong>时，温度至少需要达到多少度，才能使小钢球的
                下落时间<strong>小于5秒</strong>？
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

export default Page11HoneyAnalysis2;
