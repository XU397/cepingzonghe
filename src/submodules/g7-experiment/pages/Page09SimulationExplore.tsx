import React, { useMemo } from 'react';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import { DeclarativeSlot, BunAssemblyProvider } from '../declarative/BunAssemblyPage';
import { getDeclarationPageByStandardPageId } from '../declaration';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';
import experimentStyles from '../styles/ExperimentPresentation.module.css';
import cylinderStyles from '../styles/ExperimentPanel.module.css';

// 按声明中的操作标记排列示例。左列仅示意，只有实验台上的按钮可操作。
const examples = {
  '-': [experimentStyles.parameterButton, '−'],
  '+': [experimentStyles.parameterButton, '+'],
  计时开始: [experimentStyles.runButton, '计时开始'],
  '----': [cylinderStyles.volumeReading, '— mL'],
  重置: [experimentStyles.resetButton, '重置'],
};
const renderOperationGuide = (section: string) => {
  const marks = section.match(/----|\+|-|计时开始|重置/g);
  const keys = (Object.keys(examples) as Array<keyof typeof examples>).filter(key =>
    marks?.includes(key)
  );
  const action = keys.includes('+')
    ? '调整发酵时长'
    : keys.includes('计时开始')
      ? '观察面团变化'
      : keys.includes('----')
        ? '看量筒下方的体积'
        : keys.includes('重置')
          ? '重新开始'
          : section;
  return (
    <>
      <span>
        {keys.map(key => (
          <span key={key} className={examples[key][0]} data-guide-control={key}>
            {examples[key][1]}
          </span>
        ))}
      </span>
      {action}
    </>
  );
};

/**
 * HCI-CP-07 迁移：模拟实验界面介绍与自由探索（page_08_simulation_explore，
 * D1）。步骤说明（3 条）与操作说明（4 条）唯一源自声明（'|' 分节）；
 * 实验面板（bun_fermentation + model.bun-fermentation）由声明组装渲染
 * 共享实验流程。必做 1 次"计时开始"（EXECUTE_EXP ≥ 1）方可进入下一页
 * （旧 hasTimingStartedOnce 门禁，Component validatePage 承担）。
 */
const Page09SimulationExplore: React.FC = () => {
  const [expanded, setExpanded] = React.useState(false);
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_14_Simulation_Intro_Exploration' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  const stepSections = useMemo(() => {
    const body =
      getDeclarationPageByStandardPageId('page_08_simulation_explore')?.instances.find(
        inst => inst.fieldId === 'simulation_steps_bun'
      )?.content?.body || '';
    return body.split('|');
  }, []);

  const guideSections = useMemo(() => {
    const body =
      getDeclarationPageByStandardPageId('page_08_simulation_explore')?.instances.find(
        inst => inst.fieldId === 'simulation_operation_guide_bun'
      )?.content?.body || '';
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
        <h1 className={styles.pageTitle}>面团发酵实验</h1>

        <div className={layout.exploreColumns}>
          <div className={layout.experimentGuide}>
            <h2 className={layout.stepTitle}>实验步骤</h2>
            <button
              type="button"
              className={layout.stepToggle}
              aria-expanded={expanded}
              aria-controls="bun-steps"
              onClick={() => setExpanded(v => !v)}
            >
              实验步骤<span>{expanded ? '收起' : '展开'}</span>
            </button>
            <ol className={layout.steps} id="bun-steps">
              {stepSections.map((section, index) => (
                <li key={index}>{section.replace('250ml', '250 mL').replace('70mL', '70 mL')}</li>
              ))}
            </ol>
            <hr />
            <h3>怎样操作</h3>
            <ul className={layout.guideList} aria-label="实验操作说明">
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
