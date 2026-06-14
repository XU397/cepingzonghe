import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { calculateFallTime } from '../components/physicsModel';
import IntegratedExperimentPanel from '../components/IntegratedExperimentPanel';

const WATER_CONTENT_OPTIONS = [15, 17, 19, 21];
const TEMPERATURE_OPTIONS = [25, 30, 35, 40, 45];

// honey page_08 (D1_SIMULATION_ONLY). The experiment UI is delegated to
// IntegratedExperimentPanel (ported from legacy grade-7-tracking), which owns the
// beaker + falling-ball animation, temperature selector, and timing bar. The D1
// "must execute at least 1 experiment" rule is enforced by Component.tsx validatePage
// (requiredExperimentCount=1) reading EXECUTE_EXP events from the operations snapshot;
// those events are emitted here via traceLogger.executeExp on each experiment completion.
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

  const [currentTemperature, setCurrentTemperature] = useState(TEMPERATURE_OPTIONS[0]);

  // IntegratedExperimentPanel calls onExperimentStart(waterContent, temperature) and
  // expects a fallTime (seconds) back. We compute it via the ported physics model.
  const handleExperimentStart = (waterContent: number, temperature: number) => {
    return calculateFallTime(waterContent, temperature);
  };

  // The panel reports the selected temperature changes via its internal selector; we
  // mirror it so SET_EXP_PARAM fires on each change. The panel doesn't expose temp
  // change directly, so we track it via onExperimentStart's temperature arg below.
  const handleTemperatureChange = (prevTemp: number, nextTemp: number) => {
    setCurrentTemperature(nextTemp);
    traceLogger?.setExpParam('exp_param_temperature', '温度', prevTemp, nextTemp, {});
  };

  const handleExperimentComplete = (
    experimentData: Array<{ waterContent: number; fallTime: number }>
  ) => {
    const temperature = experimentData.length
      ? currentTemperature
      : TEMPERATURE_OPTIONS[0];
    // EXECUTE_EXP: one per experiment run (the panel runs all 4 beakers in one go).
    traceLogger?.executeExp(`${temperature}C_run`, {
      water_content_options: WATER_CONTENT_OPTIONS,
      temperature,
      fall_times: experimentData.map(d => d.fallTime),
    });
  };

  const handleReset = () => {
    // No trace event required on reset (RESET_EXP is optional for D1).
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>8</div>
        <h1 className={styles.title}>模拟实验</h1>
      </div>
      <p className={styles.contentText} style={{ fontWeight: 600, marginBottom: 16 }}>
        模拟实验步骤：
      </p>
      <p className={styles.contentText}>
        调节温度（{TEMPERATURE_OPTIONS.join(' / ')}℃），点击「计时开始」，观察 4 个含水量量筒
        （{WATER_CONTENT_OPTIONS.join(' / ')}%）中小球的下落时间。
      </p>
      <IntegratedExperimentPanel
        waterContentOptions={WATER_CONTENT_OPTIONS}
        temperatureOptions={TEMPERATURE_OPTIONS}
        onExperimentStart={handleExperimentStart}
        onExperimentComplete={handleExperimentComplete}
        onReset={handleReset}
        onTemperatureChange={handleTemperatureChange}
      />
    </div>
  );
};

export default Page09HoneySimulationExplore;
