import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

const Page03HoneyQuestion: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const traceLogger = useTracePageStart({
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
      <div className={styles.header}>
        <div className={styles.badge}>2</div>
        <h1 className={styles.title}>提出问题</h1>
      </div>
      <div className={styles.glassCard}>
        <div className={styles.dialogSection}>
          <div className={styles.speechBubble}>
            <p className={styles.bubbleText}>
              小明：爸爸，为什么蜂蜜放久了会变稀呢？是不是和水、温度有关系？
            </p>
          </div>
        </div>
        <p className={styles.guideText}>根据左侧对话，请写出接下来小明要探究的科学问题：</p>
        <textarea
          className={styles.textInput}
          value={currentValue}
          onChange={handleChange}
          placeholder="请输入你的科学问题"
          data-testid="honey-question-input"
        />
      </div>
    </div>
  );
};

export default Page03HoneyQuestion;
