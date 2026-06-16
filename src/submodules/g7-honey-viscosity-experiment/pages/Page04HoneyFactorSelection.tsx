import React, { useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page04HoneyFactorSelection.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

import brewingImage from '@/assets/images/蜂蜜酿造流程.png';
import viscosityImage from '@/assets/images/黏度原理揭秘.png';
import qaImage from '@/assets/images/蜂蜜知识问答.png';
import storageImage from '@/assets/images/蜂蜜存储说明.png';
import adulterationImage from '@/assets/images/掺假蜂蜜探析.png';

// honey page_03 (C1_INFO_SELECTION). Layout mirrors legacy Page04_Resource: splitLayout with
// leftPanel (5 resource info buttons that open a Modal with PNG image) + rightPanel (task
// description + 6 checkbox options). Answer key Q2_影响因素 stores comma-separated optionIds.
const RESOURCE_DATA: Record<string, { title: string; image: string; icon: string }> = {
  brewing: { title: '蜂蜜酿造流程', image: brewingImage, icon: '🐝' },
  viscosity: { title: '黏度原理揭秘', image: viscosityImage, icon: '🔬' },
  qa: { title: '蜂蜜知识问答', image: qaImage, icon: '💬' },
  storage: { title: '蜂蜜储存说明', image: storageImage, icon: '📦' },
  adulteration: { title: '掺假蜂蜜探析', image: adulterationImage, icon: '🔍' },
};

const RESOURCE_ORDER = ['brewing', 'qa', 'viscosity', 'storage', 'adulteration'] as const;

const FACTOR_OPTIONS = [
  { optionId: 'option_a', label: '含水量' },
  { optionId: 'option_b', label: '环境湿度' },
  { optionId: 'option_c', label: '人为搅拌' },
  { optionId: 'option_d', label: '微生物发酵' },
  { optionId: 'option_e', label: '倾倒速度' },
  { optionId: 'option_f', label: '掺入杂质' },
];

const Page04HoneyFactorSelection: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  useTracePageStart({
    pageId: 'honey_factor_selection' as PageId,
    pageNumber: getPagePrefix().replace(/^P/, '').replace(/_$/, ''),
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const [currentModal, setCurrentModal] = useState<string | null>(null);

  const selectedRaw = (answers.Q2_影响因素 as string) || '';
  const selectedSet = new Set(
    selectedRaw.split(',').map(item => item.trim()).filter(Boolean)
  );

  const handleToggle = (optionId: string) => {
    const next = new Set(selectedSet);
    if (next.has(optionId)) {
      next.delete(optionId);
    } else {
      next.add(optionId);
    }
    collectAnswer({
      targetElement: 'Q2_影响因素',
      value: Array.from(next).join(','),
    });
  };

  return (
    <div className={styles.pageContainer}>
      <header className={styles.header}>
        <div className={styles.badge}>3</div>
        <div className={styles.headerContent}>
          <h1 className={styles.title}>蜂蜜变稀：资料阅读</h1>
        </div>
      </header>

      <div className={styles.instructionCard}>
        <p className={styles.instructionText}>
          为探究影响蜂蜜黏度的因素，小明搜集了左侧的五条资料。请点击并查看资料，思考蜂蜜黏度可能与以下哪些因素有关？单击选择你认为可能的选项，再次点击可取消选择（可多选）。
        </p>
      </div>

      <div className={styles.content}>
        <div className={styles.leftPanel}>
          <div className={styles.infoCenter}>
            {RESOURCE_ORDER.map(key => {
              const resource = RESOURCE_DATA[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setCurrentModal(key)}
                  className={styles.infoButton}
                >
                  <span className={styles.buttonIcon}>{resource.icon}</span>
                  <span className={styles.buttonText}>{resource.title}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={styles.rightPanel}>
          <div className={styles.taskSection}>
            <p className={styles.taskDescription}>
              为探究影响蜂蜜黏度的因素，小明搜集了左侧的五条资料。请点击并查看资料，思考蜂蜜黏度可能与以下哪些因素有关？单击选择你认为可能的选项，再次点击可取消选择（可多选）。
            </p>
            <div className={styles.checkboxGroup}>
              {FACTOR_OPTIONS.map(option => (
                <div key={option.optionId} className={styles.checkboxOption}>
                  <input
                    type="checkbox"
                    id={option.optionId}
                    checked={selectedSet.has(option.optionId)}
                    onChange={() => handleToggle(option.optionId)}
                  />
                  <label htmlFor={option.optionId}>{option.label}</label>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {currentModal && RESOURCE_DATA[currentModal] && (
        <div className={styles.modalOverlay} onClick={() => setCurrentModal(null)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>{RESOURCE_DATA[currentModal].title}</h3>
              <button type="button" onClick={() => setCurrentModal(null)} className={styles.closeButton}>
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <img
                src={RESOURCE_DATA[currentModal].image}
                alt={RESOURCE_DATA[currentModal].title}
                className={styles.modalImage}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Page04HoneyFactorSelection;
