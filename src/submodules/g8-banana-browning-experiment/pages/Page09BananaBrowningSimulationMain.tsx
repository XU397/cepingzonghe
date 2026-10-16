import React from 'react';
import { useG8BananaBrowningContext } from '../context/G8BananaBrowningContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page09BananaBrowningSimulationMain.module.css';
import experimentStyles from '../components/SimulationPanel.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  BananaAssemblyProvider,
  DeclarativeSlot,
  useBananaDeclarationInstance,
} from '../declarative/BananaAssemblyPage';

/**
 * HCI-CP-05 迁移：模拟实验主界面（D1 自由探索页）。
 * 实验位 = 共享实验流程（DeclarativeExperimentPanel + banana 专属模型
 * model.banana-browning：天数 0-15 档位、原 RESULT_TABLE 结果、六恒温箱
 * 香蕉画面）；左侧步骤说明为系统呈现材料，保留 banana 原布局。
 * 无必做次数、无正确性门槛（不新增规则）。
 */
/** C2R1-F3：步骤文本唯一源自声明（experiment_steps_instruction，
 分段为有序列表） */
function DeclarationSteps() {
  const instance = useBananaDeclarationInstance(
    'page_08_simulation_explore',
    'inst_experiment_steps'
  );
  const body = instance?.content?.body || '';
  const steps = body
    .split('\n')
    .map(step => step.trim())
    .filter(Boolean);
  return (
    <>
      {steps.map(step => (
        <li key={step}>{step.split(/(每隔三天|成熟度相近、表皮完好|黑变比例)/g).map((part, index) =>
          ['每隔三天', '成熟度相近、表皮完好', '黑变比例'].includes(part)
            ? <strong key={index} className={styles.readingEmphasis}>{part}</strong>
            : part
        )}</li>
      ))}
    </>
  );
}

/** R3-1：操作说明正文唯一源自任务声明（experiment_operation_guide） */
function OperationGuideText({ text }: { text: string }) {
  // Keep the declaration's text intact; these spans are non-interactive illustrations.
  const controlByText: Record<string, { kind: string; className: string }> = {
    '+': { kind: 'increment', className: experimentStyles.guideAdjust },
    '-': { kind: 'decrement', className: experimentStyles.guideAdjust },
    开始实验: { kind: 'run', className: experimentStyles.guideStart },
    重置: { kind: 'reset', className: experimentStyles.guideReset },
  };
  return (
    <>
      {text.split(/(\+|-|开始实验|重置|储存天数|黑变百分比)/g).map((part, index) => {
        const control = controlByText[part];
        if (control) {
          return (
            <span key={index} className={control.className} data-guide-control={control.kind}>
              {part}
            </span>
          );
        }
        return part === '储存天数' || part === '黑变百分比' ? (
          <strong key={index} className={styles.readingEmphasis}>
            {part}
          </strong>
        ) : (
          part
        );
      })}
    </>
  );
}

function OperationGuide() {
  const guideInstance = useBananaDeclarationInstance(
    'page_08_simulation_explore',
    'inst_experiment_operation_guide'
  );
  const title = guideInstance?.content?.title || '';
  const items = (guideInstance?.content?.body || '')
    .split('\n')
    .map(item => item.trim())
    .filter(Boolean);
  return (
    <>
      <h3 id="banana-operation-guide-title" className={styles.instructionsSectionTitle}>{title}</h3>
      <ul className={styles.instructionsList} aria-labelledby="banana-operation-guide-title">
        {items.map(item => (
          <li key={item}>
            <OperationGuideText text={item} />
          </li>
        ))}
      </ul>
    </>
  );
}

const Page09BananaBrowningSimulationMain: React.FC = () => {
  const { answers, getPagePrefix } = useG8BananaBrowningContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'banana_browning_simulation_main' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: { days: 0 },
    },
  });

  return (
    <BananaAssemblyProvider
      standardPageId="page_08_simulation_explore"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={() => {
        // D1 页无答案字段；实验快照不进入答案路径
      }}
    >
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.badge}>9</div>
          <div className={styles.headerContent}>
            <h1 className={styles.pageTitle}>香蕉变黑：模拟实验</h1>
          </div>
        </header>

        <div className={styles.contentLayout}>
          {/* 左侧：说明面板（系统呈现材料） */}
          <div className={styles.instructionsPanel}>
            <h2 className={styles.instructionsTitle}>模拟实验步骤如下：</h2>
            <ol className={styles.stepsList}>
              <DeclarationSteps />
            </ol>

            <hr className={styles.divider} />

            <OperationGuide />
          </div>

          {/* 右侧：模拟实验面板（共享实验流程 + banana 专属模型） */}
          <div className={styles.simulationPanel}>
            <DeclarativeSlot
              standardPageId="page_08_simulation_explore"
              instanceId="banana_browning"
            />
          </div>
        </div>
      </div>
    </BananaAssemblyProvider>
  );
};

export default Page09BananaBrowningSimulationMain;
