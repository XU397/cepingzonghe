import EmphasizedText from '../components/EmphasizedText';
import { useEffect, useMemo } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import mamaAvatar from '@/assets/images/mamaT.png';
import styles from './Page10_TicketFilter.module.css';

/**
 * 车票筛选（HCI-CP-10 声明式骨架，逻辑页 10 / 提交页码 1.10）。
 *
 * - 车次表 = 共享条件筛选实例（CP-04 组件，multiple 多选：点亮/取消星标
 *   记 CHECKBOX_TOGGLE 整组快照；哪些车次符合条件由学生判断——组件不
 *   计算匹配）；条目 itemId=车次号，答案经适配层整组回写
 *   state.selectedTrains（旧答案值形态同源，无转换层）；
 * - 正文（标题/小明约束/妈妈提醒/操作说明/头像 aria）唯一源自任务声明；
 * - 必答（至少一项车次）经 Frame 统一校验拦截（blocked 提示为旧页面
 *   文案，SUBMIT_ATTEMPT(blocked) 留痕不提交）；
 * - 旧 Page10_TicketFilter.jsx 已随 HCI-CP-11 旧页退役删除。
 */

const declarationBodySections = (fieldId) => {
  const page = getDeclarationPage('ticket-filter');
  const body =
    page?.instances.find((instance) => instance.fieldId === fieldId)?.content?.body || '';
  return body.split('|');
};

function TicketFilterPage() {
  const { state, pageNumber, flowContext } = useG4Context();

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'ticket-filter',
    pageNumber,
    flowContext,
  });

  const titleText = useMemo(() => declarationBodySections('page10_title').join(''), []);
  const introText = useMemo(() => declarationBodySections('page10_intro').join(''), []);
  const momHintSections = useMemo(() => declarationBodySections('page10_mom_hint'), []);
  const momAvatarAlt = useMemo(() => declarationBodySections('page10_mom_avatar_alt').join(''), []);
  const instructionSections = useMemo(() => declarationBodySections('page10_instruction'), []);

  return (
    <G4AssemblyProvider pageId="ticket-filter" traceLogger={traceLogger}>
      <div className={styles.container}>
        <div className={styles.header}>
          <div className={styles.titleRow}>
            <span className={styles.badge}>9</span>
            <h1 className={styles.title}>{titleText}</h1>
          </div>
        </div>

        <div className={styles.xiaomingConstraint}>
          <p>
            <EmphasizedText text={introText} />
          </p>
        </div>

        <div className={styles.tableWrapper}>
          <DeclarativeSlot pageId="ticket-filter" instanceId="inst_page10_filter" />
        </div>

        <div className={styles.momHint}>
          <div className={styles.hintHeader}>{momHintSections[0]}</div>
          <div className={styles.momContent}>
            <div className={styles.avatarWrapper}>
              <div className={styles.avatar}>
                <img src={mamaAvatar} alt={momAvatarAlt} />
              </div>
              <span className={styles.avatarName}>{momAvatarAlt}</span>
            </div>
            <div className={styles.bubble}>
              {momHintSections.slice(1).map((section) => (
                <p key={section}>
                  <EmphasizedText text={section} />
                </p>
              ))}
            </div>
          </div>
        </div>

        <div className={styles.instruction}>
          {instructionSections[0]}
          <span className={styles.highlight}>{instructionSections[1]}</span>
          {instructionSections[2]}
          <svg
            viewBox="0 0 24 24"
            className={styles.starIcon}
            fill="none"
            stroke="#ffce6b"
            strokeWidth="2"
          >
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
          {instructionSections[3]}
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default TicketFilterPage;
