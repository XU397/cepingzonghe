import { useEffect } from 'react';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarationInstructionText } from '../declarative/G4AssemblyPage';
import styles from './Page02_ScenarioIntro.module.css';

/**
 * 情景介绍（HCI-CP-08 声明式骨架，逻辑页 2 / 提交页码 1.02）。
 *
 * 正文唯一源自任务声明（scenario_content）；本页为自由推进页，无必答。
 * 迁移披露：旧实现发 TIMER_START(global_timer) legacy 事件，任务计时器
 * 实际由 Frame timerScope 统一承载，新骨架不再重复发该事件（采集边界
 * 变化见票报告）。
 */
function Page02_ScenarioIntro() {
  const { state, pageNumber, flowContext } = useG4Context();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'scenario-intro',
    pageNumber,
    flowContext,
  });

  return (
    <G4AssemblyProvider pageId="scenario-intro" traceLogger={traceLogger}>
      <div className={styles.introContainer}>
        <div className={styles.introContent}>
          <div className={styles.textBlock}>
            <p className={styles.scenarioText}>
              <DeclarationInstructionText pageId="scenario-intro" fieldId="scenario_content" />
            </p>
          </div>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default Page02_ScenarioIntro;
