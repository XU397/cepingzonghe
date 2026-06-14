import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page09HoneySimulationExplore.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import { calculateFallTime } from '../components/physicsModel';
import IntegratedExperimentPanel from '../components/IntegratedExperimentPanel';
// Inline icons used in the instructions panel (same assets as legacy Page10_Experiment).
import jianhaoImg from '@/assets/images/jianhao71.png';
import jiahaoImg from '@/assets/images/jiahao71.png';
import jishikaishiImg from '@/assets/images/jishikaishi71.png';
import chongzhiImg from '@/assets/images/chongzhi71.png';
import jishikuangImg from '@/assets/images/jishikuang71.png';

const WATER_CONTENT_OPTIONS = [15, 17, 19, 21];
const TEMPERATURE_OPTIONS = [25, 30, 35, 40, 45];

// honey page_08 (D1_SIMULATION_ONLY). Layout mirrors legacy Page10_Experiment: split into
// a left instructions panel (steps + icon-annotated controls guide) and a right experiment
// panel (IntegratedExperimentPanel with falling-ball animation). The D1 "must execute at
// least 1 experiment" rule is enforced by Component.tsx validatePage (requiredExperimentCount=1)
// counting EXECUTE_EXP events emitted here on each experiment completion.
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
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.badge}>8</div>
        <div className={styles.headerContent}>
          <h1 className={styles.pageTitle}>蜂蜜变稀：模拟实验</h1>
        </div>
      </header>

      <div className={styles.contentLayout}>
        {/* 左侧：实验说明面板 */}
        <div className={styles.instructionsPanel}>
          <h2 className={styles.instructionsTitle}>模拟实验步骤如下：</h2>
          <ol className={styles.stepsList}>
            <li>取含水量为15%, 17%, 19%, 21%的蜂蜜各200ml，分别放入4个量筒中；</li>
            <li>将量筒放入恒温箱中，恒温箱温度可设为25℃, 30℃, 35℃, 40℃, 45℃；</li>
            <li>释放量筒上方的小钢球，记录小钢球下落至量筒底部的总用时；</li>
          </ol>

          <hr className={styles.divider} />

          <h3 className={styles.instructionsSectionTitle}>【说明】右侧为实验互动界面:</h3>
          <ul className={styles.instructionsList}>
            <li>
              单击
              <img src={jianhaoImg} alt="-" className={styles.inlineIcon} />
              <img src={jiahaoImg} alt="+" className={styles.inlineIcon} />
              可调整温度；
            </li>
            <li>
              设好温度后，单击
              <img src={jishikaishiImg} alt="计时开始" className={styles.inlineButton} />
              ，小钢球会下落至量筒底部，量筒下方时间框
              <img src={jishikuangImg} alt="时间框" className={styles.inlineIcon} />
              显示下落总用时；
            </li>
            <li>
              单击
              <img src={chongzhiImg} alt="重置" className={styles.inlineButton} />
              可重新开始。
            </li>
          </ul>
        </div>

        {/* 右侧：集成实验面板 */}
        <div className={styles.simulationEnvironmentPanel}>
          <IntegratedExperimentPanel
            waterContentOptions={WATER_CONTENT_OPTIONS}
            temperatureOptions={TEMPERATURE_OPTIONS}
            onExperimentStart={handleExperimentStart}
            onExperimentComplete={handleExperimentComplete}
            onReset={handleReset}
            onTemperatureChange={handleTemperatureChange}
          />
        </div>
      </div>
    </div>
  );
};

export default Page09HoneySimulationExplore;
