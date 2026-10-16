import { useMemo } from 'react';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider } from '../declarative/G4AssemblyPage';
import completionImage from '../../../assets/images/G4_Page11.jpg';
import styles from './Page12_Completion.module.css';

/**
 * 完成页（HCI-CP-10 声明式骨架，逻辑页 12 / 提交页码 1.12）。
 *
 * - 完成出口（AC02）：点击 Frame「下一步」→ L2 提交（无作答：纯
 *   START_PAGE+SUBMIT_ATTEMPT(success) mark，过任务校验器）→
 *   goToNextPage 无下一页 → flowContext.onComplete()——统一完成机制
 *   （Flow 设置 999 进度、重置计时器并切换）在 Flow 框架承载，本页
 *   不实现第二套出口；
 * - 正文（标题/致谢语/图片 aria）唯一源自任务声明；
 * - 旧 Page12_Completion.jsx 已随 HCI-CP-11 旧页退役删除（生产路由零引用；
 *   旧 legacy PAGE_ENTER 事件不再发，L2 页 START_PAGE 承载——与页 2-9
 *   同口径）。
 */

const declarationBodyText = (fieldId) => {
  const page = getDeclarationPage('task-completion');
  const body =
    page?.instances.find((instance) => instance.fieldId === fieldId)?.content?.body || '';
  return body;
};

function TaskCompletionPage() {
  const { pageNumber, flowContext } = useG4Context();

  const traceLogger = useG4TracePageStart({
    pageId: 'task-completion',
    pageNumber,
    flowContext,
  });

  const titleText = useMemo(() => declarationBodyText('completion_title'), []);
  const messageText = useMemo(() => declarationBodyText('completion_message'), []);
  const imageAlt = useMemo(() => declarationBodyText('completion_image_alt'), []);

  return (
    <G4AssemblyProvider pageId="task-completion" traceLogger={traceLogger}>
      <div className={styles.page}>
        <div className={styles.card}>
          <div className={styles.leftSection}>
            <img src={completionImage} alt={imageAlt} className={styles.completionImage} />
          </div>

          <div className={styles.rightSection}>
            <div className={styles.content}>
              <div className={styles.iconWrapper}>
                <svg className={styles.checkIcon} viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" fill="#22c55e" />
                  <path
                    d="M8 12l2.5 2.5L16 9"
                    stroke="white"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
              <h1 className={styles.title}>{titleText}</h1>
              <p className={styles.message}>
                {messageText.split(/(火车票购买|预祝)/).map((part, i) =>
                  /^(火车票购买|预祝)$/.test(part) ? (
                    <span key={i} style={{ whiteSpace: 'nowrap' }}>
                      {part}
                    </span>
                  ) : (
                    part
                  )
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default TaskCompletionPage;
