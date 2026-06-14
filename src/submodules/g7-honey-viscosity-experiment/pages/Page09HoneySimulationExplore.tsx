import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { calculateFallTime } from '../components/physicsModel';

const WATER_CONTENT_OPTIONS = [15, 17, 19, 21];
const TEMPERATURE_OPTIONS = [25, 30, 35, 40, 45];

// honey page_08 (D1_SIMULATION_ONLY) — SKELETON ONLY.
//
// Physical model (ported from legacy src/modules/grade-7-tracking/utils/physicsModel.js):
// calculateFallTime(waterContent, temperature). Temperature is the single adjustable variable
// (5 steps); water content is 4 fixed beakers. The student adjusts temperature and runs the
// experiment to get 4 fall times.
//
// SKELETON NOTE: This page deliberately does NOT enforce the legacy "at least 1 experiment
// before next" rule. That rule is the responsibility of the D1 change
// (science-inquiry-trace-contract-v2-3-d1-required-experiment), which sets
// `requiredExperimentCount: 1` on this page's TracePageConfig and adds the EXECUTE_EXP count
// branch to Component.tsx validatePage. validatePage for this page currently returns success
// (default branch) — see Component.tsx.
const Page09HoneySimulationExplore: React.FC = () => {
  const { getPagePrefix } = useG7HoneyViscosityContext();
  const traceLogger = useTracePageStart({
    pageId: 'honey_simulation_explore' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: { temperature: TEMPERATURE_OPTIONS[0] },
    },
  });

  const [temperatureIndex, setTemperatureIndex] = useState(0);
  const [results, setResults] = useState<Array<number | null>>([null, null, null, null]);

  const currentTemperature = TEMPERATURE_OPTIONS[temperatureIndex];

  const handleTemperatureChange = (delta: number) => {
    const nextIndex = Math.max(
      0,
      Math.min(TEMPERATURE_OPTIONS.length - 1, temperatureIndex + delta)
    );
    if (nextIndex === temperatureIndex) {
      return;
    }
    setTemperatureIndex(nextIndex);
    const prevTemperature = TEMPERATURE_OPTIONS[temperatureIndex];
    const nextTemperature = TEMPERATURE_OPTIONS[nextIndex];
    traceLogger?.setExpParam(
      'exp_param_temperature',
      '温度',
      prevTemperature,
      nextTemperature,
      {}
    );
  };

  const handleExecute = () => {
    const nextResults = WATER_CONTENT_OPTIONS.map(waterContent =>
      calculateFallTime(waterContent, currentTemperature)
    );
    setResults(nextResults);
    traceLogger?.executeExp(`${currentTemperature}C_run`, {});
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>8</div>
        <h1 className={styles.title}>模拟实验</h1>
      </div>
      <div className={styles.contentLayout}>
        <div className={styles.instructionsPanel}>
          <p className={styles.contentText} style={{ fontWeight: 600 }}>
            模拟实验步骤：
          </p>
          <p className={styles.contentText}>
            调节温度（{TEMPERATURE_OPTIONS.join(' / ')}℃），点击「开始实验」，观察 4 个含水量量筒
            （{WATER_CONTENT_OPTIONS.join(' / ')}%）中小球的下落时间。
          </p>
        </div>
        <div className={styles.simulationPanel}>
          <div className={styles.tempControl}>
            <button
              type="button"
              className={styles.tempButton}
              onClick={() => handleTemperatureChange(-1)}
              aria-label="降低温度"
            >
              −
            </button>
            <span className={styles.tempValue}>{currentTemperature}℃</span>
            <button
              type="button"
              className={styles.tempButton}
              onClick={() => handleTemperatureChange(1)}
              aria-label="升高温度"
            >
              +
            </button>
          </div>
          <button
            type="button"
            className={styles.executeButton}
            onClick={handleExecute}
            data-testid="honey-execute-exp"
          >
            开始实验
          </button>
          <div className={styles.beakerRow}>
            {WATER_CONTENT_OPTIONS.map((waterContent, index) => (
              <div key={waterContent} className={styles.beaker}>
                <div className={styles.beakerLabel}>{waterContent}%</div>
                <div className={styles.beakerTime}>
                  {results[index] !== null ? `${results[index]}s` : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page09HoneySimulationExplore;
