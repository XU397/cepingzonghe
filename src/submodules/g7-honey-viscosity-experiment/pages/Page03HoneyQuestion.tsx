import React, { useMemo } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page03HoneyQuestion.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
// DialogueChat is a shared JS component without TS type declarations.
// @ts-ignore -- no type declarations for shared DialogueChat jsx
import DialogueChat from '@components/DialogueChat';
import {
  DeclarativeSlot,
  HoneyAssemblyProvider,
  useHoneyDeclarationInstance,
} from '../declarative/HoneyAssemblyPage';

/**
 * HCI-CP-06 迁移（C6R1 修复：对话正文唯一源自声明）：对话 9 条气泡
 * 从声明 inst_chat_dialogue 的 content.body（"|" 分隔）解析——页面不再
 * 维护第二份 dialogueMessages 副本（R3-1 纪律：真实科学正文必须入
 * 声明同源渲染，变异声明即改变任务身份并被 sync 捕获）。
 *
 * 角色派生：对话为小明/爸爸交替结构（旧实现 dialogueMessages 的
 * role 序列 = ming/dad 交替、小明起头）——按条目序号奇偶派生，
 * honeyMigration 测试断言解析结果与旧 9 条/交替序列一致。
 */
const Page03HoneyQuestion: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers, validationError, setValidationError } =
    useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_question' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });
  const questionInstance = useHoneyDeclarationInstance(
    'page_02_question_generation',
    'inst_input_question_1'
  );
  const chatInstance = useHoneyDeclarationInstance(
    'page_02_question_generation',
    'inst_chat_dialogue'
  );

  const dialogueMessages = useMemo(
    () =>
      (chatInstance?.content?.body || '')
        .split('|')
        .map(text => text.trim())
        .filter(Boolean)
        .map((text, index) => ({ role: index % 2 === 0 ? 'ming' : 'dad', text })),
    [chatInstance]
  );

  return (
    <HoneyAssemblyProvider
      standardPageId="page_02_question_generation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => {
        collectAnswer({ targetElement: answerKey, value });
        // 与迁移前一致：有效作答变化时清除阻塞提示
        if (validationError) {
          setValidationError('');
        }
      }}
    >
      <div className={styles.pageContainer}>
        <div className={styles.contentWrapper}>
          <div className={styles.splitLayout}>
            {/* 左侧：对话动画区域（正文唯一源自任务声明） */}
            <div className={styles.leftPanel}>
              <DialogueChat
                messages={dialogueMessages}
                title="爸爸"
                autoPlay
                initialDelay={800}
                headerStyle={{ background: '#3b82f6' }}
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: '30px',
                }}
              />
            </div>

            {/* 右侧：任务描述和输入框 */}
            <div className={styles.rightPanel}>
              <div className={styles.contentCard}>
                <div className={styles.pageTitle}>
                  <h2>蜂蜜的奥秘</h2>
                </div>

                <div className={styles.questionSection}>
                  <p className={styles.taskDescription}>
                    {questionInstance?.questionText || '根据左侧对话，请写出接下来小明要探究的科学问题？'}
                  </p>
                </div>

                <div className={styles.textAreaWrapper}>
                  <DeclarativeSlot
                    standardPageId="page_02_question_generation"
                    instanceId="inst_input_question_1"
                  />
                </div>
                {validationError && (
                  <div style={{ color: '#d32f2f' }}>{validationError}</div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page03HoneyQuestion;
