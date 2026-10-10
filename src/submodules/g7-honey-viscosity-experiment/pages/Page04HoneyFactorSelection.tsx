import React, { useCallback, useRef, useState } from 'react';
import { useG7HoneyViscosityContext } from '../context/G7HoneyViscosityContext';
import type { PageId } from '../mapping';
import styles from '../styles/Page04HoneyFactorSelection.module.css';
import { useTracePageStart } from '../trace/useTracePageStart';
import {
  DeclarativeSlot,
  DeclarationInstructionText,
  HoneyAssemblyProvider,
} from '../declarative/HoneyAssemblyPage';

import brewingImage from '@/assets/images/蜂蜜酿造流程.png';
import viscosityImage from '@/assets/images/黏度原理揭秘.png';
import qaImage from '@/assets/images/蜂蜜知识问答.png';
import storageImage from '@/assets/images/蜂蜜存储说明.png';
import adulterationImage from '@/assets/images/掺假蜂蜜探析.png';

/**
 * HCI-CP-06 迁移：因素选择（Q2，6 个候选因素）由声明组装渲染共享
 * 多选组件（DeclarativeMultiChoice，fieldId=factor_selection）；
 * 五条资料的图片弹层为蜂蜜专有部件，补齐 OPEN_MODAL/CLOSE_MODAL
 * 采集（旧骨架只注册了 contentIds 未接线；content_id 与声明
 * resource_card_* 同源）。说明正文（instructionCard 与 taskSection
 * 两处）唯一源自声明 reading_instruction。
 */
interface ResourceItem {
  id: string;
  title: string;
  image: string;
  icon: string;
  traceContentId: string;
}

const RESOURCE_ITEMS: ResourceItem[] = [
  {
    id: 'brewing',
    title: '蜂蜜酿造流程',
    image: brewingImage,
    icon: '🐝',
    traceContentId: 'resource_card_brewing',
  },
  {
    id: 'viscosity',
    title: '黏度原理揭秘',
    image: viscosityImage,
    icon: '🔬',
    traceContentId: 'resource_card_viscosity',
  },
  {
    id: 'qa',
    title: '蜂蜜知识问答',
    image: qaImage,
    icon: '💬',
    traceContentId: 'resource_card_qa',
  },
  {
    id: 'storage',
    title: '蜂蜜储存说明',
    image: storageImage,
    icon: '📦',
    traceContentId: 'resource_card_storage',
  },
  {
    id: 'adulteration',
    title: '掺假蜂蜜探析',
    image: adulterationImage,
    icon: '🔍',
    traceContentId: 'resource_card_adulteration',
  },
];

const Page04HoneyFactorSelection: React.FC = () => {
  const { getPagePrefix, collectAnswer, answers } = useG7HoneyViscosityContext();
  const pageNumber = getPagePrefix().replace(/^P/, '').replace(/_$/, '');
  const traceLogger = useTracePageStart({
    pageId: 'honey_factor_selection' as PageId,
    pageNumber,
    flowContext: undefined,
    metadata: {
      initial_state: {},
    },
  });

  const [currentModal, setCurrentModal] = useState<string | null>(null);
  const modalOpenedAtRef = useRef(0);

  const handleOpenModal = useCallback(
    (item: ResourceItem) => {
      setCurrentModal(item.id);
      modalOpenedAtRef.current = Date.now();
      traceLogger?.openModal(item.traceContentId, {
        source: 'material_card',
        source_ui_id: item.id,
        title: item.title,
      });
    },
    [traceLogger]
  );

  const handleCloseModal = useCallback(() => {
    if (!currentModal) {
      return;
    }
    const openItem = RESOURCE_ITEMS.find(item => item.id === currentModal);
    if (openItem) {
      traceLogger?.closeModal(openItem.traceContentId, Date.now() - modalOpenedAtRef.current, {
        source: 'material_card',
        source_ui_id: openItem.id,
      });
    }
    setCurrentModal(null);
  }, [currentModal, traceLogger]);

  const currentResource = currentModal
    ? RESOURCE_ITEMS.find(item => item.id === currentModal)
    : undefined;

  return (
    <HoneyAssemblyProvider
      standardPageId="page_03_factor_selection"
      pageNumber={pageNumber}
      traceLogger={traceLogger}
      answers={answers}
      onCollectAnswer={(answerKey, value) => collectAnswer({ targetElement: answerKey, value })}
    >
      <div className={styles.pageContainer}>
        <header className={styles.header}>
          <div className={styles.badge}>3</div>
          <div className={styles.headerContent}>
            <h1 className={styles.title}>蜂蜜变稀：资料阅读</h1>
          </div>
        </header>

        <div className={styles.instructionCard}>
          <p className={styles.instructionText}>
            <DeclarationInstructionText
              standardPageId="page_03_factor_selection"
              fieldId="reading_instruction"
            />
          </p>
        </div>

        <div className={styles.content}>
          <div className={styles.leftPanel}>
            <div className={styles.infoCenter}>
              {RESOURCE_ITEMS.map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenModal(item)}
                  className={styles.infoButton}
                >
                  <span className={styles.buttonIcon}>{item.icon}</span>
                  <span className={styles.buttonText}>{item.title}</span>
                </button>
              ))}
            </div>
          </div>

          <div className={styles.rightPanel}>
            <div className={styles.taskSection}>
              <p className={styles.taskDescription}>
                <DeclarationInstructionText
                  standardPageId="page_03_factor_selection"
                  fieldId="reading_instruction"
                />
              </p>
              <DeclarativeSlot
                standardPageId="page_03_factor_selection"
                instanceId="inst_factor_selection"
              />
            </div>
          </div>
        </div>

        {currentResource && (
          <div className={styles.modalOverlay} onClick={handleCloseModal}>
            <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
              <div className={styles.modalHeader}>
                <h3 className={styles.modalTitle}>{currentResource.title}</h3>
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className={styles.closeButton}
                >
                  ×
                </button>
              </div>
              <div className={styles.modalBody}>
                <img
                  src={currentResource.image}
                  alt={currentResource.title}
                  className={styles.modalImage}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </HoneyAssemblyProvider>
  );
};

export default Page04HoneyFactorSelection;
