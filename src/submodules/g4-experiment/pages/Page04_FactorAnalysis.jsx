import { useEffect } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import styles from './Page04_FactorAnalysis.module.css';
import topBgImage from '../../../assets/images/g4_03_bg.jpg';

/**
 * 因素分析（HCI-CP-08 声明式骨架，逻辑页 4 / 提交页码 1.04）。
 *
 * - 背景素材图保留页面 import 渲染（图片型素材，materials 登记身份）；
 * - 指令正文（提问+多选提示）唯一源自声明（factor_prompt，'|' 分节）；
 * - 因素作答位 = 声明实例 inst_factor_selection（共享多选组件，6 选项，
 *   optionId=factor id；CHECKBOX_TOGGLE 整组快照采集）；
 * - 必答规则：至少一项（HCI-CP-08 缺陷修复——旧链路空选择可跳页，
 *   前证据 baseBehaviorEvidence E-B；Frame 层统一拦截）。
 */
function promptSectionsFromDeclaration() {
  const page = getDeclarationPage('factor-analysis');
  const body =
    page?.instances.find(instance => instance.fieldId === 'factor_prompt')?.content?.body || '';
  const sections = body.split('|');
  return {
    prompt: sections[0] || '',
    tip: sections[1] || '',
  };
}

function Page04_FactorAnalysis() {
  const { state, pageNumber, flowContext } = useG4Context();
  const { prompt, tip } = promptSectionsFromDeclaration();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'factor-analysis',
    pageNumber,
    flowContext,
  });

  return (
    <G4AssemblyProvider pageId="factor-analysis" traceLogger={traceLogger}>
      <div className={styles.page}>
        <div className={styles.imageContainer}>
          <img src={topBgImage} alt="因素分析场景图" className={styles.topImage} />
        </div>

        <div className={styles.contentContainer}>
          <p className={styles.prompt}>{prompt}</p>
          <p className={styles.tip}>{tip}</p>

          <div className={styles.options}>
            <DeclarativeSlot
              pageId="factor-analysis"
              instanceId="inst_factor_selection"
            />
          </div>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default Page04_FactorAnalysis;
