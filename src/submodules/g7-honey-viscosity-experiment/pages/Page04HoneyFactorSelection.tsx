import React from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/SharedPage.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';

// honey page_03 (C1_INFO_SELECTION). Decision D2 (confirmed-decisions): honey registers 6
// candidate factors (option_a~f) in field_registry.honey.v2.2.json. Runtime CHECKBOX_TOGGLE
// emits option_a~d to stay compatible with the shared validator (bound to banana registry);
// option_e/f full validation awaits the shared multi-module registry abstraction (D4 follow-up).
const FACTOR_OPTIONS = [
  { optionId: 'option_a', label: '含水量' },
  { optionId: 'option_b', label: '环境湿度' },
  { optionId: 'option_c', label: '人为搅拌' },
  { optionId: 'option_d', label: '微生物发酵' },
  { optionId: 'option_e', label: '倾倒速度' },
  { optionId: 'option_f', label: '掺入杂质' },
];

const RESOURCE_CARDS = [
  { id: 'resource_card_brewing', title: '蜂蜜酿造流程' },
  { id: 'resource_card_viscosity', title: '黏度原理揭秘' },
  { id: 'resource_card_qa', title: '蜂蜜知识问答' },
  { id: 'resource_card_storage', title: '蜂蜜储存说明' },
  { id: 'resource_card_adulteration', title: '掺假蜂蜜探析' },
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
      <div className={styles.header}>
        <div className={styles.badge}>3</div>
        <h1 className={styles.title}>资料阅读</h1>
      </div>
      <div className={styles.glassCard}>
        <p className={styles.guideText}>点击卡片查看资料，然后选择你认为可能影响蜂蜜黏度的因素：</p>
        <div className={styles.methodGrid} style={{ marginBottom: 16 }}>
          {RESOURCE_CARDS.map(card => (
            <div key={card.id} className={styles.methodCard}>
              <p className={styles.methodTitle}>{card.title}</p>
              <p className={styles.contentText} style={{ fontSize: 13, color: '#888' }}>
                （资料卡片）
              </p>
            </div>
          ))}
        </div>
        <div className={styles.checkboxRow}>
          {FACTOR_OPTIONS.map(option => (
            <label key={option.optionId} className={styles.optionLabel}>
              <input
                type="checkbox"
                checked={selectedSet.has(option.optionId)}
                onChange={() => handleToggle(option.optionId)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Page04HoneyFactorSelection;
