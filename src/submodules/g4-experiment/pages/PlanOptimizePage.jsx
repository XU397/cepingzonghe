import { useEffect, useMemo } from 'react';
import { getDeclarationPage, G4_TIMELINE_ITEMS } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import { TimelineCanvas } from '../components/TimelineCanvas';
import styles from './Page09_PlanOptimize.module.css';
import planStyles from './SolutionDesignPage.module.css';

/**
 * 方案评估（HCI-CP-09 声明式骨架，逻辑页 9 / 提交页码 1.09）。
 *
 * - 小明的方案为只读展示材料（g4 专有 TimelineCanvas 部件，禁用交互；
 *   活动身份/时长来自声明活动集合，示例总用时 15 分钟为数值材料）；
 * - 「是否最优」= 共享单选实例（SELECT_ANSWER 改选链；答案经适配层
 *   回写 state.isOptimal，Q6a 输出 'A. 是'/'B. 否' 旧值形态）；
 * - 条件分支保留（AC02）：仅当选择「否」时渲染改进方案编排板与总用时
 *   输入（共享实例）；未选择/选「是」不进入该分支，不删除分支、
 *   不改为统一必答；
 * - E1/E2 修复：改进方案快照经适配层回写 state.improvedSolution
 * （Base 前证据：Base 提交 answerList 因 derived 覆盖完全为空）；
 * - 正文（描述/任务清单）唯一源自任务声明（page9_description /
 *   page9_task_list）；本页无必答（原任务规则）。
 */

const CANVAS_WIDTH = 1000;
const CANVAS_HEIGHT_READONLY = 195;
const MAIN_AXIS_Y_READONLY = 50;
const SUB_AXIS_Y_READONLY = 110;
const START_X = 40;

/** 小明方案示例总用时（分钟，只读展示材料；数值经页面事实登记） */
const XIAOMING_TOTAL_MINUTES = '15';

/** 小明方案的展示几何（主线依次④①②、并行线在②时段⑤；数值配置） */
const XIAOMING_LAYOUT = [
  { itemIndex: 3, y: MAIN_AXIS_Y_READONLY, cloneSuffix: 'task-4' },
  { itemIndex: 0, y: MAIN_AXIS_Y_READONLY, cloneSuffix: 'task-1' },
  { itemIndex: 1, y: MAIN_AXIS_Y_READONLY, cloneSuffix: 'task-2' },
  { itemIndex: 4, y: SUB_AXIS_Y_READONLY, cloneSuffix: 'task-5' },
  { itemIndex: 2, y: MAIN_AXIS_Y_READONLY, cloneSuffix: 'task-3' },
];

const ORDER_SYMBOLS = ['①', '②', '③', '④', '⑤'];

const TASK_COLOR_CLASSES = [
  styles.taskBlue,
  styles.taskOrange,
  styles.taskGray,
  styles.taskGreen,
  styles.taskPink,
];

const declarationBodySections = (fieldId) => {
  const page = getDeclarationPage('plan-optimization');
  const body =
    page?.instances.find((instance) => instance.fieldId === fieldId)?.content?.body || '';
  return body.split('|');
};

/** 修复轮 F4：页面标题与只读展示区 aria 标签从声明同源渲染 */
const declarationBodyText = (fieldId) => declarationBodySections(fieldId).join('');

function PlanOptimizePage() {
  const { state, pageNumber, flowContext } = useG4Context();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'plan-optimization',
    pageNumber,
    flowContext,
  });

  const descriptionText = useMemo(() => declarationBodySections('page9_description').join(''), []);
  const taskListSections = useMemo(() => declarationBodySections('page9_task_list'), []);
  const titleText = useMemo(() => declarationBodyText('page9_title'), []);
  const xiaomingAria = useMemo(() => declarationBodyText('page9_xiaoming_aria'), []);

  // 小明方案展示块（活动身份/时长来自声明；布局几何为数值材料）
  const xiaomingPlacedBlocks = useMemo(() => {
    const positions = [];
    let currentX = START_X;
    let task2X = null;
    XIAOMING_LAYOUT.forEach(({ itemIndex, y, cloneSuffix }) => {
      const item = G4_TIMELINE_ITEMS[itemIndex];
      const width = item.durationMinutes * 40;
      if (cloneSuffix === 'task-2') {
        task2X = currentX;
      }
      const x = cloneSuffix === 'task-5' ? task2X : currentX;
      positions.push({
        id: item.itemId,
        label: ORDER_SYMBOLS[itemIndex],
        duration: item.durationMinutes,
        width,
        cloneId: `xm-${cloneSuffix}`,
        x,
        y,
      });
      if (cloneSuffix !== 'task-5') {
        currentX += width;
      }
    });
    return positions;
  }, []);

  const xiaomingSolutionZones = [
    {
      key: 'xiaoming-solution',
      mainY: MAIN_AXIS_Y_READONLY,
      subY: SUB_AXIS_Y_READONLY,
      label: '',
      showTimeInput: true,
      timeInputProps: {
        value: XIAOMING_TOTAL_MINUTES,
        readOnly: true,
        onChange: () => {},
      },
    },
  ];

  const showImproved = state.isOptimal === false;

  return (
    <G4AssemblyProvider pageId="plan-optimization" traceLogger={traceLogger}>
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <span className={styles.titleBadge}>8</span>
            <h1 className={styles.title}>{titleText}</h1>
          </div>
          <p className={styles.description}>{descriptionText}</p>
        </div>

        <div className={styles.xiaomingSolution}>
          <TimelineCanvas
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT_READONLY}
            initialBlocks={[]}
            placedBlocks={xiaomingPlacedBlocks}
            solutionZones={xiaomingSolutionZones}
            disabled={true}
            svgProps={{
              className: styles.svgCanvas,
              'aria-label': xiaomingAria,
            }}
          />
        </div>

        <p className={styles.taskDesc}>
          {taskListSections.map((section, index) => (
            <span key={section} className={TASK_COLOR_CLASSES[index]}>
              {section}
            </span>
          ))}
        </p>

        <div className={planStyles.planSections}>
          <DeclarativeSlot pageId="plan-optimization" instanceId="inst_plan_optimal" />
        </div>

        {/* 条件改进分支（AC02 + 修复轮 F2）：分支实例渲染在独立组装值域内
            （嵌套同页 G4AssemblyProvider）——值域生命周期与分支可见性一致：
            选「是」关闭分支时 context 经 SET_IS_OPTIMAL 清空改进方案，分支
            值域随之消亡（不残留旧输入），再选「否」从空方案开始（显示=
            context=提交派生三一致）。恢复链（页面重挂/分支重开）经本
            Provider 的 RestoreSeeder 从 context 同源种子化。 */}
        {showImproved && (
          <G4AssemblyProvider pageId="plan-optimization" traceLogger={traceLogger}>
            <div className={styles.improveSection}>
              <div className={planStyles.planSections}>
                <section className={`${planStyles.planSection} ${styles.improvedPlan}`}>
                  <DeclarativeSlot pageId="plan-optimization" instanceId="inst_improved_plan" />
                  <div className={planStyles.planTimeInput}>
                    <DeclarativeSlot pageId="plan-optimization" instanceId="inst_improved_time" />
                  </div>
                </section>
              </div>
            </div>
          </G4AssemblyProvider>
        )}
      </div>
    </G4AssemblyProvider>
  );
}

export default PlanOptimizePage;
