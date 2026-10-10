import { useEffect } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import styles from './Page05_RouteAnalysis.module.css';

/**
 * 出发站交互（HCI-CP-08 声明式骨架，逻辑页 5 / 提交页码 1.05）。
 *
 * - 地图路线选择/里程填写 = 声明实例 inst_route_map_analysis（共享地图
 *   组件 hci.map.route：路线查看 SELECT_ANSWER 改选链、里程输入 TEXT_*；
 *   站点/路线/分段里程/全程里程为任务材料，mileageEditable 仅路线 1/5）；
 * - 页面说明两段唯一源自声明（page5_instruction，'|' 分节）；
 * - 必答规则：路线1/路线5 里程均为正数（Frame 层统一拦截，blocked 提示
 *   保留旧文案分支：空→"请填写…"；非正→"有效数字"）；
 * - 迁移披露：共享地图的火车图标为静态展示（旧行进动画为纯视觉）；
 *   里程输入为共享文本采集链（合并粒度/收尾），旧的逐 keystroke
 *   input_change 事件不再产生。
 */
function instructionSectionsFromDeclaration() {
  const page = getDeclarationPage('route-analysis');
  const body =
    page?.instances.find(instance => instance.fieldId === 'page5_instruction')?.content?.body || '';
  const sections = body.split('|');
  return [sections[0] || '', sections[1] || ''];
}

function Page05_RouteAnalysis() {
  const { state, pageNumber, flowContext } = useG4Context();
  const [leadParagraph, instructionParagraph] = instructionSectionsFromDeclaration();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'route-analysis',
    pageNumber,
    flowContext,
  });

  return (
    <G4AssemblyProvider pageId="route-analysis" traceLogger={traceLogger}>
      <div className={styles.page}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <span className={styles.badge}>4</span>
            <h1 className={styles.title}>出发站交互</h1>
          </div>
          <p className={styles.description}>{leadParagraph}</p>
          <p className={styles.description}>{instructionParagraph}</p>
        </div>

        <div className={styles.content}>
          <DeclarativeSlot
            pageId="route-analysis"
            instanceId="inst_route_map_analysis"
          />
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default Page05_RouteAnalysis;
