import React, { useMemo } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page09HoneySimulationExplore.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  HoneyAssemblyProvider,
  useHoneyDeclarationInstance,
} from '../declarative/HoneyAssemblyPage';
// Inline icons used in the instructions panel (same assets as legacy Page10_Experiment).
import jianhaoImg from '@/assets/images/jianhao71.png';
import jiahaoImg from '@/assets/images/jiahao71.png';
import jishikaishiImg from '@/assets/images/jishikaishi71.png';
import chongzhiImg from '@/assets/images/chongzhi71.png';
import jishikuangImg from '@/assets/images/jishikuang71.png';

/**
 * HCI-CP-06 迁移：实验位由声明组装渲染共享实验流程
 * （DeclarativeExperimentPanel + 蜂蜜专属模型 model.honey-viscosity：
 * 温度 25-45℃ 步进 5、四量筒落球时间；运行按钮文案"计时开始"经声明
 * presentation.runLabel 同源提供）。实验步骤与操作说明正文唯一源自
 * 声明（simulation_instruction_08_01 / experiment_operation_guide，
 * R3-1 纪律）——说明段的 {icon_*} 令牌渲染为原按钮图标素材。
 * D1 必做 1 次实验（EXECUTE_EXP ≥ 1）由 Component.tsx validatePage
 * 按既有规则执行（requiredExperimentCount=1，蜂蜜任务自有规则）。
 */
const ICON_BY_TOKEN: Record<string, { src: string; alt: string; inlineButton?: boolean }> = {
  '{icon_minus}': { src: jianhaoImg, alt: '-' },
  '{icon_plus}': { src: jiahaoImg, alt: '+' },
  '{icon_start}': { src: jishikaishiImg, alt: '计时开始', inlineButton: true },
  '{icon_reset}': { src: chongzhiImg, alt: '重置', inlineButton: true },
  '{icon_time}': { src: jishikuangImg, alt: '时间框' },
};

/** 操作说明分段渲染：{icon_*} 令牌替换为原按钮图标素材（正文唯一源在声明） */
const DeclarationGuideLine: React.FC<{ line: string }> = ({ line }) => {
  const tokens = useMemo(() => Object.keys(ICON_BY_TOKEN).filter(token => line.includes(token)), [
    line,
  ]);
  if (tokens.length === 0) {
    return <>{line}</>;
  }
  const pattern = new RegExp(`(${tokens.map(token => token.replace(/[{}]/g, '\\$&')).join('|')})`);
  return (
    <>
      {line.split(pattern).map((part, index) => {
        const icon = ICON_BY_TOKEN[part];
        return icon ? (
          <img
            key={index}
            src={icon.src}
            alt={icon.alt}
            className={icon.inlineButton ? styles.inlineButton : styles.inlineIcon}
          />
        ) : (
          part
        );
      })}
    </>
  );
};

const Page09HoneySimulationExplore: React.FC = () => {
  const { getPagePrefix, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_simulation_explore' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: { temperature: 25 },
    },
  });
  const stepsInstance = useHoneyDeclarationInstance(
    'page_08_simulation_explore',
    'inst_experiment_steps'
  );
  const guideInstance = useHoneyDeclarationInstance(
    'page_08_simulation_explore',
    'inst_experiment_operation_guide'
  );
  const steps = useMemo(
    () => (stepsInstance?.content?.body || '').split('\n').filter(Boolean),
    [stepsInstance]
  );
  const guideLines = useMemo(
    () => (guideInstance?.content?.body || '').split('\n').filter(Boolean),
    [guideInstance]
  );

  return (
    <HoneyAssemblyProvider
      standardPageId="page_08_simulation_explore"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={() => {
        // D1 页无答案回写（实验值域不经答案路径）
      }}
    >
      <div className={styles.container}>
        <header className={styles.header}>
          <div className={styles.badge}>8</div>
          <div className={styles.headerContent}>
            <h1 className={styles.pageTitle}>蜂蜜变稀：模拟实验</h1>
          </div>
        </header>

        <div className={styles.contentLayout}>
          {/* 左侧：实验说明面板（正文唯一源自声明） */}
          <div className={styles.instructionsPanel}>
            <h2 className={styles.instructionsTitle}>{stepsInstance?.content?.title}</h2>
            <ol className={styles.stepsList}>
              {steps.map(step => (
                <li key={step}>{step}</li>
              ))}
            </ol>

            <hr className={styles.divider} />

            <h3 className={styles.instructionsSectionTitle}>{guideInstance?.content?.title}</h3>
            <ul className={styles.instructionsList}>
              {guideLines.map(line => (
                <li key={line}>
                  <DeclarationGuideLine line={line} />
                </li>
              ))}
            </ul>
          </div>

          {/* 右侧：共享实验面板（蜂蜜专属模型 + 落球锁） */}
          <div className={styles.simulationEnvironmentPanel}>
            <DeclarativeSlot
              standardPageId="page_08_simulation_explore"
              instanceId="honey_viscosity"
            />
          </div>
        </div>
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page09HoneySimulationExplore;
