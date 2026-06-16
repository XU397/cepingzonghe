import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page06HoneyDesign.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_05 (B2_TEXT_MULTI_PARALLEL). Layout mirrors legacy Page07_Design: 3 input cards
// (idea 1/2/3) each with inputNumber + checkIcon + textarea + charCount. validatePage requires
// Q3a/Q3b/Q3c all non-empty (hasTextAnswer).
const IDEAS = [
  { key: 'Q3a_想法1', label: '想法 1', placeholder: '请输入你的第一个想法\n\n' },
  { key: 'Q3b_想法2', label: '想法 2', placeholder: '请输入你的第二个想法\n\n' },
  { key: 'Q3c_想法3', label: '想法 3', placeholder: '请输入你的第三个想法\n\n' },
];

const Page06HoneyDesign: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_design' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const getCharCountClass = (value: string) => {
    const len = value.length;
    if (len > 300 * 0.9) return styles.limit;
    if (len > 300 * 0.7) return styles.warning;
    return '';
  };

  return (
    <div className={styles.pageContainer}>
      <header className={styles.header}>
        <div className={styles.badge}>5</div>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>蜂蜜变稀：方案设计</h1>
        </div>
      </header>

      <div className={styles.instructionCard}>
        <p className={styles.instructionText}>
          为验证小明的猜想，首先要确定评估蜂蜜黏度的方法。假设有两瓶蜂蜜，请你帮小明想一想，有哪些可以比较两瓶蜂蜜黏度的方法。请提出三个可能的想法，将其简要陈述在下方方框内。
        </p>
      </div>

      <div className={styles.content}>
        {IDEAS.map((idea, index) => {
          const value = (answers[idea.key] as string) || '';
          const filled = value.trim().length >= 1;
          return (
            <div
              key={idea.key}
              className={`${styles.inputCard} ${filled ? styles.filled : ''}`}
              data-index={index + 1}
            >
              <div className={styles.inputHeader}>
                <div className={styles.inputNumber}>{index + 1}</div>
                <span className={styles.inputLabel}>{idea.label}</span>
                <svg className={styles.checkIcon} viewBox="0 0 24 24" fill="none" stroke="#67d5b5" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
              <div className={styles.textareaWrapper}>
                <textarea
                  id={idea.key}
                  className={styles.ideaTextarea}
                  value={value}
                  onChange={e => collectAnswer({ targetElement: idea.key, value: e.target.value })}
                  placeholder={idea.placeholder}
                  maxLength={300}
                  aria-label={`${idea.label}输入框`}
                />
                <span className={`${styles.charCount} ${getCharCountClass(value)}`}>
                  {value.length}/300
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Page06HoneyDesign;
