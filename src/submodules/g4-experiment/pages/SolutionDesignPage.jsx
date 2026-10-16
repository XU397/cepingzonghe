import { useEffect, useMemo, useState } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import {
  G4AssemblyProvider,
  DeclarativeSlot,
  DeclarationInstructionText,
} from '../declarative/G4AssemblyPage';
import styles from './Page08_SolutionDesign.module.css';
import planStyles from './SolutionDesignPage.module.css';

/**
 * 方案设计（HCI-CP-09 声明式骨架，逻辑页 8 / 提交页码 1.08）。
 *
 * - 两套方案 = 两个共享时间线编排板实例（CP-03 组件：四结局尝试配对、
 *   结构化快照发布、单活动尝试/板边界/吸附可见性语义），状态互不串用；
 * - E1 修复：编排板快照 {placements, relationships} 经适配层整组回写
 *   G4Context state.solutions（tasks=placements），answerList 的
 *   方案一/方案二自此与画面同源（Base 前证据见票报告附件）；
 * - 各方案一个总用时输入（至多 3 位，浏览器级约束；保留学生输入原文，
 *   与画面/提交一致）；旧输入的逐字符非数字剥离不再发生（采集边界
 *   变化披露：答案保留学生实际输入）；
 * - 正文（提示语/任务清单）唯一源自任务声明（page8_prompt /
 *   page8_task_list，'|' 分节渲染）；
 * - 方案无必答（原任务规则）：未放置/取消/区域外结束不阻断提交，
 *   尝试事实保留（E2 修复：cancel/outside_target/pointercancel 均有
 *   DRAG_END 结局配对）。
 */

const TASK_COLOR_CLASSES = [
  styles.taskBlue,
  styles.taskOrange,
  styles.taskGray,
  styles.taskGreen,
  styles.taskPink,
];

const taskListSectionsFromDeclaration = () => {
  const page = getDeclarationPage('user-solution-design');
  const body =
    page?.instances.find((instance) => instance.fieldId === 'page8_task_list')?.content?.body || '';
  return body.split('|');
};

/** 修复轮 F4：页面标题从声明同源渲染（页面源码不维护第二份副本） */
const pageTitleFromDeclaration = () => {
  const page = getDeclarationPage('user-solution-design');
  return (
    page?.instances.find((instance) => instance.fieldId === 'page8_title')?.content?.body || ''
  );
};

function SolutionDesignPage() {
  const { state, pageNumber, flowContext } = useG4Context();
  const [activePlan, setActivePlan] = useState(1);

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'user-solution-design',
    pageNumber,
    flowContext,
  });

  const taskListSections = useMemo(() => taskListSectionsFromDeclaration(), []);
  const titleText = useMemo(() => pageTitleFromDeclaration(), []);

  return (
    <G4AssemblyProvider pageId="user-solution-design" traceLogger={traceLogger}>
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <span className={styles.titleBadge}>7</span>
            <h1 className={styles.title}>{titleText}</h1>
          </div>
          <p className={styles.prompt}>
            <DeclarationInstructionText pageId="user-solution-design" fieldId="page8_prompt" />
          </p>
          <p className={styles.taskDesc}>
            {taskListSections.map((section, index) => (
              <span key={section} className={TASK_COLOR_CLASSES[index]}>
                {section}
              </span>
            ))}
          </p>
        </div>

        <div className={planStyles.planTabs} role="tablist" aria-label="查看方案">
          <button
            role="tab"
            aria-selected={activePlan === 1}
            aria-controls="g4-plan-one"
            onClick={() => setActivePlan(1)}
          >
            方案一
          </button>
          <button
            role="tab"
            aria-selected={activePlan === 2}
            aria-controls="g4-plan-two"
            onClick={() => setActivePlan(2)}
          >
            方案二
          </button>
          <span>切换查看，两套方案分别保留</span>
        </div>
        <div className={planStyles.planSections}>
          <section id="g4-plan-one" hidden={activePlan !== 1} className={planStyles.planSection}>
            <DeclarativeSlot pageId="user-solution-design" instanceId="inst_solution_plan_one" />
            <div className={planStyles.planTimeInput}>
              <DeclarativeSlot pageId="user-solution-design" instanceId="inst_solution_one_time" />
            </div>
          </section>
          <section id="g4-plan-two" hidden={activePlan !== 2} className={planStyles.planSection}>
            <DeclarativeSlot pageId="user-solution-design" instanceId="inst_solution_plan_two" />
            <div className={planStyles.planTimeInput}>
              <DeclarativeSlot pageId="user-solution-design" instanceId="inst_solution_two_time" />
            </div>
          </section>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default SolutionDesignPage;
