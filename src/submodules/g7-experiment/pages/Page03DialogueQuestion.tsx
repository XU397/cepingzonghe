import React, { useMemo } from 'react';
// DialogueChat is a shared JS component without TS type declarations.
// @ts-ignore -- no type declarations for shared DialogueChat jsx
import DialogueChat from '@components/DialogueChat';
import { useG7BunContext } from '../context/G7BunContext';
import type { PageId } from '../mapping';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  BunAssemblyProvider,
  useBunDeclarationInstance,
} from '../declarative/BunAssemblyPage';
import { getDeclarationPageByStandardPageId } from '../declaration';
import styles from '../styles/SharedPage.module.css';
import layout from '../styles/PageLayouts.module.css';

/**
 * HCI-CP-07 迁移：对话与提出科学问题（page_02_question_generation，
 * B1）。对话 10 条从声明 inst_chat_dialogue 的 content.body（"|"
 * 分隔）解析——页面不再维护第二份 dialogueMessages 副本（CP-05
 * R3-1 / CP-06 C6R1 纪律）。角色派生按旧对话结构：奇数条为小明，
 * 偶数条按序为爸爸/妈妈/妈妈/妈妈/妈妈（与旧 dialogueMessages 的
 * role 序列一致）。科学问题（input_question_1）由声明组装渲染共享
 * 文本组件（多行 4 行 200 字上限=蒸馒头原规则）。
 */
const DIALOGUE_ROLES = ['xiaoming', 'dad', 'xiaoming', 'mom', 'xiaoming', 'mom', 'xiaoming', 'mom', 'xiaoming', 'mom'] as const;
const ROLE_NAMES: Record<string, string> = {
  xiaoming: '小明',
  dad: '爸爸',
  mom: '妈妈',
};
void ROLE_NAMES;

/** 题干段落唯一源自声明实例 questionText（C7R2：页面不维护副本） */
const QuestionTextFromDeclaration: React.FC = () => {
  const instance = useBunDeclarationInstance('page_02_question_generation', 'inst_input_question_1');
  return <>{instance?.questionText}</>;
};

const Page03DialogueQuestion: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7BunContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'Page_03_Dialogue_Question' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: { initial_state: {} },
  });

  const dialogueMessages = useMemo(() => {
    const instance = getDeclarationPageByStandardPageId('page_02_question_generation')
      ?.instances.find(inst => inst.instanceId === 'inst_chat_dialogue');
    const body = instance?.content?.body || '';
    const texts = body.split('|');
    return texts.map((text, index) => ({
      role: DIALOGUE_ROLES[index] ?? 'xiaoming',
      text,
    }));
  }, []);

  return (
    <BunAssemblyProvider
      standardPageId="page_02_question_generation"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={`${styles.pageContainer} ${layout.dialoguePage}`}>
        <div className={styles.dialogueLeft}>
          <DialogueChat
            messages={dialogueMessages}
            title="幸福一家人"
            autoPlay
            initialDelay={800}
            style={{ width: '100%', height: '100%', borderRadius: 24 }}
          />
        </div>
        <div className={styles.questionRight}>
          <div
            style={{
              width: '100%',
              padding: '26px',
              backgroundColor: 'rgba(255, 255, 255, 0.9)',
              borderRadius: 18,
              border: '2px solid rgba(251, 146, 60, 0.35)',
              boxShadow: '0 6px 18px rgba(251, 146, 60, 0.2)',
            }}
          >
            <h2 style={{ textAlign: 'center', color: '#9a4b13', letterSpacing: 2, margin: '0 0 16px' }}>
              蒸馒头
            </h2>
            <p className={styles.questionText} data-testid="question-text-from-declaration">
              <QuestionTextFromDeclaration />
            </p>
            <DeclarativeSlot
              standardPageId="page_02_question_generation"
              instanceId="inst_input_question_1"
            />
            <p className={styles.charCount}>
              {(answers['科学问题'] as string)?.length ?? 0}/200
            </p>
          </div>
        </div>
      </div>
      <span style={{ display: 'none' }}>{Object.keys(ROLE_NAMES).length}</span>
    </BunAssemblyProvider>
  );
};

export default Page03DialogueQuestion;
