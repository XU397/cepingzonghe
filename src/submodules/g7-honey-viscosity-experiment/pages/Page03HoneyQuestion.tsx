import React from 'react';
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
 * HCI-CP-06 迁移：科学问题（Q1）文本位由声明组装渲染共享文本组件
 * （DeclarativeTextInput，fieldId=input_question_1，多行 4 行、无字数
 * 上限=蜂蜜原规则）；对话动画为蜂蜜专有部件（DialogueChat），保留
 * 原实现。题干正文与声明 questionText 同源（单一来源）。
 */
const dialogueMessages = [
  { role: 'ming', text: '爸爸，今天倒蜂蜜时，我发现蜂蜜没有之前那么黏稠了。' },
  { role: 'dad', text: '我看看，好像是变稀了。' },
  { role: 'ming', text: '怎么会这样呢？' },
  { role: 'dad', text: '是不是蜂蜜过保质期了？' },
  { role: 'ming', text: '不是啊，爸爸，还有一年才过期呢。' },
  { role: 'dad', text: '那是不是最近天气太热，或者存放的地方不对？' },
  {
    role: 'ming',
    text: '我看了说明，蜂蜜是要避光保存的。我平时就放在橱柜里，应该不会被太阳晒到。是不是有别的原因呢？',
  },
  { role: 'dad', text: '这我就不清楚了，你可以上网查查，回头也给我讲讲。' },
  { role: 'ming', text: '好的！' },
];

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
            {/* 左侧：对话动画区域 */}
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
