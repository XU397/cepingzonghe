import { useEffect, useMemo } from 'react';
import DialogueChat from '@components/DialogueChat/DialogueChat';
import { getDeclarationPage } from '../declaration';
import { useG4Context } from '../context/G4Context';
import { useG4TracePageStart } from '../trace/useG4TracePageStart';
import { G4AssemblyProvider, DeclarativeSlot } from '../declarative/G4AssemblyPage';
import styles from './Page03_ProblemId.module.css';

/**
 * 问题识别（HCI-CP-08 声明式骨架，逻辑页 3 / 提交页码 1.03）。
 *
 * - 对话动画（DialogueChat）为 g4 专有部件，保留呈现；对话 9 条消息
 *   唯一源自任务声明（dialogue_msg_03_01..09：title=role，body=正文）。
 * - 科学问题作答位 = 声明实例 inst_input_question_1（共享文本组件，
 *   200 字多行；TEXT_FOCUS/CHANGE/BLUR 标准采集链）。
 * - 必答规则：科学问题非空（HCI-CP-08 缺陷修复——旧链路空答案可跳页，
 *   前证据 baseBehaviorEvidence E-A；Frame 层统一拦截）。
 * - 迁移披露：旧对话容器/消息的 legacy input_focus/click 微事件不再
 *   采集（L2 页 mark 只含合同事件；对话阅读本身无答案语义）。
 */
function dialogueMessagesFromDeclaration() {
  const page = getDeclarationPage('problem-identification');
  if (!page) {
    return [];
  }
  return page.instances
    .filter(instance => instance.fieldId.startsWith('dialogue_msg_03_'))
    .sort((a, b) => a.fieldId.localeCompare(b.fieldId))
    .map(instance => ({
      role: instance.content?.title || 'uncle',
      text: instance.content?.body || '',
    }));
}

function Page03_ProblemId() {
  const { state, pageNumber, flowContext } = useG4Context();
  const dialogueMessages = useMemo(() => dialogueMessagesFromDeclaration(), []);

  useEffect(() => {
    if (flowContext?.updateModuleProgress && state.currentPageNum) {
      flowContext.updateModuleProgress(String(state.currentPageNum));
    }
  }, [flowContext, state.currentPageNum]);

  const traceLogger = useG4TracePageStart({
    pageId: 'problem-identification',
    pageNumber,
    flowContext,
  });

  return (
    <G4AssemblyProvider pageId="problem-identification" traceLogger={traceLogger}>
      <div className={styles.page}>
        <div className={styles.layout}>
          {/* 左列：群聊对话（专有部件，消息同源自声明） */}
          <div className={styles.phoneColumn}>
            <DialogueChat
              messages={dialogueMessages}
              title="火车购票群聊"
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

          {/* 右列：共享文本作答位（题干经组件 legend 从声明 questionText 渲染，
              页面不维护题干副本——CP-07 C7R2 纪律） */}
          <div className={styles.contentColumn}>
            <div className={styles.card}>
              <div className={styles.textareaContainer}>
                <DeclarativeSlot
                  pageId="problem-identification"
                  instanceId="inst_input_question_1"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </G4AssemblyProvider>
  );
}

export default Page03_ProblemId;
