import EmphasizedText from '../components/EmphasizedText';
import { useEffect, useMemo } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import styles from './Page11_TicketPricing.module.css';

/**
 * 车票计价（HCI-CP-10 声明式骨架，逻辑页 11 / 提交页码 1.11）。
 *
 * - 推荐车次 = 共享条件筛选单选实例（CP-04 组件，single：选另一车次
 *   替换、重复点击保持、无取消路径——SELECT_ANSWER 留痕）；值经适配层
 *   回写 state.recommendedTrain（车次号旧值形态）；
 * - 推荐理由 = 共享文本实例（TEXT_* 链）；计价 = 共享计价键盘实例
 *   （CP-04 组件：原键盘布局/按键追加/回车换行/无退格；计算过程与总
 *   价经 TEXT_* 合并粒度采集，派生字段 ticket_pricing__calc_process/
 *   __total_price），快照整组回写 state.calculationProcess/totalPrice；
 * - 四项必答（推荐车次/理由/计算过程/总票价正整数）经 Frame 统一校验
 *   拦截（blocked 提示为旧页面四分支文案按优先级）；
 * - 正文（标题/副标题/两段操作说明）唯一源自任务声明；
 * - 旧 Page11_TicketPricing.jsx 已随 HCI-CP-11 旧页退役删除。
 */

const declarationBodySections = (fieldId) => {
  const page = getDeclarationPage('ticket-pricing');
  const body =
    page?.instances.find((instance) => instance.fieldId === fieldId)?.content?.body || '';
  return body.split('|');
};

function TicketPricingPage() {
  const { state, pageNumber, flowContext } = useG4Context();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'ticket-pricing',
    pageNumber,
    flowContext,
  });

  const titleText = useMemo(() => declarationBodySections('page11_title').join(''), []);
  const subtitleText = useMemo(() => declarationBodySections('page11_subtitle').join(''), []);
  const recommendInstructionSections = useMemo(
    () => declarationBodySections('page11_recommend_instruction'),
    []
  );
  const calcInstructionSections = useMemo(
    () => declarationBodySections('page11_calc_instruction'),
    []
  );

  return (
    <G4AssemblyProvider pageId="ticket-pricing" traceLogger={traceLogger}>
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <span className={styles.badge}>10</span>
            <h1 className={styles.title}>{titleText}</h1>
          </div>
          <p className={styles.subtitle}>{subtitleText}</p>
        </div>

        <div className={styles.tableWrapper}>
          <DeclarativeSlot pageId="ticket-pricing" instanceId="inst_page11_filter" />
        </div>

        <div className={styles.recommendSection}>
          <p className={styles.instructionText}>
            {recommendInstructionSections[0]}
            <svg
              viewBox="0 0 24 24"
              className={styles.starIcon}
              fill="none"
              stroke="#ffce6b"
              strokeWidth="2"
            >
              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
            </svg>
            {recommendInstructionSections[1]}
          </p>
          <DeclarativeSlot pageId="ticket-pricing" instanceId="inst_page11_recommend_reason" />
        </div>

        <div className={styles.calculationSection}>
          <div className={styles.calculationRow}>
            <div className={styles.calcInstructionWrapper}>
              <p className={styles.calculationInstruction}>
                <EmphasizedText text={calcInstructionSections[0]} />
                <span className={styles.enterIcon}>{calcInstructionSections[1]}</span>
                {calcInstructionSections[2]}
              </p>
              <DeclarativeSlot pageId="ticket-pricing" instanceId="inst_page11_pricing" />
            </div>
          </div>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default TicketPricingPage;
