import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

const IDEA_FIELDS: Array<{ key: string; label: string }> = [
  { key: 'Q3a_想法1', label: '比较两瓶蜂蜜黏度的方法1' },
  { key: 'Q3b_想法2', label: '比较两瓶蜂蜜黏度的方法2' },
  { key: 'Q3c_想法3', label: '比较两瓶蜂蜜黏度的方法3' },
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

  const handleChange = (key: string, value: string) => {
    collectAnswer({ targetElement: key, value });
  };

  return (
    <div className={styles.pageContainer}>
      <div className={styles.header}>
        <div className={styles.badge}>5</div>
        <h1 className={styles.title}>方案设计</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.guideText}>请提出三种比较两瓶蜂蜜黏度的方法：</p>
        <div className={styles.parallelInputs}>
          {IDEA_FIELDS.map(field => (
            <div key={field.key} className={styles.inputGroup}>
              <label className={styles.inputLabel}>{field.label}</label>
              <textarea
                className={styles.textInput}
                value={(answers[field.key] as string) || ''}
                onChange={event => handleChange(field.key, event.target.value)}
                maxLength={300}
                placeholder="请输入你的想法"
                data-testid={`idea-input-${field.key}`}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Page06HoneyDesign;
