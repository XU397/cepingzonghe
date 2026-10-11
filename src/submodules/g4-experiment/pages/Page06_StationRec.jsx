import { useEffect } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import styles from './Page06_StationRec.module.css';

/**
 * 出发站结论（HCI-CP-08 声明式骨架，逻辑页 6 / 提交页码 1.06）。
 *
 * - 出发站推荐 = 声明实例 inst_station_selection（共享单选组件，
 *   SELECT_ANSWER 改选链；答案回写旧值形态「南充北站/南充站」）；
 * - 推荐理由 = 声明实例 inst_station_reason（共享文本组件，多行 4 行）；
 * - 复查地图 = 声明实例 inst_route_map_review（共享地图组件，全部路线
 *   只读展示 totalDistance；路线查看 SELECT_ANSWER 采集）；
 * - 页面叙述/提示唯一源自声明（page6_instruction，'|' 分节）；
 * - 必答规则：选择出发站 + 理由非空（Frame 层统一拦截，blocked 提示
 *   保留旧文案三分支）；
 * - 6→7 衔接：本页提交成功后导航 timeline-planning-tutorial（旧
 *   PageRouter 页 7，保留原行为；无向后导航、无新计时规则）。
 */
function instructionSectionsFromDeclaration() {
  const page = getDeclarationPage('station-recommendation');
  const body =
    page?.instances.find(instance => instance.fieldId === 'page6_instruction')?.content?.body || '';
  const sections = body.split('|');
  return {
    summary: sections[0] || '',
    tip: sections[1] || '',
  };
}

function Page06_StationRec() {
  const { state, pageNumber, flowContext } = useG4Context();
  const { summary, tip } = instructionSectionsFromDeclaration();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'station-recommendation',
    pageNumber,
    flowContext,
  });

  return (
    <G4AssemblyProvider pageId="station-recommendation" traceLogger={traceLogger}>
      <div className={styles.page}>
        <div className={styles.layout}>
          <div className={styles.leftColumn}>
            <div className={styles.titleRow}>
              <span className={styles.badge}>5</span>
              <h1 className={styles.title}>火车购票：出发站</h1>
            </div>

            <p className={styles.summary}>{summary}</p>

            <div className={styles.radioGroup}>
              <DeclarativeSlot
                pageId="station-recommendation"
                instanceId="inst_station_selection"
              />
            </div>

            <div className={styles.formField}>
              <DeclarativeSlot
                pageId="station-recommendation"
                instanceId="inst_station_reason"
              />
            </div>
          </div>

          <div className={styles.rightColumn}>
            <div className={styles.tipLine}>
              <span className={styles.tipLead}>提示：</span>
              <span>{tip}</span>
            </div>
            <div className={styles.mapPanel}>
              <DeclarativeSlot
                pageId="station-recommendation"
                instanceId="inst_route_map_review"
              />
            </div>
          </div>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default Page06_StationRec;
