import React, { useMemo } from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  BunAssemblyProvider,
} from '../declarative/BunAssemblyPage';
import { getDeclarationPageByStandardPageId } from '../declaration';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';
import experimentStyles from '../styles/ExperimentPresentation.module.css';
import cylinderStyles from '../styles/ExperimentPanel.module.css';

const renderOperationGuide = (section: string) => section.split(/(----|\+|-|计时开始|重置)/).map((part, index) => {
  const className = part === '+' || part === '-' ? experimentStyles.parameterButton
    : part === '计时开始' ? experimentStyles.runButton
    : part === '重置' ? experimentStyles.resetButton
    : part === '----' ? cylinderStyles.volumeReading : undefined;
  return className ? <span key={index} className={className} data-guide-control={part}>{part}</span> : part;
});

/**
 * HCI-CP-07 迁移：模拟实验界面介绍与自由探索（page_08_simulation_explore，
 * D1）。步骤说明（3 条）与操作说明（4 条）唯一源自声明（'|' 分节）；
 * 实验面板（bun_fermentation + model.bun-fermentation）由声明组装渲染
 * 共享实验流程。必做 1 次"计时开始"（EXECUTE_EXP ≥ 1）方可进入下一页
 * （旧 hasTimingStartedOnce 门禁，Component validatePage 承担）。
 */
const Page09SimulationExplore: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_14_Simulation_Intro_Exploration' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  const stepSections = useMemo(() => {
    const body = getDeclarationPageByStandardPageId('page_08_simulation_explore')
      ?.instances.find(inst => inst.fieldId === 'simulation_steps_bun')
      ?.content?.body || '';
    return body.split('|');
  }, []);

  const guideSections = useMemo(() => {
    const body = getDeclarationPageByStandardPageId('page_08_simulation_explore')
      ?.instances.find(inst => inst.fieldId === 'simulation_operation_guide_bun')
      ?.content?.body || '';
    return body.split('|');
  }, []);

  return (
    <BunAssemblyProvider
      standardPageId="page_08_simulation_explore"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <h1 className={styles.pageTitle}>蒸馒头: 模拟实验</h1>

        <div className={layout.exploreColumns}>
          <div className={layout.experimentGuide}>
            <h2>模拟实验步骤如下：</h2>
            <ol className={styles.stepList}>
              {stepSections.map((section, index) => (
                <li key={index}>{section}</li>
              ))}
            </ol>
            <hr />
            <h3>【说明】右侧为实验互动界面:</h3>
            <ul className={styles.guideList} aria-label="实验操作说明">
              {guideSections.map((section, index) => (
                <li key={index}>{renderOperationGuide(section)}</li>
              ))}
            </ul>
          </div>

          <div className={styles.rightPanel}>
            <div className={styles.simulationPanel}>
              <DeclarativeSlot
                standardPageId="page_08_simulation_explore"
                instanceId="bun_fermentation"
              />
            </div>
          </div>
        </div>
      </div>
    </BunAssemblyProvider>
  );
};

export default Page09SimulationExplore;
