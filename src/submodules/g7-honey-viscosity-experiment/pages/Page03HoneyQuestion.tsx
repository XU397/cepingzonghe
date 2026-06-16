import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page03HoneyQuestion.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
// DialogueChat is a shared JS component without TS types; declare a loose interface.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DialogueChat: React.FC<any> = require('@components/DialogueChat').default;

// honey page_02 (B1_TEXT_SINGLE). Layout mirrors legacy Page03_Question: splitLayout with
// leftPanel (DialogueChat animated conversation between 小明 and 爸爸) + rightPanel (task
// description + textarea for the student's research question). validatePage requires the
// answer (Q1_科学问题) non-empty (hasTextAnswer).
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
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_question' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const currentValue = (answers.Q1_科学问题 as string) || '';

  const handleChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    collectAnswer({ targetElement: 'Q1_科学问题', value: event.target.value });
  };

  return (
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
                  根据左侧对话，请写出接下来小明要探究的科学问题？
                </p>
              </div>

              <div className={styles.textAreaWrapper}>
                <textarea
                  value={currentValue}
                  onChange={handleChange}
                  placeholder="请在此处输入你的回答..."
                  className={styles.textArea}
                  rows={4}
                  data-testid="honey-question-input"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Page03HoneyQuestion;
